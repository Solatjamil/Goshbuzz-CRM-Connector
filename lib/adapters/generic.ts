import type { CRMAdapter, CRMProvider, NormalizedContact } from "@/lib/adapters/types";

/**
 * Copy this adapter when adding another CRM. Keep provider-specific credentials
 * out of tool code and normalize records to the shared types in types.ts.
 */
export class GenericCRMAdapter implements CRMAdapter {
  readonly provider: CRMProvider = "generic";

  constructor(
    private readonly baseUrl: string,
    private readonly bearerToken: string,
    private readonly searchPath = "/contacts/search"
  ) {}

  async testConnection() {
    try {
      const response = await fetch(this.baseUrl, {
        headers: { Authorization: `Bearer ${this.bearerToken}`, Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(15_000)
      });
      return response.ok ? { ok: true as const, detail: "Generic CRM is reachable." } : { ok: false as const, detail: `CRM returned HTTP ${response.status}.` };
    } catch (error) {
      return { ok: false as const, detail: error instanceof Error ? error.message : "CRM connection failed." };
    }
  }

  async searchContacts(query: string): Promise<NormalizedContact[]> {
    const url = new URL(this.searchPath, this.baseUrl);
    url.searchParams.set("query", query);
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${this.bearerToken}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000)
    });
    if (!response.ok) throw new Error(`Generic CRM returned HTTP ${response.status}.`);
    const payload = await response.json() as { contacts?: NormalizedContact[] };
    return Array.isArray(payload.contacts) ? payload.contacts : [];
  }
}
