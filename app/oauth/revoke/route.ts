import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { revokeToken } from "@/lib/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    const params = contentType.includes("application/json")
      ? new URLSearchParams(Object.entries(await request.json() as Record<string, unknown>).flatMap(([key, value]) => typeof value === "string" ? [[key, value]] : []))
      : new URLSearchParams(await request.text());
    const token = params.get("token") || "";
    const clientId = params.get("client_id") || "";
    if (clientId) {
      const client = await db.oAuthClient.findUnique({ where: { clientId }, select: { clientId: true } });
      if (client && token) await revokeToken(token, clientId);
    }
    // RFC 7009 returns 200 even if a token is unknown or already revoked.
    return new NextResponse(null, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "server_error" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
