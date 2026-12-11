import { NextResponse } from "next/server";
import { getAppUrl } from "@/lib/urls";
import { SUPPORTED_SCOPES } from "@/lib/oauth-constants";

export const dynamic = "force-dynamic";

export async function GET() {
  const issuer = getAppUrl();
  return NextResponse.json({
    issuer,
    authorization_endpoint: `${issuer}/oauth/authorize`,
    token_endpoint: `${issuer}/oauth/token`,
    revocation_endpoint: `${issuer}/oauth/revoke`,
    registration_endpoint: `${issuer}/oauth/register`,
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [...SUPPORTED_SCOPES],
    service_documentation: `${issuer}/docs`,
    client_id_metadata_document_supported: false
  }, { headers: { "Cache-Control": "public, max-age=300" } });
}
