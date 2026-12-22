import type { AnalyzedFile, ArchitectureAnalysis, Language } from "./types";

const languageByExtension: Record<string, Language> = {
  ts: "TypeScript",
  tsx: "TypeScript",
  mts: "TypeScript",
  cts: "TypeScript",
  js: "JavaScript",
  jsx: "JavaScript",
  mjs: "JavaScript",
  cjs: "JavaScript",
  py: "Python",
  go: "Go",
  rs: "Rust",
  java: "Java",
  rb: "Ruby",
  php: "PHP",
  cs: "C#",
  c: "C++",
  h: "C++",
  cc: "C++",
  cpp: "C++",
  hpp: "C++",
  css: "CSS",
  scss: "CSS",
  html: "HTML",
};

const ignoredPath = /(^|\/)(node_modules|vendor|dist|build|coverage|\.next|target|\.git)\//;
const sourceExtensions = new Set(Object.keys(languageByExtension));
const codeExtensions = new Set([
  ...sourceExtensions,
  "json",
  "toml",
  "yaml",
  "yml",
]);

export interface SourceInput {
  path: string;
  content: string;
}

export function getLanguage(path: string): Language {
  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  return languageByExtension[extension] ?? "Other";
}

export function isAnalyzablePath(path: string): boolean {
  if (ignoredPath.test(path)) return false;
  const name = path.split("/").pop()?.toLowerCase() ?? "";
  if (["dockerfile", "makefile", "gemfile", "procfile"].includes(name)) return true;
  return codeExtensions.has(name.split(".").pop() ?? "");
}

function extractImports(path: string, content: string): string[] {
  const language = getLanguage(path);
  const imports = new Set<string>();

  if (language === "TypeScript" || language === "JavaScript") {
    const patterns = [
      /\bimport\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g,
      /\bexport\s+[\s\S]*?\s+from\s+["']([^"']+)["']/g,
      /\b(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)/g,
    ];
    for (const pattern of patterns) {
      for (const match of content.matchAll(pattern)) imports.add(match[1]);
    }
  } else if (language === "Python") {
    for (const match of content.matchAll(/^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/gm)) {
      imports.add((match[1] ?? match[2]).replace(/\./g, "/"));
    }
  } else if (language === "Go") {
    for (const match of content.matchAll(/\bimport\s*(?:\(\s*([\s\S]*?)\s*\)|"([^"]+)")/g)) {
      const block = match[1] ?? match[2] ?? "";
      for (const item of block.matchAll(/"([^"]+)"/g)) imports.add(item[1]);
    }
  } else if (language === "Rust") {
    for (const match of content.matchAll(/^\s*(?:use\s+(?:crate|self|super)::([\w:]+)|mod\s+([\w]+))\s*;/gm)) {
      imports.add((match[1] ?? match[2]).replace(/::/g, "/"));
    }
  } else if (language === "Java") {
    for (const match of content.matchAll(/^\s*import\s+(?:static\s+)?([\w.]+)\s*;/gm)) {
      imports.add(match[1].replace(/\./g, "/"));
    }
  } else if (language === "Ruby") {
    for (const match of content.matchAll(/^\s*require(?:_relative)?\s+["']([^"']+)["']/gm)) imports.add(match[1]);
  } else if (language === "PHP") {
    for (const match of content.matchAll(/^\s*use\s+([\w\\]+)/gm)) imports.add(match[1].replace(/\\/g, "/"));
    for (const match of content.matchAll(/\b(?:include|require)(?:_once)?\s*\(?\s*["']([^"']+)["']/g)) imports.add(match[1]);
  } else if (language === "C++") {
    for (const match of content.matchAll(/^\s*#\s*include\s*[<"]([^>"]+)[>"]/gm)) imports.add(match[1]);
  }

  return [...imports];
}

function resolveImport(source: string, imported: string, paths: Set<string>, goModule?: string): string | undefined {
  const candidates: string[] = [];
  const ext = source.split(".").pop() ?? "";
  const suffixes = ext === "py"
    ? [".py", "/__init__.py"]
    : ext === "rs"
      ? [".rs", "/mod.rs"]
      : ext === "go"
      ? [".go"]
      : ext === "java"
        ? [".java"]
        : [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs", "/index.ts", "/index.tsx", "/index.js"];

  if (imported.startsWith(".")) {
    const base = source.split("/").slice(0, -1).join("/");
    const parts: string[] = [];
    for (const part of `${base}/${imported}`.split("/")) {
      if (part === "." || !part) continue;
      if (part === "..") parts.pop();
      else parts.push(part);
    }
    candidates.push(parts.join("/"));
  } else if (ext === "go" && goModule && imported.startsWith(`${goModule}/`)) {
    candidates.push(imported.slice(goModule.length + 1));
  } else if (ext === "rs" && /^(crate|self|super)\//.test(imported)) {
    const base = source.split("/").slice(0, -1);
    const root = source.startsWith("src/") ? ["src"] : [source.split("/")[0]];
    const clean = imported.replace(/^(crate|self|super)\//, "");
    if (imported.startsWith("crate/")) candidates.push([...root, clean].join("/"));
    else if (imported.startsWith("super/")) candidates.push([...base.slice(0, -1), clean].join("/"));
    else candidates.push([...base, clean].join("/"));
  } else if (ext === "java") {
    candidates.push(imported);
  } else if (ext === "py") {
    const base = source.split("/").slice(0, -1);
    candidates.push([...base, imported].filter(Boolean).join("/"));
  } else if (ext === "rs") {
    candidates.push([...source.split("/").slice(0, -1), imported].join("/"));
  } else {
    candidates.push(imported.replace(/^@\//, "src/"));
  }

  for (const candidate of candidates) {
    if (paths.has(candidate)) return candidate;
    for (const suffix of suffixes) {
      if (paths.has(candidate + suffix)) return candidate + suffix;
    }
    if (ext === "go") {
      const packageFiles = [...paths].filter((path) => path.startsWith(`${candidate}/`) && path.endsWith(".go"));
      if (packageFiles.length) return packageFiles[0];
    }
  }
  return undefined;
}

function findCycles(graph: Map<string, Set<string>>): string[][] {
  let nextIndex = 0;
  const indices = new Map<string, number>();
  const lowLinks = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const cycles: string[][] = [];

  const visit = (node: string) => {
    indices.set(node, nextIndex);
    lowLinks.set(node, nextIndex++);
    stack.push(node);
    onStack.add(node);
    for (const adjacent of graph.get(node) ?? []) {
      if (!indices.has(adjacent)) {
        visit(adjacent);
        lowLinks.set(node, Math.min(lowLinks.get(node)!, lowLinks.get(adjacent)!));
      } else if (onStack.has(adjacent)) {
        lowLinks.set(node, Math.min(lowLinks.get(node)!, indices.get(adjacent)!));
      }
    }
    if (lowLinks.get(node) === indices.get(node)) {
      const component: string[] = [];
      let member: string;
      do {
        member = stack.pop()!;
        onStack.delete(member);
        component.push(member);
      } while (member !== node);
      if (component.length > 1 || graph.get(node)?.has(node)) cycles.push(component.sort());
    }
  };

  for (const node of graph.keys()) if (!indices.has(node)) visit(node);
  return cycles;
}

export function analyzeSources(
  sources: SourceInput[],
  context: Omit<ArchitectureAnalysis, "files" | "languages" | "frameworks" | "entryPoints" | "unresolvedImports" | "cycles" | "highlyCoupled">,
): ArchitectureAnalysis {
  const sourceFiles = sources.filter(({ path }) => sourceExtensions.has(path.split(".").pop()?.toLowerCase() ?? ""));
  const paths = new Set(sourceFiles.map(({ path }) => path));
  const goMod = sources.find(({ path }) => path === "go.mod")?.content.match(/^\s*module\s+(\S+)/m)?.[1];
  const parsedFiles: Omit<AnalyzedFile, "dependencies">[] = sourceFiles.map(({ path, content }) => ({
    path,
    language: getLanguage(path),
    imports: extractImports(path, content),
  }));
  const graph = new Map(parsedFiles.map(({ path }) => [path, new Set<string>()]));
  let unresolvedImports = 0;

  for (const file of parsedFiles) {
    for (const imported of file.imports) {
      const resolved = resolveImport(file.path, imported, paths, goMod);
      if (resolved) graph.get(file.path)!.add(resolved);
      else if (imported.startsWith(".") || (file.path.endsWith(".go") && imported.startsWith(`${goMod ?? "\0"}/`))) {
        unresolvedImports++;
      }
    }
  }

  const files = parsedFiles.map((file) => ({
    ...file,
    dependencies: [...(graph.get(file.path) ?? [])],
  }));
  const languages: Record<string, number> = {};
  for (const file of files) languages[file.language] = (languages[file.language] ?? 0) + 1;
  const manifestText = sources
    .filter(({ path }) => ["package.json", "pyproject.toml", "requirements.txt", "go.mod", "Cargo.toml", "Gemfile", "pom.xml", "build.gradle", "composer.json"].includes(path.split("/").pop() ?? ""))
    .map(({ content }) => content.toLowerCase())
    .join("\n");
  const checks: Array<[RegExp, string]> = [
    [/next["'\s:]/, "Next.js"],
    [/react["'\s:]/, "React"],
    [/vue["'\s:]/, "Vue"],
    [/angular\/core|@angular/, "Angular"],
    [/express["'\s:]/, "Express"],
    [/fastapi/, "FastAPI"],
    [/django/, "Django"],
    [/flask/, "Flask"],
    [/spring-boot|springframework/, "Spring Boot"],
    [/laravel/, "Laravel"],
    [/rails/, "Ruby on Rails"],
    [/nestjs|@nestjs/, "NestJS"],
    [/svelte/, "Svelte"],
    [/tailwindcss/, "Tailwind CSS"],
  ];
  const frameworks = checks.filter(([pattern]) => pattern.test(manifestText)).map(([, name]) => name);
  const entryPoints = files
    .filter(({ path }) => /(^|\/)(main|index|app|server|cli|manage)\.(tsx?|jsx?|py|go|rs|java)$/.test(path) || /(^|\/)src\/app\/(page|layout)\.(tsx?|jsx?)$/.test(path))
    .map(({ path }) => path);
  const incoming = new Map(files.map(({ path }) => [path, 0]));
  for (const adjacent of graph.values()) for (const path of adjacent) incoming.set(path, (incoming.get(path) ?? 0) + 1);
  const highlyCoupled = files
    .filter(({ path }) => (graph.get(path)?.size ?? 0) + (incoming.get(path) ?? 0) >= 8)
    .map(({ path }) => path);

  return {
    ...context,
    files,
    languages,
    frameworks,
    entryPoints,
    unresolvedImports,
    cycles: findCycles(graph),
    highlyCoupled,
  };
}
