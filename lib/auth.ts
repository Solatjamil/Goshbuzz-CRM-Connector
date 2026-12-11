import { cookies } from "next/headers";
import type { Prisma } from "@prisma/client";
import { randomBytes, scrypt as nodeScrypt, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/security";

function deriveScrypt(password: string, salt: Buffer, length: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    nodeScrypt(password, salt, length, { N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, derived) => {
      if (error) reject(error);
      else resolve(derived as Buffer);
    });
  });
}

export const SESSION_COOKIE = "goshbuzz_session";
const SESSION_DAYS = 30;

type AuthUser = { id: string; email: string; name: string };
type AuthOrganization = { id: string; name: string; slug: string };
export type AuthContext = { user: AuthUser; organization: AuthOrganization; role: string };

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await deriveScrypt(password, salt, 64);
  return `scrypt$16384$8$1$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, n, r, p, saltPart, hashPart] = encoded.split("$");
  if (algorithm !== "scrypt" || !saltPart || !hashPart || n !== "16384" || r !== "8" || p !== "1") return false;
  try {
    const expected = Buffer.from(hashPart, "base64url");
    const actual = await deriveScrypt(password, Buffer.from(saltPart, "base64url"), expected.length);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function slugify(value: string): string {
  const base = value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
  return base || "agency";
}

export async function createWorkspaceUser(input: { email: string; name: string; passwordHash?: string | null }) {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim() || email.split("@")[0] || "Agency owner";
  const organizationName = `${name}'s agency`;
  const suffix = randomBytes(3).toString("hex");
  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const user = await tx.user.create({
      data: { email, name, passwordHash: input.passwordHash ?? null, emailVerified: null }
    });
    const organization = await tx.organization.create({
      data: { name: organizationName, slug: `${slugify(name)}-${suffix}` }
    });
    await tx.membership.create({ data: { userId: user.id, organizationId: organization.id, role: "owner" } });
    return { user, organization };
  });
}

export async function findOrCreateGoogleUser(email: string, name: string) {
  const normalized = email.trim().toLowerCase();
  const existing = await db.user.findUnique({ where: { email: normalized }, include: { memberships: true } });
  if (existing) {
    if (!existing.emailVerified) {
      await db.user.update({ where: { id: existing.id }, data: { emailVerified: new Date(), name: existing.name || name } });
    }
    if (existing.memberships.length === 0) {
      const organization = await db.organization.create({
        data: { name: `${name}'s agency`, slug: `${slugify(name)}-${randomBytes(3).toString("hex")}` }
      });
      await db.membership.create({ data: { userId: existing.id, organizationId: organization.id, role: "owner" } });
    }
    return existing;
  }
  const created = await createWorkspaceUser({ email: normalized, name, passwordHash: null });
  await db.user.update({ where: { id: created.user.id }, data: { emailVerified: new Date() } });
  return created.user;
}

export async function createSession(userId: string): Promise<void> {
  const cookieStore = await cookies();
  const previous = cookieStore.get(SESSION_COOKIE)?.value;
  if (previous) await db.session.deleteMany({ where: { tokenHash: sha256(previous) } });
  const rawToken = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.session.create({ data: { tokenHash: sha256(rawToken), userId, expiresAt } });
  cookieStore.set(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt
  });
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE)?.value;
  if (rawToken) {
    await db.session.deleteMany({ where: { tokenHash: sha256(rawToken) } });
  }
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0
  });
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE)?.value;
  if (!rawToken) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: sha256(rawToken) },
    include: { user: { include: { memberships: { include: { organization: true } } } } }
  });
  if (!session || session.expiresAt.getTime() <= Date.now()) {
    if (session) await db.session.deleteMany({ where: { id: session.id } });
    return null;
  }
  const membership = session.user.memberships[0];
  if (!membership) return null;
  return {
    user: { id: session.user.id, email: session.user.email, name: session.user.name },
    organization: {
      id: membership.organization.id,
      name: membership.organization.name,
      slug: membership.organization.slug
    },
    role: membership.role
  };
}

export async function currentSessionUser() {
  const context = await getAuthContext();
  return context?.user ?? null;
}
