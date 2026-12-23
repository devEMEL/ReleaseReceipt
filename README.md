# ReleaseReceipt

**Proof that you shipped.**  
Verifiable receipts for software releases, powered by Primus zkTLS.

## What it proves (and does not prove)

A ReleaseReceipt proves that `https://registry.npmjs.org` listed a specific npm package name and exact semantic version at the time the Primus zkTLS attestation was checked.

It does **not** prove who wrote the code, who owns the package, whether the code is safe, or whether the release is high quality.

## Architecture & Primus Runtime

- **Framework:** Next.js App Router, React, TypeScript, Tailwind CSS
- **Primus SDK:** `@primuslabs/zktls-core-sdk` (`0.3.9`) running server-side in Node.js (`proxytls` mode)
  - Unlike `@primuslabs/zktls-js-sdk` (which requires a browser + Primus Chrome extension for `startAttestation`), `@primuslabs/zktls-core-sdk` runs `init`, `generateRequestParams`, `sign`, `startAttestation`, and `verifyAttestation` directly on the backend with zero browser extension, wallet, or user account required.
- **Persistence:** PostgreSQL via `DATABASE_URL` (auto-creates the `receipts` table), with a local `.data/receipts.json` fallback when `DATABASE_URL` is omitted in development.

## Environment Variables

For local development, copy `.env.example` to `.env` (`.env` is gitignored). For Vercel hosting, configure these in **Project Settings → Environment Variables**:

| Variable | Required | Description |
| --- | --- | --- |
| `PRIMUS_APP_ID` | Yes | Primus App ID (`0x72aa95c71467806025f6179648bafaa8b8f39739`) |
| `PRIMUS_APP_SECRET` | Yes | Rotated Primus App Secret (**server-only**, never expose client-side) |
| `PRIMUS_SUBJECT_ADDRESS` | No | Optional subject/recipient address (defaults to `0x0000...0000`) |
| `DATABASE_URL` | Prod | PostgreSQL connection string (`postgres://...`) |
| `APP_BASE_URL` | Prod | Public deployed origin (e.g. `https://releasereceipt.example.com`) |

## Local Development & Verification

```bash
npm install
npm test
npm run build
npm run dev
```

## API Surface

- `POST /api/receipts` — Validates `packageName` and `version`, checks npm registry, runs Primus zkTLS attestation + claim binding, persists immutable receipt, returns `receiptId` & `receiptUrl`.
- `GET /api/receipts/:id` — Returns public receipt data and attestation inspector fields (no secrets).
- `POST /api/receipts/:id/verify` — Rate-limited re-verification of the stored immutable attestation.
- `GET /api/health` — Service health & configuration status (no secrets or stack traces).
