import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";
import { computeAttestationSha256 } from "./crypto";
import type { PublicReceiptView, ReceiptRecord } from "./types";

const LOCAL_STORE_PATH = path.join(process.cwd(), ".data", "receipts.json");

let pgPool: Pool | null = null;
let pgInitialized = false;

export function getStorageMode(): "postgres" | "file" {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (dbUrl && (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://"))) {
    return "postgres";
  }
  return "file";
}

function getPool(): Pool {
  if (!pgPool) {
    pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
    });
  }
  return pgPool;
}

async function ensurePgTable(): Promise<void> {
  if (pgInitialized) return;
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS receipts (
      receipt_id TEXT PRIMARY KEY,
      package_name TEXT NOT NULL,
      version TEXT NOT NULL,
      canonical_registry_url TEXT NOT NULL,
      attestation_json JSONB NOT NULL,
      primus_verified BOOLEAN NOT NULL,
      verified_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL,
      attestor_addresses JSONB NOT NULL,
      extracted_claim JSONB NOT NULL,
      evidence_sha256 TEXT,
      schema_version INTEGER NOT NULL DEFAULT 1,
      last_reverified_at TIMESTAMPTZ,
      last_reverify_passed BOOLEAN
    );
    ALTER TABLE receipts ADD COLUMN IF NOT EXISTS evidence_sha256 TEXT;
  `);
  pgInitialized = true;
}

async function readLocalStore(): Promise<Record<string, ReceiptRecord>> {
  try {
    const raw = await fs.readFile(LOCAL_STORE_PATH, "utf8");
    return JSON.parse(raw) as Record<string, ReceiptRecord>;
  } catch {
    return {};
  }
}

async function writeLocalStore(data: Record<string, ReceiptRecord>): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(data, null, 2), "utf8");
}

export function generateReceiptId(): string {
  // 128 bits of cryptographic entropy, URL-safe, unguessable
  return crypto.randomBytes(16).toString("base64url");
}

export function isValidReceiptIdFormat(id: string): boolean {
  return /^[A-Za-z0-9_-]{16,64}$/.test(id);
}

export async function saveReceipt(record: ReceiptRecord): Promise<void> {
  if (getStorageMode() === "postgres") {
    await ensurePgTable();
    const pool = getPool();
    await pool.query(
      `INSERT INTO receipts (
        receipt_id, package_name, version, canonical_registry_url,
        attestation_json, primus_verified, verified_at, created_at,
        attestor_addresses, extracted_claim, evidence_sha256, schema_version
      ) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9::jsonb, $10::jsonb, $11, $12)`,
      [
        record.receiptId,
        record.packageName,
        record.version,
        record.canonicalRegistryUrl,
        JSON.stringify(record.attestationJson),
        record.primusVerified,
        record.verifiedAt,
        record.createdAt,
        JSON.stringify(record.attestorAddresses),
        JSON.stringify(record.extractedClaim),
        record.evidenceSha256 ?? null,
        record.schemaVersion,
      ]
    );
    return;
  }

  const store = await readLocalStore();
  if (store[record.receiptId]) {
    throw new Error("Receipt ID collision");
  }
  store[record.receiptId] = record;
  await writeLocalStore(store);
}

export async function getReceiptById(receiptId: string): Promise<ReceiptRecord | null> {
  if (!isValidReceiptIdFormat(receiptId)) {
    return null;
  }

  if (getStorageMode() === "postgres") {
    await ensurePgTable();
    const pool = getPool();
    const res = await pool.query(
      `SELECT
        receipt_id, package_name, version, canonical_registry_url,
        attestation_json, primus_verified, verified_at, created_at,
        attestor_addresses, extracted_claim, evidence_sha256, schema_version,
        last_reverified_at, last_reverify_passed
      FROM receipts WHERE receipt_id = $1 LIMIT 1`,
      [receiptId]
    );

    if (res.rows.length === 0) return null;
    const row = res.rows[0];
    return {
      receiptId: row.receipt_id,
      packageName: row.package_name,
      version: row.version,
      canonicalRegistryUrl: row.canonical_registry_url,
      attestationJson: row.attestation_json,
      primusVerified: row.primus_verified,
      verifiedAt: new Date(row.verified_at).toISOString(),
      createdAt: new Date(row.created_at).toISOString(),
      attestorAddresses: row.attestor_addresses ?? [],
      extractedClaim: row.extracted_claim,
      ...(typeof row.evidence_sha256 === "string" ? { evidenceSha256: row.evidence_sha256 } : {}),
      schemaVersion: row.schema_version,
      ...(row.last_reverified_at
        ? { lastReverifiedAt: new Date(row.last_reverified_at).toISOString() }
        : {}),
      ...(typeof row.last_reverify_passed === "boolean"
        ? { lastReverifyPassed: row.last_reverify_passed }
        : {}),
    };
  }

  const store = await readLocalStore();
  return store[receiptId] ?? null;
}

export async function recordReverificationResult(
  receiptId: string,
  passed: boolean,
  checkedAtIso: string
): Promise<void> {
  if (getStorageMode() === "postgres") {
    await ensurePgTable();
    const pool = getPool();
    await pool.query(
      `UPDATE receipts
       SET last_reverified_at = $2, last_reverify_passed = $3
       WHERE receipt_id = $1`,
      [receiptId, checkedAtIso, passed]
    );
    return;
  }

  const store = await readLocalStore();
  const existing = store[receiptId];
  if (!existing) return;
  existing.lastReverifiedAt = checkedAtIso;
  existing.lastReverifyPassed = passed;
  await writeLocalStore(store);
}

export function toPublicReceiptView(record: ReceiptRecord): PublicReceiptView {
  const computedSha256 = computeAttestationSha256(record.attestationJson);
  const evidenceSha256 = record.evidenceSha256 || computedSha256;
  const evidenceIntegrityMatch = computedSha256 === evidenceSha256;
  const hasSignatures =
    Array.isArray(record.attestationJson.signatures) &&
    record.attestationJson.signatures.length > 0;

  return {
    receiptId: record.receiptId,
    packageName: record.packageName,
    version: record.version,
    canonicalRegistryUrl: record.canonicalRegistryUrl,
    primusVerified: record.primusVerified,
    ecdsaVerified: Boolean(record.primusVerified && hasSignatures),
    verifiedAt: record.verifiedAt,
    createdAt: record.createdAt,
    attestorAddresses: record.attestorAddresses,
    extractedClaim: record.extractedClaim,
    evidenceSha256,
    evidenceIntegrityMatch,
    schemaVersion: record.schemaVersion,
    ...(record.lastReverifiedAt ? { lastReverifiedAt: record.lastReverifiedAt } : {}),
    ...(typeof record.lastReverifyPassed === "boolean"
      ? { lastReverifyPassed: record.lastReverifyPassed }
      : {}),
    attestationInspector: {
      recipient: record.attestationJson.recipient,
      requestUrl: record.attestationJson.request?.url ?? record.canonicalRegistryUrl,
      requestMethod: record.attestationJson.request?.method ?? "GET",
      timestamp: record.attestationJson.timestamp,
      data: record.attestationJson.data,
      signatures: record.attestationJson.signatures ?? [],
      attestors: record.attestationJson.attestors ?? [],
    },
  };
}
