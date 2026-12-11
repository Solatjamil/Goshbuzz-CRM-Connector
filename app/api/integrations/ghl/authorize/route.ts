import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { db } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/security";
import { getAppUrl } from "@/lib/urls";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const requestOrigin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  let originMismatch = false;
  if (requestOrigin) {
    try { originMismatch = new URL(requestOrigin).origin !== new URL(getAppUrl()).origin; }
    catch { originMismatch = true; }
  }
  if (fetchSite === "cross-site" || originMismatch) return new Response("Cross-site OAuth initiation is not allowed.", { status: 403 });
  const context = await getAuthContext();
  if (!context) {
    const login = new URL("/login", getAppUrl());
    login.searchParams.set("next", "/api/integrations/ghl/authorize");
    return NextResponse.redirect(login);
  }
  if (!process.env.GHL_CLIENT_ID || !process.env.GHL_CLIENT_SECRET) {
    const dashboard = new URL("/", getAppUrl());
    dashboard.searchParams.set("notice", "ghl_oauth_not_configured");
    return NextResponse.redirect(dashboard);
  }

  const state = randomToken(32);
  await db.oAuthState.create({
    data: {
      stateHash: sha256(state),
      provider: "ghl",
      userId: context.user.id,
      organizationId: context.organization.id,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000)
    }
  });
  const authorizeUrl = new URL("https://marketplace.gohighlevel.com/oauth/chooselocation");
  authorizeUrl.search = new URLSearchParams({
    response_type: "code",
    client_id: process.env.GHL_CLIENT_ID,
    redirect_uri: `${getAppUrl()}/api/integrations/ghl/callback`,
    scope: process.env.GHL_SCOPES || "contacts.readonly contacts.write locations.readonly opportunities.readonly conversations.readonly conversations.write",
    state
  }).toString();
  return NextResponse.redirect(authorizeUrl);
}
