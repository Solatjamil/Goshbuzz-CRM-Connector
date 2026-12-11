import { db } from "@/lib/db";
import { decryptSecret, encryptSecret } from "@/lib/security";
import { GoHighLevelAdapter } from "@/lib/adapters/gohighlevel";
import { MomentumAMSAdapter } from "@/lib/adapters/momentum-ams";
import type { CRMAdapter } from "@/lib/adapters/types";

export type LoadedGhlAccount = {
  id: string;
  externalId: string;
  name: string;
  adapter: GoHighLevelAdapter;
};

function decodeCredentials(value: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(decryptSecret(value));
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("Stored CRM credentials are invalid.");
  return parsed as Record<string, unknown>;
}

export async function loadOrganizationAdapters(organizationId: string) {
  const connections = await db.cRMConnection.findMany({
    where: { organizationId, status: "connected" },
    include: { subAccounts: { orderBy: { name: "asc" } } }
  });
  let momentum: MomentumAMSAdapter | undefined;
  const ghlAccounts: LoadedGhlAccount[] = [];
  const allGhlAccounts: Array<{ id: string; externalId: string; name: string; enabled: boolean }> = [];

  for (const connection of connections) {
    const credentials = decodeCredentials(connection.encryptedCredentials);
    if (connection.provider === "momentum") {
      momentum = new MomentumAMSAdapter(credentials as { apiToken?: string; username?: string; password?: string });
    }
    if (connection.provider === "ghl") {
      const adapter = new GoHighLevelAdapter(credentials as {
        apiToken?: string; accessToken?: string; refreshToken?: string; expiresAt?: number; locationId?: string; companyId?: string;
      }, async (refreshed) => {
        await db.cRMConnection.update({
          where: { id: connection.id },
          data: { encryptedCredentials: encryptSecret(JSON.stringify({ ...credentials, ...refreshed })) }
        });
      });
      for (const account of connection.subAccounts) {
        allGhlAccounts.push({ id: account.id, externalId: account.externalId, name: account.name, enabled: account.enabled });
        if (account.enabled) ghlAccounts.push({ id: account.id, externalId: account.externalId, name: account.name, adapter });
      }
    }
  }
  return { momentum, ghlAccounts, allGhlAccounts };
}

export function adapterByProvider(provider: string, credentials: Record<string, unknown>): CRMAdapter {
  if (provider === "momentum") return new MomentumAMSAdapter(credentials as { apiToken?: string; username?: string; password?: string });
  if (provider === "ghl") return new GoHighLevelAdapter(credentials as { apiToken?: string; accessToken?: string; refreshToken?: string; expiresAt?: number; locationId?: string; companyId?: string });
  throw new Error(`Unsupported CRM provider: ${provider}`);
}
