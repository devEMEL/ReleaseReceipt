import { NextResponse } from "next/server";
import { getStorageMode } from "@/lib/db";
import { getPrimusConfigStatus } from "@/lib/primus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const primusStatus = getPrimusConfigStatus();
  return NextResponse.json(
    {
      status: "ok",
      service: "ReleaseReceipt",
      primusConfigured: primusStatus.configured,
      storage: getStorageMode(),
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
