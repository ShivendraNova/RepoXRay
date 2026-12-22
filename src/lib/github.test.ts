import { describe, expect, it } from "vitest";
import { parseRepositoryUrl } from "./github";

describe("parseRepositoryUrl", () => {
  it("accepts HTTPS, git suffixes, and repository sub-pages", () => {
    expect(parseRepositoryUrl("https://github.com/vercel/next.js.git/tree/canary")).toEqual({
      owner: "vercel",
      repo: "next.js",
      ref: "canary",
    });
  });

  it("rejects non-GitHub URLs and incomplete repository paths", () => {
    expect(() => parseRepositoryUrl("https://example.com/owner/repo")).toThrow(/public repository URL/);
    expect(() => parseRepositoryUrl("https://github.com/owner")).toThrow(/public repository URL/);
  });
});
