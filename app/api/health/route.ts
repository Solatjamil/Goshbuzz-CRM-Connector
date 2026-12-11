import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ status: "ok", service: "goshbuzz-crm-connector", timestamp: new Date().toISOString() });
}
