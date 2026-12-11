import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSession, findOrCreateGoogleUser } from "@/lib/auth";
import { getAppUrl, safeLocalReturnTo } from "@/lib/urls";

export const runtime = "nodejs";

type GoogleUser = { email?: string; name?: string; email_verified?: boolean };
type GoogleTokenResponse = { access_token?: string; error?: string };

export async function GET(request: Request) {
  const incoming = new URL(request.url);
  const code = incoming.searchParams.get("code");
  const state = incoming.searchParams.get("state");
  const cookieStore = await cookies();
  const expectedState = cookieStore.get("goshbuzz_google_state")?.value;
  const next = safeLocalReturnTo(cookieStore.get("goshbuzz_google_next")?.value);
  cookieStore.delete("goshbuzz_google_state");
  cookieStore.delete("goshbuzz_google_next");

  if (!code || !state || !expectedState || state !== expectedState || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(new URL("/login?google=failed", getAppUrl()));
  }
  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${getAppUrl()}/api/auth/google/callback`,
        grant_type: "authorization_code"
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000)
    });
    if (!tokenResponse.ok) throw new Error("Google token exchange failed.");
    const token = await tokenResponse.json() as GoogleTokenResponse;
    if (!token.access_token) throw new Error("Google did not return an access token.");
    const userResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${token.access_token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000)
    });
    if (!userResponse.ok) throw new Error("Unable to read Google profile.");
    const profile = await userResponse.json() as GoogleUser;
    if (!profile.email || profile.email_verified !== true) throw new Error("A verified Google email is required.");
    const user = await findOrCreateGoogleUser(profile.email, profile.name || profile.email.split("@")[0]);
    await createSession(user.id);
    return NextResponse.redirect(new URL(next, getAppUrl()));
  } catch (error) {
    console.error("Google sign-in failed", error);
    return NextResponse.redirect(new URL("/login?google=failed", getAppUrl()));
  }
}
