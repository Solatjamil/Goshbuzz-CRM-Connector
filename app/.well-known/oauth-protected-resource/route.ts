import { NextResponse } from "next/server";
import { getAppUrl } from "@/lib/urls";
import { SUPPORTED_SCOPES } from "@/lib/oauth-constants";

export const dynamic = "force-dynamic";

export async function GET() {
  const origin = getAppUrl();
  return NextResponse.json({
    resource: `${origin}/api/mcp`,
    authorization_servers: [origin],
    bearer_methods_supported: ["header"],
    scopes_supported: [...SUPPORTED_SCOPES],
    resource_documentation: `${origin}/docs`
  }, { headers: { "Cache-Control": "public, max-age=300" } });
}
