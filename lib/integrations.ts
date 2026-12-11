import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { encryptSecret } from "@/lib/security";
import type { CRMLocation } from "@/lib/adapters/types";

export async function saveGhlConnection(input: {
  organizationId: string;
  credentials: Record<string, unknown>;
  locations: CRMLocation[];
  name?: string;
}) {
  const locations = input.locations.filter((location) => location.id);
  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const connection = await tx.cRMConnection.upsert({
      where: { organizationId_provider: { organizationId: input.organizationId, provider: "ghl" } },
      create: {
        organizationId: input.organizationId,
        provider: "ghl",
        name: input.name || "GoHighLevel",
        status: "connected",
        encryptedCredentials: encryptSecret(JSON.stringify(input.credentials)),
        details: JSON.stringify({ discoveredLocations: locations.length }),
        lastTestAt: new Date()
      },
      update: {
        name: input.name || "GoHighLevel",
        status: "connected",
        encryptedCredentials: encryptSecret(JSON.stringify(input.credentials)),
        details: JSON.stringify({ discoveredLocations: locations.length }),
        lastTestAt: new Date()
      }
    });
    const locationIds = locations.map((location) => location.id);
    await tx.cRMSubAccount.updateMany({
      where: locationIds.length
        ? { connectionId: connection.id, externalId: { notIn: locationIds } }
        : { connectionId: connection.id },
      data: { enabled: false }
    });
    for (const location of locations) {
      await tx.cRMSubAccount.upsert({
        where: { connectionId_externalId: { connectionId: connection.id, externalId: location.id } },
        create: {
          connectionId: connection.id,
          externalId: location.id,
          name: location.name,
          enabled: true,
          details: JSON.stringify({ companyId: location.companyId || null })
        },
        update: { name: location.name, details: JSON.stringify({ companyId: location.companyId || null }) }
      });
    }
    return connection;
  });
}
