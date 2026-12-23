import { describe, expect, it } from "vitest";
import {
  buildCanonicalNpmRegistryUrl,
  validateAndCanonicalizeReleaseInput,
} from "../validation";

describe("validateAndCanonicalizeReleaseInput", () => {
  it("accepts valid unscoped package and exact semver", () => {
    const res = validateAndCanonicalizeReleaseInput("zod", "3.24.1");
    expect(res).toEqual({
      ok: true,
      data: {
        packageName: "zod",
        version: "3.24.1",
        canonicalRegistryUrl: "https://registry.npmjs.org/zod/3.24.1",
      },
    });
  });

  it("accepts valid scoped package and encodes slash as %2F", () => {
    const res = validateAndCanonicalizeReleaseInput("@primuslabs/zktls-core-sdk", "0.3.9");
    expect(res).toEqual({
      ok: true,
      data: {
        packageName: "@primuslabs/zktls-core-sdk",
        version: "0.3.9",
        canonicalRegistryUrl: "https://registry.npmjs.org/@primuslabs%2Fzktls-core-sdk/0.3.9",
      },
    });
  });

  it("normalizes safe leading v prefix on exact semver", () => {
    const res = validateAndCanonicalizeReleaseInput("react", "v19.0.0");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.version).toBe("19.0.0");
    }
  });

  it("rejects empty package name or version", () => {
    expect(validateAndCanonicalizeReleaseInput("", "1.0.0").ok).toBe(false);
    expect(validateAndCanonicalizeReleaseInput("zod", "   ").ok).toBe(false);
  });

  it("rejects semver ranges and dist-tags", () => {
    expect(validateAndCanonicalizeReleaseInput("zod", "^3.24.1").ok).toBe(false);
    expect(validateAndCanonicalizeReleaseInput("zod", "~3.24.1").ok).toBe(false);
    expect(validateAndCanonicalizeReleaseInput("zod", "latest").ok).toBe(false);
    expect(validateAndCanonicalizeReleaseInput("zod", "3.x").ok).toBe(false);
  });

  it("rejects path traversal, encoded paths, and control characters", () => {
    expect(validateAndCanonicalizeReleaseInput("../etc/passwd", "1.0.0").ok).toBe(false);
    expect(validateAndCanonicalizeReleaseInput("zod%2F..%2F", "1.0.0").ok).toBe(false);
    expect(validateAndCanonicalizeReleaseInput("zod\x00", "1.0.0").ok).toBe(false);
    expect(validateAndCanonicalizeReleaseInput("zod", "1.0.0\n").ok).toBe(false);
    expect(validateAndCanonicalizeReleaseInput("zod?foo=bar", "1.0.0").ok).toBe(false);
  });

  it("always constructs URLs on https://registry.npmjs.org", () => {
    const url = buildCanonicalNpmRegistryUrl("@scope/pkg", "1.2.3-alpha.1");
    expect(new URL(url).origin).toBe("https://registry.npmjs.org");
  });
});
