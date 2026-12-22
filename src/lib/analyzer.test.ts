import { describe, expect, it } from "vitest";
import { analyzeSources, getLanguage, isAnalyzablePath } from "./analyzer";

const context = {
  repository: {
    fullName: "example/project",
    description: null,
    defaultBranch: "main",
    ref: "main",
    htmlUrl: "https://github.com/example/project",
    stars: 0,
    analyzedAt: "2026-01-01T00:00:00.000Z",
    fileCount: 3,
    truncated: false,
  },
};

describe("repository source analysis", () => {
  it("resolves relative imports and detects a dependency cycle", () => {
    const result = analyzeSources([
      { path: "src/a.ts", content: 'import { b } from "./b"; export const a = b;' },
      { path: "src/b.ts", content: 'import { a } from "./a"; export const b = a;' },
      { path: "src/main.ts", content: 'import { a } from "./a";' },
    ], context);

    expect(result.files.find((file) => file.path === "src/main.ts")?.dependencies).toEqual(["src/a.ts"]);
    expect(result.files.find((file) => file.path === "src/main.ts")?.imports).toEqual(["./a"]);
    expect(result.cycles).toEqual([["src/a.ts", "src/b.ts"]]);
    expect(result.entryPoints).toContain("src/main.ts");
  });

  it("detects manifests' frameworks and counts source languages", () => {
    const result = analyzeSources([
      { path: "package.json", content: '{"dependencies":{"next":"^14","react":"^18"}}' },
      { path: "app/page.tsx", content: "export default function Page() {}" },
      { path: "src/util.py", content: "import os" },
    ], context);

    expect(result.frameworks).toEqual(["Next.js", "React"]);
    expect(result.languages).toEqual({ TypeScript: 1, Python: 1 });
  });

  it("recognizes supported code and excludes generated/vendor paths", () => {
    expect(getLanguage("pkg/main.go")).toBe("Go");
    expect(isAnalyzablePath("src/index.ts")).toBe(true);
    expect(isAnalyzablePath("vendor/pkg/main.go")).toBe(false);
    expect(isAnalyzablePath("node_modules/pkg/index.js")).toBe(false);
  });
});
