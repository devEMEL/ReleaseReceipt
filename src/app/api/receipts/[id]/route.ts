import { NextResponse } from "next/server";
import { getReceiptById, isValidReceiptIdFormat, toPublicReceiptView } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidReceiptIdFormat(id)) {
    return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
  }

  const record = await getReceiptById(id);
  if (!record) {
    return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
  }

  return NextResponse.json(toPublicReceiptView(record), { status: 200 });
}
