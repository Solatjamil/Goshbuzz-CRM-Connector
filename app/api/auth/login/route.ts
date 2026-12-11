import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { jsonError, readJson } from "@/lib/api-response";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const schema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) });

export async function POST(request: Request) {
  if (!rateLimit(request, "login", 8, 15 * 60 * 1000)) return jsonError("Too many sign-in attempts. Try again shortly.", 429);
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return jsonError("Enter a valid email and password.");
  try {
    const user = await db.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
    if (!user?.passwordHash || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
      return jsonError("Email or password is incorrect.", 401, "invalid_credentials");
    }
    await createSession(user.id);
    return NextResponse.json({ ok: true, user: { id: user.id, email: user.email, name: user.name } });
  } catch (error) {
    console.error("Sign-in failed", error);
    return jsonError("Unable to sign in right now.", 500);
  }
}
