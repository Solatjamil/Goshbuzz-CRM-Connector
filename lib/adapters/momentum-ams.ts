import type { CRMAdapter, ContactKind, NormalizedContact, NormalizedPolicy } from "@/lib/adapters/types";
import { asRecord, asString, extractRows, normalizeContact, normalizeEmail, normalizePhone, normalizePolicy, pick } from "@/lib/adapters/helpers";

type MomentumCredentials = { apiToken?: string; username?: string; password?: string };

type TokenResponse = { access_token?: string; token?: string; expires_in?: number; refresh_token?: string };

export const MOMENTUM_DEFAULT_FIELD_MAPPING = {
  firstName: "first_name",
  lastName: "last_name",
  company: "commercial_name",
  displayName: "greeting_name",
  email: "email",
  phone: "phone_number",
  source: "lead_source"
} as const;

export class MomentumAMSAdapter implements CRMAdapter {
  readonly provider = "momentum" as const;
  private accessToken?: string;
  private accessTokenExpiresAt = 0;
  private readonly root: string;

  constructor(private readonly credentials: MomentumCredentials) {
    this.root = (process.env.MOMENTUM_API_BASE_URL || "https://api.nowcerts.com").replace(/\/$/, "");
    if (!this.root.startsWith("https://")) throw new Error("Momentum API base URL must use HTTPS.");
  }

  private async token(): Promise<string> {
    if (this.credentials.apiToken) return this.credentials.apiToken;
    if (this.accessToken && this.accessTokenExpiresAt > Date.now() + 30_000) return this.accessToken;
    if (!this.credentials.username || !this.credentials.password) throw new Error("Momentum credentials are incomplete.");
    const tokenUrl = process.env.MOMENTUM_TOKEN_URL || "https://api.nowcerts.com/token";
    if (!tokenUrl.startsWith("https://")) throw new Error("Momentum token endpoint must use HTTPS.");
    const body = new URLSearchParams({
      grant_type: "password",
      username: this.credentials.username,
      password: this.credentials.password
    });
    const response = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000)
    });
    if (!response.ok) throw new Error(`Momentum authentication failed (${response.status}). Check the API Integration user and token URL.`);
    const payload = await response.json() as TokenResponse;
    const accessToken = payload.access_token || payload.token;
    if (!accessToken) throw new Error("Momentum token response did not include an access token.");
    this.accessToken = accessToken;
    this.accessTokenExpiresAt = Date.now() + (payload.expires_in ?? 3600) * 1000;
    return accessToken;
  }

  private async request(path: string, init: RequestInit = {}): Promise<unknown> {
    const token = await this.token();
    const response = await fetch(`${this.root}/${path.replace(/^\//, "")}`, {
      ...init,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers
      },
      cache: "no-store",
      signal: init.signal ?? AbortSignal.timeout(20_000)
    });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`Momentum API request failed (${response.status}). Check the API Integration role and endpoint permissions.`);
    }
    if (!text) return {};
    try { return JSON.parse(text) as unknown; } catch { return text; }
  }

  async testConnection(): Promise<{ ok: true; detail: string } | { ok: false; detail: string }> {
    try {
      await this.request("api/heartbeat");
      return { ok: true, detail: "Momentum API is reachable." };
    } catch (error) {
      return { ok: false, detail: error instanceof Error ? error.message : "Momentum connection failed." };
    }
  }

  async searchContacts(query: string): Promise<NormalizedContact[]> {
    const params = new URLSearchParams();
    if (query.includes("@")) params.set("Email", query);
    else if (/^[+()\d\s.-]+$/.test(query)) params.set("Phone", query);
    else params.set("Name", query);
    params.set("CustomerId", "");
    const payload = await this.request(`api/Customers/GetCustomers?${params.toString()}`);
    return extractRows(payload).map(normalizeContact).filter((contact) => contact.id);
  }

  async getContact(contactId: string): Promise<NormalizedContact | null> {
    const params = new URLSearchParams({ DatabaseId: contactId });
    const payload = await this.request(`api/Customers/GetCustomers?${params.toString()}`);
    const row = extractRows(payload)[0];
    return row ? normalizeContact(row) : null;
  }

  async listExpiringPolicies(days: number): Promise<NormalizedPolicy[]> {
    const params = new URLSearchParams({ key: "", isActive: "true" });
    const payload = await this.request(`api/PolicyDetailList?${params.toString()}`);
    const rows = extractRows(payload).map(normalizePolicy);
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + days);
    return rows.filter((policy) => {
      if (!policy.expirationDate) return false;
      const expiry = new Date(policy.expirationDate);
      const inactiveStatus = Boolean(policy.status && /cancel|expired|inactive|non.?renew/i.test(policy.status));
      return !Number.isNaN(expiry.getTime())
        && expiry >= start
        && expiry <= end
        && policy.active !== false
        && policy.isQuote !== true
        && !inactiveStatus;
    });
  }

  async getPoliciesForContact(contactId: string): Promise<NormalizedPolicy[]> {
    const payload = await this.request("api/Insured/InsuredPolicies", {
      method: "POST",
      body: JSON.stringify({ InsuredDatabaseId: [contactId] })
    });
    return extractRows(payload).map(normalizePolicy);
  }

  async createOrUpdateContact(contact: NormalizedContact, kind: ContactKind): Promise<{ id?: string; message?: string }> {
    const endpoint = kind === "insured" ? "api/Zapier/InsertInsured" : "api/Zapier/InsertProspect";
    const fullName = contact.name.trim();
    const nameIsCompanyFallback = Boolean(contact.company && fullName.toLowerCase() === contact.company.toLowerCase());
    const split = fullName && fullName !== "Unnamed contact" && !nameIsCompanyFallback ? fullName.split(/\s+/) : [];
    const firstName = contact.firstName || split[0] || "";
    const lastName = contact.lastName || split.slice(1).join(" ");

    // Match by a strong identifier first; only pass a provider GUID to database_id.
    // If lookup fails, fail closed rather than creating a likely duplicate.
    let existingId: string | undefined;
    const lookup = contact.email || contact.phone;
    if (lookup) {
      const candidates = await this.searchContacts(lookup);
      const email = normalizeEmail(contact.email);
      const phone = normalizePhone(contact.phone);
      const exactMatches = candidates.filter((candidate) => Boolean(
        (email && normalizeEmail(candidate.email) === email)
        || (phone && normalizePhone(candidate.phone) === phone)
      ));
      if (exactMatches.length > 1) throw new Error("Multiple Momentum records match this lead. Resolve the duplicate in Momentum before syncing.");
      if (exactMatches.length === 1) {
        const candidateId = exactMatches[0].id;
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(candidateId)) {
          throw new Error("A matching Momentum record was found but its ID could not be safely used for an update. Review it manually.");
        }
        existingId = candidateId;
      }
    }

    // Default Momentum/NowCerts mappings from the shared normalized CRM contact shape.
    // These are the documented InsuredIntegrationModel JSON field names.
    const payload = {
      ...(existingId ? { database_id: existingId } : {}),
      [MOMENTUM_DEFAULT_FIELD_MAPPING.firstName]: firstName,
      [MOMENTUM_DEFAULT_FIELD_MAPPING.lastName]: lastName,
      [MOMENTUM_DEFAULT_FIELD_MAPPING.company]: contact.company || "",
      [MOMENTUM_DEFAULT_FIELD_MAPPING.displayName]: contact.name || [firstName, lastName].filter(Boolean).join(" "),
      [MOMENTUM_DEFAULT_FIELD_MAPPING.email]: contact.email || "",
      [MOMENTUM_DEFAULT_FIELD_MAPPING.phone]: contact.phone || "",
      [MOMENTUM_DEFAULT_FIELD_MAPPING.source]: [contact.source || "GoHighLevel"]
    };
    const result = await this.request(endpoint, { method: "POST", body: JSON.stringify(payload) });
    const record = asRecord(result);
    if (!record) throw new Error(`Momentum returned an unrecognized response while saving the ${kind} record.`);
    const status = pick(record, "status");
    const success = pick(record, "success", "ok");
    const providerMessage = asString(pick(record, "message"));
    if ((typeof status === "string" && /error|failed|invalid/i.test(status))
      || success === false
      || Boolean(providerMessage && /\b(error|failed|invalid|denied|rejected)\b/i.test(providerMessage))) {
      throw new Error(`Momentum did not accept the ${kind} record. Check the field values and API permissions.`);
    }
    const id = asString(pick(record, "databaseId", "insuredDatabaseId", "id")) || existingId;
    return { id, message: providerMessage || `Momentum accepted the ${kind} ${existingId ? "update" : "insert"}.` };
  }

  async createNote(insuredId: string, note: string): Promise<void> {
    await this.request("api/Zapier/InsertNote", {
      method: "POST",
      body: JSON.stringify({ InsuredDatabaseId: insuredId, Note: note, Description: note })
    });
  }
}
