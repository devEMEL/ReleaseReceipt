import { describe, expect, it } from "vitest";
import { canonicalizeJson, computeAttestationSha256 } from "../crypto";
import type { AttestationRecord } from "../types";

describe("canonicalizeJson & computeAttestationSha256", () => {
  it("produces identical SHA-256 regardless of object key order", () => {
    const a = {
      recipient: "0x0000000000000000000000000000000000000000",
      request: { url: "https://registry.npmjs.org/zod/3.24.1", method: "GET" },
      data: '{"name":"zod","version":"3.24.1"}',
      timestamp: 1760000000000,
      signatures: ["0xsig"],
    } as AttestationRecord;

    const b = {
      signatures: ["0xsig"],
      timestamp: 1760000000000,
      data: '{"name":"zod","version":"3.24.1"}',
      request: { method: "GET", url: "https://registry.npmjs.org/zod/3.24.1" },
      recipient: "0x0000000000000000000000000000000000000000",
    } as AttestationRecord;

    expect(canonicalizeJson(a)).toBe(canonicalizeJson(b));
    expect(computeAttestationSha256(a)).toBe(computeAttestationSha256(b));
    expect(computeAttestationSha256(a)).toHaveLength(64);
  });

  it("changes SHA-256 when any attested field changes", () => {
    const base: AttestationRecord = {
      recipient: "0x0000000000000000000000000000000000000000",
      request: { url: "https://registry.npmjs.org/zod/3.24.1", method: "GET" },
      data: '{"name":"zod","version":"3.24.1"}',
      timestamp: 1760000000000,
      signatures: ["0xsig"],
    };
    const tampered: AttestationRecord = {
      ...base,
      data: '{"name":"zod","version":"3.24.2"}',
    };

    expect(computeAttestationSha256(base)).not.toBe(computeAttestationSha256(tampered));
  });
});
