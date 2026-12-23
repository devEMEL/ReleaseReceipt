import { describe, expect, it } from "vitest";
import { redactSensitiveText } from "../logger";
import { validateClaimBinding } from "../primus";
import type { AttestationRecord } from "../types";

const NOW = 1_760_000_000_000;

function makeAttestation(overrides?: Partial<AttestationRecord>): AttestationRecord {
  return {
    recipient: "0x0000000000000000000000000000000000000000",
    request: {
      url: "https://registry.npmjs.org/zod/3.24.1",
      method: "GET",
    },
    data: JSON.stringify({
      name: "zod",
      version: "3.24.1",
      integrity: "sha512-xyz",
    }),
    timestamp: NOW,
    signatures: ["0xsignature"],
    ...overrides,
  };
}

describe("validateClaimBinding", () => {
  it("accepts matching URL, package, version, and fresh timestamp", () => {
    const res = validateClaimBinding(
      makeAttestation(),
      "https://registry.npmjs.org/zod/3.24.1",
      "zod",
      "3.24.1",
      { nowMs: NOW }
    );
    expect(res).toEqual({
      ok: true,
      claim: { name: "zod", version: "3.24.1", integrity: "sha512-xyz" },
    });
  });

  it("rejects URL mismatch", () => {
    const res = validateClaimBinding(
      makeAttestation({ request: { url: "https://registry.npmjs.org/other/1.0.0", method: "GET" } }),
      "https://registry.npmjs.org/zod/3.24.1",
      "zod",
      "3.24.1",
      { nowMs: NOW }
    );
    expect(res.ok).toBe(false);
  });

  it("rejects package name or version mismatch", () => {
    const res = validateClaimBinding(
      makeAttestation({ data: JSON.stringify({ name: "zod", version: "3.24.0" }) }),
      "https://registry.npmjs.org/zod/3.24.1",
      "zod",
      "3.24.1",
      { nowMs: NOW }
    );
    expect(res.ok).toBe(false);
  });

  it("rejects missing signatures or stale timestamps", () => {
    expect(
      validateClaimBinding(
        makeAttestation({ signatures: [] }),
        "https://registry.npmjs.org/zod/3.24.1",
        "zod",
        "3.24.1",
        { nowMs: NOW }
      ).ok
    ).toBe(false);

    expect(
      validateClaimBinding(
        makeAttestation({ timestamp: NOW - 60 * 60 * 1000 }),
        "https://registry.npmjs.org/zod/3.24.1",
        "zod",
        "3.24.1",
        { nowMs: NOW }
      ).ok
    ).toBe(false);
  });
});

describe("redactSensitiveText", () => {
  it("redacts 32-byte hex private keys and PRIMUS_APP_SECRET assignments", () => {
    const input =
      "error with PRIMUS_APP_SECRET=0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef";
    const redacted = redactSensitiveText(input);
    expect(redacted).not.toContain("1234567890abcdef");
  });
});
