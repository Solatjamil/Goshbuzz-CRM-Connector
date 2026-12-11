export type CRMProvider = "momentum" | "ghl" | "generic";

export type NormalizedContact = {
  id: string;
  firstName?: string;
  lastName?: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  tags?: string[];
  source?: string;
  raw?: Record<string, unknown>;
};

export type NormalizedOpportunity = {
  id: string;
  name?: string;
  stage?: string;
  status?: string;
  pipeline?: string;
  monetaryValue?: number;
};

export type NormalizedPolicy = {
  id: string;
  insuredId?: string;
  insuredName?: string;
  insuredEmail?: string;
  insuredPhone?: string;
  number?: string;
  type?: string;
  carrier?: string;
  effectiveDate?: string;
  expirationDate?: string;
  active?: boolean;
  isQuote?: boolean;
  status?: string;
  raw?: Record<string, unknown>;
};

export type CRMLocation = { id: string; name: string; companyId?: string };
export type ContactKind = "prospect" | "insured";

export interface CRMAdapter {
  readonly provider: CRMProvider;
  testConnection(): Promise<{ ok: true; detail?: string } | { ok: false; detail: string }>;
  searchContacts(query: string, locationId?: string): Promise<NormalizedContact[]>;
  getContact?(contactId: string, locationId?: string): Promise<NormalizedContact | null>;
  listLocations?(): Promise<CRMLocation[]>;
  getOpportunities?(contactId: string, locationId?: string): Promise<NormalizedOpportunity[]>;
  createOrUpdateContact?(contact: NormalizedContact, kind: ContactKind): Promise<{ id?: string; message?: string }>;
  listExpiringPolicies?(days: number): Promise<NormalizedPolicy[]>;
  getPoliciesForContact?(contactId: string): Promise<NormalizedPolicy[]>;
  createNote?(insuredId: string, note: string): Promise<void>;
  sendSms?(locationId: string, contactId: string, message: string): Promise<{ messageId?: string }>;
}
