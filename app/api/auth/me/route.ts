import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const context = await getAuthContext();
    if (!context) return NextResponse.json({ authenticated: false });
    return NextResponse.json({
      authenticated: true,
      user: context.user,
      organization: context.organization,
      role: context.role
    });
  } catch (error) {
    console.error("Session lookup failed", error);
    return NextResponse.json({ error: "Unable to check the current session." }, { status: 503 });
  }
}
