import { analyzeSources, getLanguage, isAnalyzablePath } from "./analyzer";
import type { ArchitectureAnalysis } from "./types";

const GITHUB_API = "https://api.github.com";
const RAW_GITHUB = "https://raw.githubusercontent.com";
const MAX_TREE_ENTRIES = 5_000;
const MAX_SOURCE_FILES = 140;
const MAX_FILE_BYTES = 90_000;
const CONCURRENCY = 8;
const SOURCE_FETCH_TIMEOUT = 30_000;

interface GitHubRepository {
  full_name: string;
  description: string | null;
  default_branch: string;
  html_url: string;
  stargazers_count: number;
}

interface TreeEntry {
  path: string;
  type: string;
  size?: number;
}

interface GitHubTree {
  tree: TreeEntry[];
  truncated: boolean;
}

export class AnalysisError extends Error {
  constructor(message: string, public readonly status = 400) {
    super(message);
    this.name = "AnalysisError";
  }
}

export function parseRepositoryUrl(input: string): { owner: string; repo: string; ref?: string } {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new AnalysisError("Enter a valid GitHub repository URL, such as https://github.com/vercel/next.js.");
  }

  const segments = url.pathname.split("/").filter(Boolean);
  if (url.hostname.toLowerCase() !== "github.com" || (url.protocol !== "https:" && url.protocol !== "http:") || segments.length < 2) {
    throw new AnalysisError("Use a public repository URL in the form https://github.com/owner/repository.");
  }
  const [owner, rawRepo] = segments;
  const repo = rawRepo.replace(/\.git$/i, "");
  if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) {
    throw new AnalysisError("The repository URL contains an invalid owner or repository name.");
  }
  const ref = ["tree", "blob"].includes(segments[2]) ? segments[3] : undefined;
  return { owner, repo, ref };
}

async function githubJson<T>(path: string): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  let response: Response;
  try {
    response = await fetch(`${GITHUB_API}${path}`, {
      headers,
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") throw new AnalysisError("GitHub took too long to respond. Please try again.", 504);
    throw new AnalysisError("Could not reach GitHub. Check your connection and try again.", 502);
  }
  if (!response.ok) {
    if (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0") {
      const reset = Number(response.headers.get("x-ratelimit-reset"));
      const waitMinutes = reset ? Math.max(1, Math.ceil((reset * 1000 - Date.now()) / 60_000)) : 60;
      throw new AnalysisError(`GitHub API rate limit reached. Try again in about ${waitMinutes} minute${waitMinutes === 1 ? "" : "s"}, or configure GITHUB_TOKEN.`, 429);
    }
    if (response.status === 404) throw new AnalysisError("Repository or branch not found. Make sure the repository is public and the ref exists.", 404);
    throw new AnalysisError(`GitHub returned an error (${response.status}). Please try again later.`, response.status);
  }
  return response.json() as Promise<T>;
}

async function readLimited(response: Response, maxBytes: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = value.subarray(0, maxBytes - size);
    chunks.push(chunk);
    size += chunk.length;
    if (chunk.length !== value.length) {
      await reader.cancel();
      break;
    }
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

async function fetchSource(owner: string, repo: string, ref: string, path: string, deadline: AbortSignal): Promise<string | undefined> {
  const encodedRef = encodeURIComponent(ref);
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  try {
    const response = await fetch(`${RAW_GITHUB}/${owner}/${repo}/${encodedRef}/${encodedPath}`, {
      signal: AbortSignal.any([deadline, AbortSignal.timeout(10_000)]),
      cache: "no-store",
    });
    if (!response.ok) return undefined;
    return await readLimited(response, MAX_FILE_BYTES);
  } catch {
    return undefined;
  }
}

export async function analyzeRepository(input: string, requestedRef?: string): Promise<ArchitectureAnalysis> {
  const { owner, repo, ref: urlRef } = parseRepositoryUrl(input);
  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(repo);
  const repository = await githubJson<GitHubRepository>(`/repos/${encodedOwner}/${encodedRepo}`);
  const ref = requestedRef?.trim() || urlRef || repository.default_branch;
  if (ref.length > 255 || ref.startsWith("-") || ref.includes("..") || /[\u0000-\u0020~^:?*[\]\\]/.test(ref)) {
    throw new AnalysisError("Enter a valid branch name, tag, or commit SHA.");
  }
  const tree = await githubJson<GitHubTree>(
    `/repos/${encodedOwner}/${encodedRepo}/git/trees/${encodeURIComponent(ref)}?recursive=1`,
  );
  const allEntries = tree.tree.filter(
    (entry) => entry.type === "blob" && isAnalyzablePath(entry.path) && (entry.size ?? 0) <= 2_000_000,
  );
  if (allEntries.length === 0) throw new AnalysisError("No supported source files or manifests were found in this ref.", 422);

  const entries = allEntries
    .sort((a, b) => Number(/(package\.json|go\.mod|Cargo\.toml|pyproject\.toml)$/.test(b.path)) - Number(/(package\.json|go\.mod|Cargo\.toml|pyproject\.toml)$/.test(a.path)))
    .slice(0, MAX_TREE_ENTRIES);
  const selected = entries
    .slice(0, MAX_SOURCE_FILES);
  const sourceFileCount = allEntries.filter(({ path }) => getLanguage(path) !== "Other").length;
  const selectedSourceCount = selected.filter(({ path }) => getLanguage(path) !== "Other").length;
  const sources: Array<{ path: string; content: string }> = [];
  const sourceDeadline = AbortSignal.timeout(SOURCE_FETCH_TIMEOUT);
  for (let index = 0; index < selected.length; index += CONCURRENCY) {
    const batch = selected.slice(index, index + CONCURRENCY);
    const results = await Promise.all(batch.map(async ({ path }) => {
      const content = await fetchSource(owner, repo, ref, path, sourceDeadline);
      return content === undefined ? undefined : { path, content };
    }));
    sources.push(...results.filter((source): source is { path: string; content: string } => source !== undefined));
  }
  if (sources.length === 0) throw new AnalysisError("Could not download source files from GitHub. Try again in a moment.", 502);

  return analyzeSources(sources, {
    repository: {
      fullName: repository.full_name,
      description: repository.description,
      defaultBranch: repository.default_branch,
      ref,
      htmlUrl: repository.html_url,
      stars: repository.stargazers_count,
      analyzedAt: new Date().toISOString(),
      fileCount: sourceFileCount,
      truncated: tree.truncated || sourceFileCount > selectedSourceCount || sources.length < selected.length,
    },
  });
}
