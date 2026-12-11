import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { db } from "@/lib/db";
import { getAppUrl } from "@/lib/urls";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const context = await getAuthContext();
    if (!context) return NextResponse.json({ authenticated: false, mcpUrl: `${getAppUrl()}/api/mcp` });
    const connections = await db.cRMConnection.findMany({
      where: { organizationId: context.organization.id },
      include: { subAccounts: { orderBy: { name: "asc" } } },
      orderBy: { createdAt: "asc" }
    }) as Array<{
      id: string; provider: string; name: string; status: string; lastTestAt: Date | null;
      subAccounts: Array<{ id: string; externalId: string; name: string; enabled: boolean }>;
    }>;
    return NextResponse.json({
      authenticated: true,
      user: context.user,
      organization: context.organization,
      mcpUrl: `${getAppUrl()}/api/mcp`,
      connections: connections.map((connection) => ({
        id: connection.id,
        provider: connection.provider,
        name: connection.name,
        status: connection.status,
        lastTestAt: connection.lastTestAt,
        subAccounts: connection.subAccounts.map((account) => ({
          id: account.id,
          externalId: account.externalId,
          name: account.name,
          enabled: account.enabled
        }))
      }))
    });
  } catch (error) {
    console.error("Account overview failed", error);
    return NextResponse.json({ error: "Unable to load the workspace. Check your database configuration." }, { status: 503 });
  }
}
