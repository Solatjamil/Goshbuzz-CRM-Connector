import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authenticateAccessToken } from "@/lib/oauth";
import { createMcpServer } from "@/lib/mcp/server";
import { getAppUrl } from "@/lib/urls";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function allowedOrigin(origin: string | null): string | null {
  if (!origin) return null;
  const allowed = new Set([
    "https://chatgpt.com",
    "https://chat.openai.com",
    "https://claude.ai",
    "https://www.claude.ai",
    ...(process.env.MCP_ALLOWED_ORIGINS || "").split(",").map((item) => item.trim()).filter(Boolean)
  ]);
  return allowed.has(origin) ? origin : null;
}

function corsHeaders(request: Request): Headers {
  const headers = new Headers();
  const origin = allowedOrigin(request.headers.get("origin"));
  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
    headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type, Accept, MCP-Protocol-Version, MCP-Session-Id, Last-Event-ID");
    headers.set("Access-Control-Expose-Headers", "MCP-Session-Id, MCP-Protocol-Version");
  }
  return headers;
}

function withHeaders(response: Response, addHeaders: Headers): Response {
  const headers = new Headers(response.headers);
  addHeaders.forEach((value, key) => headers.set(key, value));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function unauthorized(request: Request, invalidToken = false): Response {
  const metadata = `${getAppUrl()}/.well-known/oauth-protected-resource`;
  const challenge = `Bearer resource_metadata="${metadata}"${invalidToken ? ', error="invalid_token"' : ""}`;
  const headers = corsHeaders(request);
  headers.set("WWW-Authenticate", challenge);
  headers.set("Cache-Control", "no-store");
  headers.set("Content-Type", "application/json");
  return new Response(JSON.stringify({ error: invalidToken ? "invalid_token" : "unauthorized", error_description: invalidToken ? "The bearer token is invalid, expired, or not authorized for this resource." : "A bearer access token is required." }), { status: 401, headers });
}

async function handle(request: Request): Promise<Response> {
  const authorization = request.headers.get("authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!match) return unauthorized(request);
  const identity = await authenticateAccessToken(match[1]);
  if (!identity) return unauthorized(request, true);

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    keepAliveMs: 0,
    maxRequestBodySize: 1024 * 1024
  });
  const server = createMcpServer(identity);
  await server.connect(transport);
  const response = await transport.handleRequest(request);
  return withHeaders(response, corsHeaders(request));
}

export async function POST(request: Request) {
  try { return await handle(request); }
  catch (error) {
    console.error("MCP request failed", error);
    return Response.json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try { return await handle(request); }
  catch (error) {
    console.error("MCP GET failed", error);
    return Response.json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try { return await handle(request); }
  catch (error) {
    console.error("MCP DELETE failed", error);
    return Response.json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null }, { status: 500 });
  }
}

export async function OPTIONS(request: Request) {
  const headers = corsHeaders(request);
  if (!headers.has("Access-Control-Allow-Origin")) return new Response(null, { status: 204 });
  headers.set("Access-Control-Max-Age", "600");
  return new Response(null, { status: 204, headers });
}
