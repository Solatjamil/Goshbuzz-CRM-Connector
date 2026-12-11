import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/api-response";
import { GoHighLevelAdapter } from "@/lib/adapters/gohighlevel";
import { saveGhlConnection } from "@/lib/integrations";

export const runtime = "nodejs";

const schema = z.object({
  apiToken: z.string().trim().min(10).max(4_000),
  locationId: z.string().trim().max(200).optional()
});

export async function POST(request: Request) {
  const context = await getAuthContext();
  if (!context) return jsonError("Sign in to connect GoHighLevel.", 401);
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Enter a valid Private Integration Token.");
  try {
    const credentials = { apiToken: parsed.data.apiToken, locationId: parsed.data.locationId || undefined };
    const adapter = new GoHighLevelAdapter(credentials);
    const test = await adapter.testConnection();
    if (!test.ok) return jsonError(test.detail, 422, "connection_failed");
    const locations = await adapter.listLocations();
    if (!locations.length) return jsonError("Token connected, but no sub-accounts were returned. Add the location ID from GoHighLevel or connect with OAuth for agency-wide discovery.", 422, "locations_not_found");
    await saveGhlConnection({ organizationId: context.organization.id, credentials, locations, name: "GoHighLevel · Private token" });
    return NextResponse.json({ ok: true, detail: test.detail, locations: locations.map(({ id, name }) => ({ id, name })) });
  } catch (error) {
    console.error("GoHighLevel private token test failed", error);
    return jsonError(error instanceof Error ? error.message : "Unable to connect GoHighLevel.", 422, "connection_failed");
  }
}
