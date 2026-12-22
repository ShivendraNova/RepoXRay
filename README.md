# RepoXRay

**Turn any public GitHub repository into an interactive architecture map.** RepoXRay is an open-source, self-hostable codebase explorer that statically analyzes source imports and renders their relationships in an interactive graph.

![RepoXRay architecture map analyzing expressjs/body-parser](docs/images/repoxray-architecture.png)

## Features

- Analyze a public GitHub repository by URL and optionally select a branch, tag, or commit.
- Explore source-file relationships in a zoomable, pannable React Flow graph.
- Search files and filter the graph by language; inspect the repository tree and individual file paths.
- Detect common languages, frameworks, entry points, circular imports, and highly coupled files.
- Export the analyzed data as JSON or download a graph image as SVG or PNG.
- Dark and light themes with responsive layouts.
- Bound source downloads and skip common generated/vendor directories for large repositories.
- Static analysis only: repository source is fetched and parsed as text, never executed.

Import resolution and framework detection use lightweight language-specific static patterns. They work best for relative TypeScript/JavaScript, Python, Go, Rust, Java, Ruby, PHP, and C/C++ imports; aliases and dynamic/runtime-generated dependencies may not resolve. This MVP samples at most 140 source and manifest files, and does not yet compare architecture across refs.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
git clone https://github.com/ShivendraNova/RepoXRay.git
cd RepoXRay
npm ci
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Paste a repository URL such as `https://github.com/vercel/next.js`; optionally enter a branch or commit in the ref field.

## GitHub API limits

RepoXRay uses the public GitHub REST API to read repository metadata and its file tree, then fetches selected file contents from `raw.githubusercontent.com`. Unauthenticated GitHub API requests are limited to 60 per hour per IP. For self-hosted use, set `GITHUB_TOKEN` to a fine-grained token with public repository read access to increase the API quota. Never expose a token in client-side code.

## Commands

```bash
npm run dev       # local development server
npm run lint      # Next.js ESLint checks
npm run typecheck # TypeScript checks
npm test          # analyzer and input parsing tests
npm run build     # production build
npm start         # serve the production build
```

## Deploy to Vercel

Import this repository into Vercel and deploy with the default Next.js settings. No paid service or environment variable is required. Add `GITHUB_TOKEN` in project environment settings if you need a higher GitHub API rate limit.

## Architecture

- `src/app/api/analyze` validates requests and returns repository analysis.
- `src/lib/github.ts` fetches public GitHub metadata/tree and bounded raw source text.
- `src/lib/analyzer.ts` parses import patterns, resolves internal file paths, and computes graph diagnostics.
- `src/components/RepoXRay.tsx` renders the explorer, graph, filters, diagnostics, and exports.

## Contributing

Contributions are welcome. Run the full CI command set locally before opening a pull request. Analysis results are best-effort static findings: please include fixtures for new language/import-resolution support.

## License

MIT. See [LICENSE](LICENSE).
