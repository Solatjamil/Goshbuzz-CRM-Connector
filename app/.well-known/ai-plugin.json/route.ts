import { NextResponse } from "next/server";
import { getAppUrl } from "@/lib/urls";

export const dynamic = "force-dynamic";

export async function GET() {
  const origin = getAppUrl();
  return NextResponse.json({
    schema_version: "v1",
    name_for_human: "Goshbuzz CRM Connector",
    name_for_model: "goshbuzz_crm_connector",
    description_for_human: "Connect Momentum AMS and GoHighLevel to ChatGPT or Claude.",
    description_for_model: "An OAuth-protected MCP server for searching and synchronizing agency CRM records.",
    auth: {
      type: "oauth",
      client_url: `${origin}/oauth/authorize`,
      authorization_url: `${origin}/oauth/authorize`,
      scope: "crm:read crm:write",
      authorization_content_type: "application/x-www-form-urlencoded"
    },
    api: { type: "openapi", url: `${origin}/openapi.yaml`, is_user_authenticated: true },
    logo_url: `${origin}/icon.svg`,
    contact_email: process.env.SUPPORT_EMAIL || "support@example.com",
    legal_info_url: `${origin}/terms`
  });
}
