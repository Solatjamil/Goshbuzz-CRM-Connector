import type { CRMAdapter, CRMLocation, NormalizedContact, NormalizedOpportunity } from "@/lib/adapters/types";
import { asRecord, asString, extractRows, normalizeContact, normalizeOpportunity, pick } from "@/lib/adapters/helpers";

type GhlCredentials = {
  apiToken?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  locationId?: string;
  companyId?: string;
};
type TokenRefresh = (credentials: GhlCredentials) => Promise<void>;

export class GoHighLevelAdapter implements CRMAdapter {
  readonly provider = "ghl" as const;
  private readonly baseUrl = "https://services.leadconnectorhq.com";
  private credentials: GhlCredentials;
  private refreshing?: Promise<void>;

  constructor(credentials: GhlCredentials, private readonly persistRefreshedTokens?: TokenRefresh) {
    this.credentials = { ...credentials };
  }

  private async refreshIfNeeded(): Promise<void> {
    if (!this.credentials.refreshToken || !this.credentials.accessToken || !this.credentials.expiresAt || this.credentials.expiresAt > Date.now() + 60_000) return;
    if (!process.env.GHL_CLIENT_ID || !process.env.GHL_CLIENT_SECRET) throw new Error("GHL OAuth token needs refresh; configure GHL_CLIENT_ID and GHL_CLIENT_SECRET.");
    if (!this.refreshing) {
      this.refreshing = (async () => {
        const response = await fetch(`${this.baseUrl}/oauth/token`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
          body: new URLSearchParams({
            grant_type: "refresh_token",
            client_id: process.env.GHL_CLIENT_ID!,
            client_secret: process.env.GHL_CLIENT_SECRET!,
            refresh_token: this.credentials.refreshToken!
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(15_000)
        });
        if (!response.ok) throw new Error(`GoHighLevel token refresh failed (${response.status}). Reconnect this integration.`);
        const result = await response.json() as Record<string, unknown>;
        const accessToken = asString(result.access_token);
        const refreshToken = asString(result.refresh_token) || this.credentials.refreshToken;
        if (!accessToken) throw new Error("GoHighLevel refresh response did not include an access token.");
        this.credentials = {
          ...this.credentials,
          accessToken,
          refreshToken,
          expiresAt: Date.now() + (Number(result.expires_in) || 86_400) * 1000
        };
        await this.persistRefreshedTokens?.(this.credentials);
      })().finally(() => { this.refreshing = undefined; });
    }
    await this.refreshing;
  }

  private async request(path: string, init: RequestInit = {}): Promise<unknown> {
    await this.refreshIfNeeded();
    const bearer = this.credentials.accessToken || this.credentials.apiToken;
    if (!bearer) throw new Error("GoHighLevel credentials are missing an access token.");
    const response = await fetch(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`, {
      ...init,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${bearer}`,
        Version: "2021-07-28",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers
      },
      cache: "no-store",
      signal: init.signal ?? AbortSignal.timeout(20_000)
    });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`GoHighLevel API request failed (${response.status}). Check the granted scopes and location access.`);
    }
    if (!text) return {};
    try { return JSON.parse(text) as unknown; } catch { return text; }
  }

  async listLocations(): Promise<CRMLocation[]> {
    const locationId = this.credentials.locationId;
    if (locationId && !this.credentials.companyId) {
      const payload = await this.request(`/locations/${encodeURIComponent(locationId)}`);
      const root = asRecord(payload);
      const location = root ? asRecord(root.location) || root : undefined;
      if (!location) return [{ id: locationId, name: "GoHighLevel location" }];
      return [{
        id: asString(pick(location, "id", "_id", "locationId")) || locationId,
        name: asString(pick(location, "name", "businessName")) || "GoHighLevel location",
        companyId: asString(pick(location, "companyId"))
      }];
    }
    const params = new URLSearchParams({ limit: "100" });
    if (this.credentials.companyId) params.set("companyId", this.credentials.companyId);
    const payload = await this.request(`/locations/search?${params.toString()}`);
    return extractRows(payload).map((row) => ({
      id: asString(pick(row, "id", "_id", "locationId")) || "",
      name: asString(pick(row, "name", "businessName")) || "Unnamed location",
      companyId: asString(pick(row, "companyId"))
    })).filter((location) => location.id);
  }

  async testConnection(): Promise<{ ok: true; detail: string } | { ok: false; detail: string }> {
    try {
      const locations = await this.listLocations();
      return { ok: true, detail: locations.length ? `Connected. Found ${locations.length} location${locations.length === 1 ? "" : "s"}.` : "Connected to GoHighLevel." };
    } catch (error) {
      return { ok: false, detail: error instanceof Error ? error.message : "GoHighLevel connection failed." };
    }
  }

  async searchContacts(query: string, locationId?: string): Promise<NormalizedContact[]> {
    const accountId = locationId || this.credentials.locationId;
    if (!accountId) throw new Error("Choose a GoHighLevel sub-account before searching contacts.");
    const payload = await this.request("/contacts/search", {
      method: "POST",
      body: JSON.stringify({ locationId: accountId, page: 1, pageLimit: 20, query })
    });
    return extractRows(payload).map(normalizeContact).filter((contact) => contact.id);
  }

  async getContact(contactId: string, locationId?: string): Promise<NormalizedContact | null> {
    const payload = await this.request(`/contacts/${encodeURIComponent(contactId)}`);
    const root = asRecord(payload);
    const row = root ? asRecord(root.contact) || root : undefined;
    if (!row) return null;
    const contact = normalizeContact(row);
    return { ...contact, raw: { ...(contact.raw || {}), locationId: locationId || this.credentials.locationId } };
  }

  async getOpportunities(contactId: string, locationId?: string): Promise<NormalizedOpportunity[]> {
    const accountId = locationId || this.credentials.locationId;
    if (!accountId) return [];
    const params = new URLSearchParams({ location_id: accountId, contact_id: contactId, limit: "20" });
    const payload = await this.request(`/opportunities/search?${params.toString()}`);
    return extractRows(payload).map(normalizeOpportunity).filter((item) => item.id);
  }

  async sendSms(locationId: string, contactId: string, message: string): Promise<{ messageId?: string }> {
    const payload = await this.request("/conversations/messages", {
      method: "POST",
      body: JSON.stringify({ type: "SMS", locationId, contactId, message })
    });
    const root = asRecord(payload);
    return { messageId: root ? asString(pick(root, "messageId", "id", "message_id")) : undefined };
  }
}
