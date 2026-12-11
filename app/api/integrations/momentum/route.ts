import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/api-response";
import { MomentumAMSAdapter } from "@/lib/adapters/momentum-ams";
import { encryptSecret } from "@/lib/security";
import { db } from "@/lib/db";

export const runtime = "nodejs";

const schema = z.object({
  apiToken: z.string().trim().max(4_000).optional(),
  username: z.string().trim().max(254).optional(),
  password: z.string().max(1_000).optional()
}).refine((value) => Boolean(value.apiToken || (value.username && value.password)), {
  message: "Enter an API token or both your Momentum username and password."
});

export async function POST(request: Request) {
  const context = await getAuthContext();
  if (!context) return jsonError("Sign in to connect your Momentum account.", 401);
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid credentials.");
  try {
    const credentials = parsed.data.apiToken
      ? { apiToken: parsed.data.apiToken }
      : { username: parsed.data.username, password: parsed.data.password };
    const adapter = new MomentumAMSAdapter(credentials);
    const test = await adapter.testConnection();
    if (!test.ok) return jsonError(test.detail, 422, "connection_failed");
    const connection = await db.cRMConnection.upsert({
      where: { organizationId_provider: { organizationId: context.organization.id, provider: "momentum" } },
      create: {
        organizationId: context.organization.id,
        provider: "momentum",
        name: "Momentum AMS",
        status: "connected",
        encryptedCredentials: encryptSecret(JSON.stringify(credentials)),
        details: "{}",
        lastTestAt: new Date()
      },
      update: {
        name: "Momentum AMS",
        status: "connected",
        encryptedCredentials: encryptSecret(JSON.stringify(credentials)),
        lastTestAt: new Date()
      }
    });
    return NextResponse.json({ ok: true, connection: { id: connection.id, provider: connection.provider, status: connection.status }, detail: test.detail });
  } catch (error) {
    console.error("Momentum connection test failed", error);
    return jsonError(error instanceof Error ? error.message : "Unable to connect Momentum.", 422, "connection_failed");
  }
}
