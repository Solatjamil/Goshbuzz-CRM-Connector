import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { createAuthorizationCode, findOAuthClient, validateOAuthRequest } from "@/lib/oauth";
import { getAppUrl } from "@/lib/urls";

export const runtime = "nodejs";

function redirectToLogin() {
  const url = new URL("/login", getAppUrl());
  url.searchParams.set("next", "/oauth/authorize");
  return NextResponse.redirect(url);
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response("Cross-site consent submission is not allowed.", { status: 403 });
  if (origin) {
    try {
      if (new URL(origin).origin !== getAppUrl()) return new Response("Cross-origin consent submission is not allowed.", { status: 403 });
    } catch {
      return new Response("Consent request origin is invalid.", { status: 403 });
    }
  }
  const auth = await getAuthContext();
  if (!auth) return redirectToLogin();
  const form = await request.formData();
  const params = new URLSearchParams();
  for (const key of ["client_id", "redirect_uri", "response_type", "code_challenge", "code_challenge_method", "state", "scope", "resource"]) {
    const value = form.get(key);
    if (typeof value === "string") params.set(key, value);
  }
  const client = await findOAuthClient(params.get("client_id") || "");
  if (!client) return new Response("OAuth client not found.", { status: 400 });
  const validation = validateOAuthRequest(params, client);
  if ("error" in validation) return new Response("OAuth request is invalid.", { status: 400 });
  const target = new URL(validation.value.redirectUri);
  const state = validation.value.state;
  if (form.get("decision") !== "allow") {
    target.searchParams.set("error", "access_denied");
    target.searchParams.set("state", state);
    return NextResponse.redirect(target, { status: 303 });
  }
  const code = await createAuthorizationCode({
    clientId: client.clientId,
    userId: auth.user.id,
    organizationId: auth.organization.id,
    redirectUri: validation.value.redirectUri,
    codeChallenge: validation.value.codeChallenge,
    scopes: validation.value.scopes,
    resource: validation.value.resource
  });
  target.searchParams.set("code", code);
  target.searchParams.set("state", state);
  return NextResponse.redirect(target, { status: 303 });
}
