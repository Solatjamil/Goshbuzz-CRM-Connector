import { getAppUrl } from "@/lib/urls";

export const dynamic = "force-dynamic";

export async function GET() {
  const origin = getAppUrl();
  const spec = `openapi: 3.1.0
info:
  title: Goshbuzz Remote MCP endpoint
  version: 1.0.0
  description: >-
    Streamable HTTP MCP endpoint. AI clients should use the MCP handshake and JSON-RPC
    messages defined by the Model Context Protocol, not invoke this as a legacy GPT action API.
servers:
  - url: ${origin}
paths:
  /api/mcp:
    post:
      operationId: mcpJsonRpc
      summary: Send an MCP JSON-RPC request
      description: >-
        Use this endpoint only with an MCP-compatible client. Supports initialize,
        tools/list, and tools/call over Streamable HTTP. OAuth 2.1 authorization
        code with PKCE is required.
      security:
        - bearerAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [jsonrpc, method, id]
              properties:
                jsonrpc:
                  type: string
                  const: "2.0"
                id:
                  oneOf:
                    - type: string
                    - type: integer
                method:
                  type: string
                  examples: [initialize, tools/list, tools/call]
                params:
                  type: object
                  additionalProperties: true
      responses:
        "200":
          description: MCP JSON-RPC response
          content:
            application/json:
              schema:
                type: object
                additionalProperties: true
        "401":
          description: OAuth authorization required
        "405":
          description: Unsupported transport method
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: opaque
`;
  return new Response(spec, { headers: { "Content-Type": "application/yaml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
