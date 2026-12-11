import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, createWorkspaceUser, hashPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { jsonError, readJson } from "@/lib/api-response";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128)
});

export async function POST(request: Request) {
  if (!rateLimit(request, "signup", 5, 15 * 60 * 1000)) return jsonError("Too many sign-up attempts. Try again shortly.", 429);
  const body = await readJson(request);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Please check the form fields.");
  const email = parsed.data.email.toLowerCase();
  try {
    if (await db.user.findUnique({ where: { email }, select: { id: true } })) return jsonError("An account with this email already exists. Sign in instead.", 409, "email_exists");
    const passwordHash = await hashPassword(parsed.data.password);
    const { user } = await createWorkspaceUser({ email, name: parsed.data.name, passwordHash });
    await createSession(user.id);
    return NextResponse.json({ ok: true, user: { id: user.id, email: user.email, name: user.name } }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return jsonError("An account with this email already exists. Sign in instead.", 409, "email_exists");
    console.error("Sign-up failed", error);
    return jsonError("Unable to create your account right now.", 500);
  }
}
