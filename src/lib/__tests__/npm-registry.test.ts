import { describe, expect, it } from "vitest";
import { fetchNpmReleaseMetadata } from "../npm-registry";

describe("fetchNpmReleaseMetadata", () => {
  it("resolves valid npm JSON response", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          name: "zod",
          version: "3.24.1",
          dist: { integrity: "sha512-abc123" },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );

    const res = await fetchNpmReleaseMetadata(
      "https://registry.npmjs.org/zod/3.24.1",
      "zod",
      "3.24.1",
      mockFetch
    );
    expect(res).toEqual({
      ok: true,
      name: "zod",
      version: "3.24.1",
      integrity: "sha512-abc123",
    });
  });

  it("returns NOT_FOUND on 404", async () => {
    const mockFetch: typeof fetch = async () => new Response("Not Found", { status: 404 });
    const res = await fetchNpmReleaseMetadata(
      "https://registry.npmjs.org/nonexistent/1.0.0",
      "nonexistent",
      "1.0.0",
      mockFetch
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("NOT_FOUND");
  });

  it("returns RATE_LIMITED on 429 and UPSTREAM_ERROR on 5xx", async () => {
    const rateFetch: typeof fetch = async () => new Response("", { status: 429 });
    const rateRes = await fetchNpmReleaseMetadata(
      "https://registry.npmjs.org/zod/3.24.1",
      "zod",
      "3.24.1",
      rateFetch
    );
    expect(rateRes.ok).toBe(false);
    if (!rateRes.ok) expect(rateRes.code).toBe("RATE_LIMITED");

    const errFetch: typeof fetch = async () => new Response("", { status: 503 });
    const errRes = await fetchNpmReleaseMetadata(
      "https://registry.npmjs.org/zod/3.24.1",
      "zod",
      "3.24.1",
      errFetch
    );
    expect(errRes.ok).toBe(false);
    if (!errRes.ok) expect(errRes.code).toBe("UPSTREAM_ERROR");
  });

  it("rejects redirects, malformed JSON, and oversized responses", async () => {
    const redirectFetch: typeof fetch = async () =>
      new Response("", { status: 302, headers: { location: "https://evil.example" } });
    const r1 = await fetchNpmReleaseMetadata(
      "https://registry.npmjs.org/zod/3.24.1",
      "zod",
      "3.24.1",
      redirectFetch
    );
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.code).toBe("UNEXPECTED_REDIRECT");

    const badJsonFetch: typeof fetch = async () =>
      new Response("{not json", { status: 200, headers: { "content-type": "application/json" } });
    const r2 = await fetchNpmReleaseMetadata(
      "https://registry.npmjs.org/zod/3.24.1",
      "zod",
      "3.24.1",
      badJsonFetch
    );
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.code).toBe("INVALID_RESPONSE");

    const hugeFetch: typeof fetch = async () =>
      new Response("{}", {
        status: 200,
        headers: { "content-type": "application/json", "content-length": String(5 * 1024 * 1024) },
      });
    const r3 = await fetchNpmReleaseMetadata(
      "https://registry.npmjs.org/zod/3.24.1",
      "zod",
      "3.24.1",
      hugeFetch
    );
    expect(r3.ok).toBe(false);
    if (!r3.ok) expect(r3.code).toBe("OVERSIZED_RESPONSE");
  });
});
