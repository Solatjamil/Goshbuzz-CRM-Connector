import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import { loadOrganizationAdapters } from "@/lib/adapters";
import type { LoadedGhlAccount } from "@/lib/adapters";
import type { NormalizedContact, NormalizedPolicy } from "@/lib/adapters/types";
import { asRecord, normalizeEmail, normalizePhone, pick } from "@/lib/adapters/helpers";

type MCPIdentity = {
  userId: string;
  organizationId: string;
  scopes: string[];
};

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };

function output(value: unknown): ToolResult {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }] };
}

function failure(error: unknown): ToolResult {
  return { content: [{ type: "text", text: error instanceof Error ? error.message : "The CRM operation failed." }], isError: true };
}

function hasScope(identity: MCPIdentity, scope: "crm:read" | "crm:write"): boolean {
  return identity.scopes.includes(scope);
}

function requireScope(identity: MCPIdentity, scope: "crm:read" | "crm:write") {
  if (!hasScope(identity, scope)) throw new Error(`This tool requires the ${scope} permission. Reconnect the MCP client and approve the requested permission.`);
}

function accountForLocation(accounts: LoadedGhlAccount[], locationId: string): LoadedGhlAccount {
  const account = accounts.find((item) => item.externalId === locationId);
  if (!account) throw new Error("That GoHighLevel sub-account is not enabled for this workspace.");
  return account;
}

function sameContact(left: NormalizedContact, right: NormalizedContact): boolean {
  const leftEmail = normalizeEmail(left.email);
  const rightEmail = normalizeEmail(right.email);
  const leftPhone = normalizePhone(left.phone);
  const rightPhone = normalizePhone(right.phone);
  if (leftEmail && rightEmail && leftEmail === rightEmail) return true;
  if (leftPhone && rightPhone && leftPhone === rightPhone) return true;
  // If comparable identifiers conflict, do not use a coincidentally identical name as a match.
  if ((leftEmail && rightEmail) || (leftPhone && rightPhone)) return false;
  return Boolean(left.name.trim() && right.name.trim() && left.name.trim().toLowerCase() === right.name.trim().toLowerCase());
}

function policyIsActive(policy: NormalizedPolicy): boolean {
  if (policy.active === false || policy.isQuote === true) return false;
  return !policy.status || !/cancel|expired|inactive|quote|non.?renew/i.test(policy.status);
}

function hasSmsOptOut(contact: Record<string, unknown>): boolean {
  const truthyOptOut = (value: unknown) => value === true || value === 1 || (typeof value === "string" && /^(true|yes|1|active|unsubscribed|opted.?out|revoked|denied)$/i.test(value.trim()));
  const falseOptIn = (value: unknown) => value === false || value === 0 || (typeof value === "string" && /^(false|no|0|unsubscribed|opted.?out|revoked|denied)$/i.test(value.trim()));
  if (["dnd", "phoneDnd", "smsDnd", "smsOptOut", "smsOptedOut", "unsubscribed"].some((key) => truthyOptOut(pick(contact, key)))) return true;
  if (["smsOptIn", "smsSubscribed", "smsConsent", "smsAllowed"].some((key) => falseOptIn(pick(contact, key)))) return true;
  const settings = asRecord(pick(contact, "dndSettings"));
  const sms = settings ? asRecord(pick(settings, "SMS")) : undefined;
  return Boolean(sms && truthyOptOut(pick(sms, "status")));
}

export function createMcpServer(identity: MCPIdentity): McpServer {
  const server = new McpServer({ name: "goshbuzz-crm-connector", version: "1.0.0" });

  server.registerTool("list_connected_subaccounts", {
    title: "List connected CRM accounts",
    description: "List this workspace's active GoHighLevel sub-accounts and Momentum AMS connection status.",
    inputSchema: {},
    annotations: { title: "List connected CRM accounts", readOnlyHint: true, destructiveHint: false, openWorldHint: false }
  }, async () => {
    try {
      requireScope(identity, "crm:read");
      const [connections, adapters] = await Promise.all([
        db.cRMConnection.findMany({ where: { organizationId: identity.organizationId }, include: { subAccounts: true } }) as Promise<Array<{
          provider: string; status: string; name: string; subAccounts: Array<{ externalId: string; name: string; enabled: boolean }>;
        }>>,
        loadOrganizationAdapters(identity.organizationId)
      ]);
      const momentum = connections.find((connection) => connection.provider === "momentum");
      const ghl = connections.find((connection) => connection.provider === "ghl");
      return output({
        momentum: { connected: momentum?.status === "connected", agency: momentum?.name || "Momentum AMS" },
        goHighLevel: {
          connected: ghl?.status === "connected",
          subAccounts: adapters.allGhlAccounts.map((account) => ({ id: account.externalId, name: account.name, enabled: account.enabled }))
        }
      });
    } catch (error) { return failure(error); }
  });

  server.registerTool("search_client_360", {
    title: "Search a client across CRMs",
    description: "Search Momentum AMS and enabled GoHighLevel sub-accounts by client name, email, or phone. Returns contact details, GHL opportunity stages, and active Momentum policies when available.",
    inputSchema: {
      query: z.string().trim().min(2).max(160).describe("Client name, email address, or phone number"),
      locationId: z.string().trim().max(200).optional().describe("Optional enabled GoHighLevel location ID to narrow the search")
    },
    annotations: { title: "Search client 360", readOnlyHint: true, destructiveHint: false, openWorldHint: true }
  }, async ({ query, locationId }) => {
    try {
      requireScope(identity, "crm:read");
      const { momentum, ghlAccounts } = await loadOrganizationAdapters(identity.organizationId);
      const chosenAccounts = locationId ? [accountForLocation(ghlAccounts, locationId)] : ghlAccounts;
      const [momentumMatches, ghlResults] = await Promise.all([
        momentum ? momentum.searchContacts(query) : Promise.resolve([]),
        Promise.all(chosenAccounts.map(async (account) => {
          try {
            const contacts = await account.adapter.searchContacts(query, account.externalId);
            return await Promise.all(contacts.map(async (contact) => ({
              subAccount: account.name,
              locationId: account.externalId,
              contact,
              opportunities: account.adapter.getOpportunities ? await account.adapter.getOpportunities(contact.id, account.externalId) : []
            })));
          } catch (error) {
            return [{ subAccount: account.name, locationId: account.externalId, error: error instanceof Error ? error.message : "Search failed." }];
          }
        }))
      ]);
      const policiesByContact = await Promise.all(momentumMatches.map(async (contact) => {
        try {
          const policies = momentum?.getPoliciesForContact ? await momentum.getPoliciesForContact(contact.id) : [];
          return { contact, policies: policies.filter(policyIsActive) };
        } catch { return { contact, policies: [] as NormalizedPolicy[] }; }
      }));
      const ghlRows = ghlResults.flat();
      const matchedAcrossSystems = policiesByContact.some(({ contact }) => ghlRows.some((row) => "contact" in row && sameContact(contact, row.contact as NormalizedContact)));
      return output({
        query,
        momentum: policiesByContact.map(({ contact, policies }) => ({
          contact: { id: contact.id, name: contact.name, email: contact.email, phone: contact.phone },
          activePolicies: policies.map((policy) => ({ number: policy.number, type: policy.type, carrier: policy.carrier, expirationDate: policy.expirationDate, status: policy.status }))
        })),
        goHighLevel: ghlRows,
        matchedAcrossSystems
      });
    } catch (error) { return failure(error); }
  });

  server.registerTool("sync_ghl_lead_to_momentum", {
    title: "Sync a GoHighLevel lead to Momentum",
    description: "Fetch an enabled GoHighLevel contact and submit it to the Momentum AMS prospect or insured insert/update endpoint using the documented default field mapping. Confirm the agency's matching and deduplication rules before running in production.",
    inputSchema: {
      locationId: z.string().trim().min(1).max(200).describe("Enabled GoHighLevel sub-account location ID"),
      contactId: z.string().trim().min(1).max(200).describe("GoHighLevel contact ID"),
      recordType: z.enum(["prospect", "insured"]).default("prospect").describe("Create or update the Momentum record as a prospect or insured")
    },
    annotations: { title: "Sync lead to Momentum", readOnlyHint: false, destructiveHint: false, openWorldHint: true }
  }, async ({ locationId, contactId, recordType }) => {
    try {
      requireScope(identity, "crm:write");
      const { momentum, ghlAccounts } = await loadOrganizationAdapters(identity.organizationId);
      if (!momentum?.createOrUpdateContact) throw new Error("Connect Momentum AMS before syncing a lead.");
      const account = accountForLocation(ghlAccounts, locationId);
      const contact = await account.adapter.getContact?.(contactId, locationId);
      if (!contact) throw new Error("The GoHighLevel contact could not be found.");
      if (!contact.email && !contact.phone) throw new Error("The lead needs an email address or phone number before it can be synced.");
      const result = await momentum.createOrUpdateContact(contact, recordType);
      return output({ ok: true, source: { provider: "GoHighLevel", subAccount: account.name, contactId }, destination: "Momentum AMS", recordType, momentumId: result.id, message: result.message });
    } catch (error) { return failure(error); }
  });

  server.registerTool("get_expiring_policies", {
    title: "Get expiring Momentum policies",
    description: "Find active Momentum AMS policies expiring in the next number of days and match insured email or phone to enabled GoHighLevel contacts where possible.",
    inputSchema: { days: z.number().int().min(1).max(365).default(30).describe("How many days ahead to search, from 1 to 365") },
    annotations: { title: "Get expiring policies", readOnlyHint: true, destructiveHint: false, openWorldHint: true }
  }, async ({ days }) => {
    try {
      requireScope(identity, "crm:read");
      const { momentum, ghlAccounts } = await loadOrganizationAdapters(identity.organizationId);
      if (!momentum?.listExpiringPolicies) throw new Error("Connect Momentum AMS before looking up policies.");
      const policies = (await momentum.listExpiringPolicies(days)).filter(policyIsActive);
      const result = await Promise.all(policies.map(async (policy) => {
        const policyContact: NormalizedContact = {
          id: policy.insuredId || "",
          name: policy.insuredName || "",
          email: policy.insuredEmail,
          phone: policy.insuredPhone
        };
        const query = policy.insuredEmail || policy.insuredPhone || policy.insuredName;
        if (!query) return { policy: { id: policy.id, number: policy.number, insuredName: policy.insuredName, expirationDate: policy.expirationDate, carrier: policy.carrier, type: policy.type }, ghlMatches: [] };
        const matches = await Promise.all(ghlAccounts.map(async (account) => {
          try {
            const contacts = await account.adapter.searchContacts(query, account.externalId);
            return contacts
              .filter((contact) => sameContact(policyContact, contact))
              .map((contact) => ({ contactId: contact.id, name: contact.name, locationId: account.externalId, subAccount: account.name }));
          } catch { return []; }
        }));
        return { policy: { id: policy.id, number: policy.number, insuredName: policy.insuredName, expirationDate: policy.expirationDate, carrier: policy.carrier, type: policy.type }, ghlMatches: matches.flat() };
      }));
      return output({ days, count: result.length, policies: result });
    } catch (error) { return failure(error); }
  });

  server.registerTool("send_ghl_sms_update", {
    title: "Send a GoHighLevel SMS",
    description: "Send an SMS message to a contact through one enabled GoHighLevel sub-account. This action is consequential and requires confirmed=true after a human has approved the exact recipient and message.",
    inputSchema: {
      locationId: z.string().trim().min(1).max(200).describe("Enabled GoHighLevel location ID"),
      contactId: z.string().trim().min(1).max(200).describe("GoHighLevel contact ID that is opted in to receive messages"),
      message: z.string().trim().min(1).max(1600).describe("Exact SMS text to send"),
      confirmed: z.boolean().describe("Must be true only after the user has confirmed this exact SMS and recipient")
    },
    annotations: { title: "Send SMS update", readOnlyHint: false, destructiveHint: true, openWorldHint: true }
  }, async ({ locationId, contactId, message, confirmed }) => {
    try {
      requireScope(identity, "crm:write");
      if (!confirmed) return output({ sent: false, confirmationRequired: true, message: "No SMS was sent. Ask the user to confirm this exact recipient and message, then call again with confirmed=true." });
      const { ghlAccounts } = await loadOrganizationAdapters(identity.organizationId);
      const account = accountForLocation(ghlAccounts, locationId);
      if (!account.adapter.sendSms) throw new Error("SMS sending is not supported for this GoHighLevel connection.");
      const recipient = await account.adapter.getContact?.(contactId, locationId);
      if (!recipient) throw new Error("The GoHighLevel contact could not be found.");
      if (!normalizePhone(recipient.phone)) throw new Error("This contact does not have a valid phone number to text.");
      const rawContact = recipient.raw || {};
      if (hasSmsOptOut(rawContact)) {
        throw new Error("GoHighLevel marks this contact as do-not-disturb or opted out. No SMS was sent.");
      }
      const sent = await account.adapter.sendSms(locationId, contactId, message);
      return output({ sent: true, subAccount: account.name, contactId, messageId: sent.messageId });
    } catch (error) { return failure(error); }
  });

  return server;
}
