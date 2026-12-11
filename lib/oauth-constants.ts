export const SUPPORTED_SCOPES = ["crm:read", "crm:write"] as const;
export type SupportedScope = (typeof SUPPORTED_SCOPES)[number];
export const DEFAULT_SCOPES = [...SUPPORTED_SCOPES];
export const MCP_PATH = "/api/mcp";

export function scopesToString(scopes: string[]): string {
  return [...new Set(scopes)].join(" ");
}

export function parseScopes(value: string | undefined | null): string[] {
  return [...new Set((value ?? "").split(/[\s,]+/).map((scope) => scope.trim()).filter(Boolean))];
}
