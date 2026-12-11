import { NextResponse } from "next/server";
import { exchangeAuthorizationCode, rotateRefreshToken } from "@/lib/oauth";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function parseParameters(request: Request): Promise<URLSearchParams> {
  const type = request.headers.get("content-type") || "";
  if (type.includes("application/x-www-form-urlencoded")) return new URLSearchParams(await request.text());
  if (type.includes("application/json")) {
    const body = await request.json() as Record<string, unknown>;
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(body)) if (typeof value === "string") params.set(key, value);
    return params;
  }
  return new URLSearchParams();
}

export async function POST(request: Request) {
  if (!rateLimit(request, "oauth-token", 30, 60 * 1000)) {
    return NextResponse.json({ error: "slow_down" }, { status: 429, headers: { "Cache-Control": "no-store" } });
  }
  try {
    const params = await parseParameters(request);
    const grantType = params.get("grant_type");
    const clientId = params.get("client_id") || "";
    if (!clientId) return NextResponse.json({ error: "invalid_client" }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const clientExists = await (await import("@/lib/db")).db.oAuthClient.findUnique({ where: { clientId }, select: { clientId: true } });
    if (!clientExists) return NextResponse.json({ error: "invalid_client" }, { status: 401, headers: { "Cache-Control": "no-store" } });

    if (grantType === "authorization_code") {
      const code = params.get("code") || "";
      const redirectUri = params.get("redirect_uri") || "";
      const codeVerifier = params.get("code_verifier") || "";
      const token = await exchangeAuthorizationCode({ code, clientId, redirectUri, codeVerifier, resource: params.get("resource") || undefined });
      return NextResponse.json(token, { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
    }
    if (grantType === "refresh_token") {
      const refreshToken = params.get("refresh_token") || "";
      const token = await rotateRefreshToken(refreshToken, clientId, params.get("resource") || undefined);
      return NextResponse.json(token, { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
    }
    if (grantType === "urn:ietf:params:oauth:grant-type:token-exchange") {
      return NextResponse.json({ error: "unsupported_grant_type" }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json({ error: "unsupported_grant_type" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const errorCode = error instanceof Error && error.message === "invalid_grant" ? "invalid_grant" : "server_error";
    if (errorCode === "server_error") console.error("OAuth token exchange failed", error);
    return NextResponse.json({ error: errorCode }, { status: errorCode === "invalid_grant" ? 400 : 500, headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
  }
}
