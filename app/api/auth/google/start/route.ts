import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomToken } from "@/lib/security";
import { getAppUrl, safeLocalReturnTo } from "@/lib/urls";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    const url = new URL("/login", getAppUrl());
    url.searchParams.set("google", "not_configured");
    return NextResponse.redirect(url);
  }
  const current = new URL(request.url);
  const returnTo = safeLocalReturnTo(current.searchParams.get("next"));
  const state = randomToken(24);
  const cookieStore = await cookies();
  cookieStore.set("goshbuzz_google_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60
  });
  cookieStore.set("goshbuzz_google_next", returnTo, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60
  });
  const redirectUri = `${getAppUrl()}/api/auth/google/callback`;
  const authorization = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorization.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account"
  }).toString();
  return NextResponse.redirect(authorization);
}
