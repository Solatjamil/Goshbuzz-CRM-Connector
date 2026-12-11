import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth";
import { db } from "@/lib/db";
import { jsonError, readJson } from "@/lib/api-response";

export const runtime = "nodejs";

export async function PATCH(request: Request, context: { params: Promise<{ subaccountId: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return jsonError("Sign in to manage sub-accounts.", 401);
  const { subaccountId } = await context.params;
  const schema = z.object({ enabled: z.boolean() });
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return jsonError("Choose whether this sub-account should be enabled.");
  const record = await db.cRMSubAccount.findFirst({
    where: { id: subaccountId, connection: { organizationId: auth.organization.id, provider: "ghl" } }
  });
  if (!record) return jsonError("Sub-account not found.", 404);
  const updated = await db.cRMSubAccount.update({ where: { id: record.id }, data: { enabled: parsed.data.enabled } });
  return NextResponse.json({ ok: true, subAccount: { id: updated.id, externalId: updated.externalId, name: updated.name, enabled: updated.enabled } });
}
