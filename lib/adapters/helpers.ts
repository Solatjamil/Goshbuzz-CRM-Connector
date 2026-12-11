import type { NormalizedContact, NormalizedOpportunity, NormalizedPolicy } from "@/lib/adapters/types";

function normalizeKey(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
}

/** Read common camelCase, PascalCase, and snake_case CRM property names. */
export function pick(record: Record<string, unknown>, ...keys: string[]): unknown {
  const actualKeys = new Map(Object.keys(record).map((key) => [normalizeKey(key), key]));
  for (const key of keys) {
    const actual = actualKeys.get(normalizeKey(key));
    if (actual && record[actual] !== null && record[actual] !== undefined) return record[actual];
  }
  return undefined;
}

export function asString(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

export function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

export function extractRows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload.map(asRecord).filter((row): row is Record<string, unknown> => Boolean(row));
  const root = asRecord(payload);
  if (!root) return [];
  for (const key of ["items", "data", "results", "contacts", "customers", "insureds", "policies", "opportunities", "records", "location", "locations"]) {
    const nested = pick(root, key);
    if (Array.isArray(nested)) return nested.map(asRecord).filter((row): row is Record<string, unknown> => Boolean(row));
    const nestedRecord = asRecord(nested);
    if (nestedRecord) {
      for (const childKey of ["items", "data", "results", "contacts", "policies", "opportunities"]) {
        const rows = pick(nestedRecord, childKey);
        if (Array.isArray(rows)) return rows.map(asRecord).filter((row): row is Record<string, unknown> => Boolean(row));
      }
      return [nestedRecord];
    }
  }
  return [];
}

export function normalizeContact(value: Record<string, unknown>): NormalizedContact {
  const firstName = asString(pick(value, "firstName", "givenName", "InsuredFirstName"));
  const lastName = asString(pick(value, "lastName", "familyName", "InsuredLastName"));
  const company = asString(pick(value, "companyName", "businessName", "commercialName", "InsuredCommercialName", "business"));
  const name = asString(pick(value, "name", "fullName", "contactName", "InsuredName"))
    || [firstName, lastName].filter(Boolean).join(" ")
    || company
    || "Unnamed contact";
  const id = asString(pick(value, "id", "_id", "contactId", "databaseId", "insuredDatabaseId", "customerId", "recordId")) || "";
  const tagsValue = pick(value, "tags", "appliedTags");
  const tags = Array.isArray(tagsValue)
    ? tagsValue.map((tag) => {
        if (typeof tag === "string") return asString(tag);
        const row = asRecord(tag);
        return row ? asString(pick(row, "name", "tagName")) : undefined;
      }).filter((tag): tag is string => Boolean(tag))
    : undefined;
  const sourceValue = pick(value, "source", "leadSource", "referralSource");
  const source = Array.isArray(sourceValue) ? sourceValue.map(asString).filter(Boolean).join(", ") : asString(sourceValue);
  return {
    id,
    firstName,
    lastName,
    name,
    email: asString(pick(value, "email", "emailAddress", "insuredEmail")),
    phone: asString(pick(value, "phone", "phoneNumber", "insuredPhone", "insuredPhoneNumber", "insuredCellPhone", "insuredSmsPhone", "cellPhone", "smsPhone", "mobile")),
    company,
    tags,
    source,
    raw: value
  };
}

export function normalizeOpportunity(value: Record<string, unknown>): NormalizedOpportunity {
  const amount = pick(value, "monetaryValue", "amount", "monetary_value");
  const numericAmount = typeof amount === "number" ? amount : typeof amount === "string" ? Number(amount) : NaN;
  return {
    id: asString(pick(value, "id", "_id", "opportunityId")) || "",
    name: asString(pick(value, "name", "title")),
    stage: asString(pick(value, "stage", "pipelineStage", "pipelineStageName", "status")),
    status: asString(pick(value, "status")),
    pipeline: asString(pick(value, "pipelineName", "pipeline")),
    monetaryValue: Number.isFinite(numericAmount) ? numericAmount : undefined
  };
}

export function normalizePolicy(value: Record<string, unknown>): NormalizedPolicy {
  const firstName = asString(pick(value, "insuredFirstName"));
  const lastName = asString(pick(value, "insuredLastName"));
  const lineOfBusiness = pick(value, "lineOfBusiness", "lineOfBusinesses", "linesOfBusiness");
  const type = asString(pick(value, "type", "businessType", "description"))
    || (Array.isArray(lineOfBusiness)
      ? lineOfBusiness.map((item) => {
          const row = asRecord(item);
          return row ? asString(pick(row, "name", "lineOfBusiness", "description")) : asString(item);
        }).filter(Boolean).join(", ") || undefined
      : asString(lineOfBusiness));
  const active = pick(value, "active", "isActive");
  const isQuote = pick(value, "isQuote");
  return {
    id: asString(pick(value, "id", "databaseId", "policyDatabaseId")) || "",
    insuredId: asString(pick(value, "insuredId", "insuredDatabaseId")),
    insuredName: asString(pick(value, "insuredName", "insuredCommercialName", "name")) || [firstName, lastName].filter(Boolean).join(" ") || undefined,
    insuredEmail: asString(pick(value, "insuredEmail", "email")),
    insuredPhone: asString(pick(value, "insuredPhone", "insuredPhoneNumber", "insuredCellPhone", "insuredSmsPhone", "phone")),
    number: asString(pick(value, "number", "policyNumber")),
    type,
    carrier: asString(pick(value, "carrier", "carrierName")),
    effectiveDate: asString(pick(value, "effectiveDate", "inceptionDate")),
    expirationDate: asString(pick(value, "expirationDate")),
    active: typeof active === "boolean" ? active : undefined,
    isQuote: typeof isQuote === "boolean" ? isQuote : undefined,
    status: asString(pick(value, "status", "additionalPolicyStatus")),
    raw: value
  };
}

export function normalizeEmail(value?: string): string | undefined {
  return value?.trim().toLowerCase() || undefined;
}

export function normalizePhone(value?: string): string | undefined {
  const digits = value?.replace(/\D/g, "");
  return digits && digits.length >= 7 ? digits.slice(-10) : undefined;
}
