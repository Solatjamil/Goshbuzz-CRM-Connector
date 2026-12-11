import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sha256 } from "@/lib/security";
import { getAppUrl } from "@/lib/urls";
import { GoHighLevelAdapter } from "@/lib/adapters/gohighlevel";
import { saveGhlConnection } from "@/lib/integrations";
import type { CRMLocation } from "@/lib/adapters/types";

export const runtime = "nodejs";

type GhlTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  locationId?: string;
  companyId?: string;
  userType?: string;
};

function dashboardNotice(notice: string) {
  const url = new URL("/", getAppUrl());
  url.searchParams.set("notice", notice);
  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  const incoming = new URL(request.url);
  const state = incoming.searchParams.get("state");
  const code = incoming.searchParams.get("code");
  if (incoming.searchParams.get("error")) return dashboardNotice("ghl_oauth_cancelled");
  if (!state || !code || !process.env.GHL_CLIENT_ID || !process.env.GHL_CLIENT_SECRET) return dashboardNotice("ghl_oauth_failed");

  try {
    const stateRecord = await db.oAuthState.findUnique({ where: { stateHash: sha256(state) } });
    if (!stateRecord || stateRecord.provider !== "ghl" || stateRecord.expiresAt.getTime() <= Date.now()) return dashboardNotice("ghl_oauth_expired");
    const claimed = await db.oAuthState.deleteMany({ where: { id: stateRecord.id, expiresAt: { gt: new Date() } } });
    if (claimed.count !== 1) return dashboardNotice("ghl_oauth_expired");

    const tokenResponse = await fetch("https://services.leadconnectorhq.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: process.env.GHL_CLIENT_ID,
        client_secret: process.env.GHL_CLIENT_SECRET,
        redirect_uri: `${getAppUrl()}/api/integrations/ghl/callback`,
        code
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000)
    });
    if (!tokenResponse.ok) throw new Error(`Token exchange returned ${tokenResponse.status}.`);
    const token = await tokenResponse.json() as GhlTokenResponse;
    if (!token.access_token) throw new Error("No GoHighLevel access token was returned.");
    const credentials = {
      accessToken: token.access_token,
      refreshToken: token.refresh_token,
      expiresAt: Date.now() + (Number(token.expires_in) || 86_400) * 1000,
      locationId: token.locationId,
      companyId: token.companyId,
      userType: token.userType
    };
    const adapter = new GoHighLevelAdapter(credentials);
    let locations: CRMLocation[] = [];
    try { locations = await adapter.listLocations(); } catch (error) {
      console.warn("GHL OAuth succeeded but location discovery returned no list", error instanceof Error ? error.message : "unknown error");
    }
    if (!locations.length && token.locationId) locations = [{ id: token.locationId, name: "GoHighLevel location", companyId: token.companyId }];
    await saveGhlConnection({ organizationId: stateRecord.organizationId, credentials, locations });
    return dashboardNotice("ghl_connected");
  } catch (error) {
    console.error("GoHighLevel OAuth callback failed", error);
    return dashboardNotice("ghl_oauth_failed");
  }
}
