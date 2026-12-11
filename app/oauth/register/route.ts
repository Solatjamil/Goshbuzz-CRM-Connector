import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { randomToken } from "@/lib/security";
import { isSecureRedirectUri } from "@/lib/urls";
import { jsonError } from "@/lib/api-response";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const registrationSchema = z.object({
  redirect_uris: z.array(z.string().max(2_048).url()).min(1).max(20),
  client_name: z.string().trim().min(1).max(120).optional(),
  client_uri: z.string().max(2_048).url().optional(),
  logo_uri: z.string().max(2_048).url().optional(),
  grant_types: z.array(z.string().max(64)).max(8).optional(),
  response_types: z.array(z.string().max(64)).max(8).optional(),
  token_endpoint_auth_method: z.string().max(64).optional(),
  scope: z.string().max(512).optional()
});

export async function POST(request: Request) {
  if (!rateLimit(request, "oauth-register", 20, 60 * 60 * 1000)) return jsonError("Client registration limit reached. Try again later.", 429, "slow_down");
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > 64 * 1024) return jsonError("Client registration request is too large.", 413, "invalid_client_metadata");
  let body: unknown;
  try { body = await request.json(); } catch { return jsonError("Expected a JSON client registration request.", 400, "invalid_client_metadata"); }
  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid client registration metadata.", 400, "invalid_client_metadata");
  const metadata = parsed.data;
  if (metadata.redirect_uris.some((uri) => !isSecureRedirectUri(uri))) return jsonError("Redirect URIs must use HTTPS (loopback HTTP is allowed for local development).", 400, "invalid_redirect_uri");
  const grants = metadata.grant_types || ["authorization_code", "refresh_token"];
  const responses = metadata.response_types || ["code"];
  if (grants.some((grant) => !["authorization_code", "refresh_token"].includes(grant)) || !grants.includes("authorization_code")) {
    return jsonError("Only authorization_code and refresh_token grants are supported.", 400, "invalid_client_metadata");
  }
  if (responses.length !== 1 || responses[0] !== "code") return jsonError("Only the authorization code response type is supported.", 400, "invalid_client_metadata");
  if (metadata.token_endpoint_auth_method && metadata.token_endpoint_auth_method !== "none") {
    return jsonError("This server registers public PKCE clients only (token_endpoint_auth_method=none).", 400, "invalid_client_metadata");
  }
  try {
    const clientId = `gosh_${randomToken(24)}`;
    const client = await db.oAuthClient.create({
      data: {
        clientId,
        clientName: metadata.client_name || "AI connector",
        redirectUris: JSON.stringify([...new Set(metadata.redirect_uris)]),
        grantTypes: JSON.stringify(grants),
        responseTypes: JSON.stringify(responses),
        tokenEndpointAuthMethod: "none"
      }
    });
    return NextResponse.json({
      client_id: client.clientId,
      client_name: client.clientName,
      redirect_uris: JSON.parse(client.redirectUris),
      grant_types: grants,
      response_types: responses,
      token_endpoint_auth_method: "none",
      client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000)
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("OAuth client registration failed", error);
    return jsonError("Unable to register this OAuth client.", 500, "server_error");
  }
}
