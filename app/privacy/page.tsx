import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata = { title: "Privacy Policy · Goshbuzz", description: "How Goshbuzz CRM Connector handles account, CRM, and authorization data." };

export default function PrivacyPage() {
  return <main className="min-h-screen bg-[#f6f8fb] px-5 py-10 text-ink sm:py-16"><article className="prose-page mx-auto max-w-3xl rounded-[28px] border border-slate-200 bg-white px-6 py-8 shadow-card sm:px-12 sm:py-12">
    <Link href="/" className="mb-8 inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-ink"><ArrowLeft size={15}/>Back to Goshbuzz</Link>
    <div className="mb-7 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-mint"><ShieldCheck size={24}/></div>
    <p className="text-xs font-bold uppercase tracking-[.16em] text-mint">Legal · Privacy</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Privacy Policy</h1>
    <p><strong>Effective date: December 11, 2026</strong></p>
    <p>This Privacy Policy describes how the operator of Goshbuzz CRM Connector (“Goshbuzz,” “we,” “us”) processes information when you use this application. Before public launch, replace this text with your legal entity name and support contact and have counsel review it for your actual business, jurisdiction, subprocessors, and retention practices.</p>
    <h2>Information we process</h2>
    <ul><li><strong>Account information:</strong> name, email address, hashed password, workspace membership, and session metadata.</li><li><strong>Integration credentials:</strong> Momentum AMS / NowCerts and GoHighLevel API tokens, OAuth access/refresh tokens, selected location IDs, and connection status. Secrets are encrypted in the application database using AES-256-GCM; raw CRM credentials are not returned to the browser.</li><li><strong>CRM information:</strong> contact, opportunity, policy, and other records requested when a connected AI client invokes a tool. We process only the information needed to perform the requested operation.</li><li><strong>Authorization data:</strong> OAuth client metadata, PKCE authorization codes, token hashes, granted scopes, expiration, and revocation records.</li><li><strong>Operational information:</strong> request and error metadata needed to operate, secure, and troubleshoot the service. Do not place CRM secrets or sensitive customer data in support requests.</li></ul>
    <h2>How information is used</h2>
    <p>We use this information to create your workspace, connect provider APIs, authenticate AI clients, return CRM data you request, process explicitly requested sync/SMS actions, protect the service, and provide support. Goshbuzz does not use your agency CRM records to train general-purpose AI models. AI providers process information according to their own terms and your account settings when you send data to them.</p>
    <h2>Sharing and service providers</h2>
    <p>We share information only as needed to deliver the service: with the CRM provider you connect, the AI client you authorize, and infrastructure vendors used to host the application and database. Their processing is governed by their own terms. The deploying organization must identify its actual subprocessors here before production use. We do not sell personal information.</p>
    <h2>Retention and deletion</h2>
    <p>Account, integration, and authorization records are retained while your workspace is active or as needed for security, legal, and operational reasons. You can revoke an AI client&apos;s OAuth access through that client&apos;s connector settings. Removal of saved CRM credentials currently requires the service operator&apos;s assistance; revocation or removal does not automatically erase CRM data previously processed by an AI provider. A self-service workspace deletion and deletion-request channel must be configured by the service operator before public launch. Database backups may persist for a limited backup cycle.</p>
    <h2>Security</h2>
    <p>We use password hashing, HTTP-only session cookies, tenant-scoped database records, OAuth 2.1 with PKCE, hashed authorization/access tokens, and AES-256-GCM credential encryption. No Internet service can promise perfect security. Deploy only over HTTPS, keep encryption/database keys secret, and use least-privilege CRM credentials.</p>
    <h2>Your choices and rights</h2>
    <p>Depending on where you live, you may have rights to access, correct, export, or delete personal information or to object to certain processing. Contact your organization administrator or the service operator to make a request. The operator should add a monitored privacy contact before launch; the current placeholder is <a href="mailto:privacy@example.com">privacy@example.com</a>.</p>
    <h2>Children and sensitive data</h2>
    <p>This business service is not designed for children. Insurance records may contain sensitive personal information. Only connect accounts and request data you are authorized to process. Do not use this tool to make automated eligibility, coverage, underwriting, or other consequential decisions without appropriate human review.</p>
    <h2>Changes and contact</h2>
    <p>We may update this policy to reflect service or legal changes. The operator must publish a valid company and privacy contact before offering the service to customers. Questions can be directed to <a href="mailto:privacy@example.com">privacy@example.com</a>.</p>
    <div className="mt-9 border-t border-slate-100 pt-5 text-xs text-slate-400">This page is a software template, not legal advice. Replace placeholders and verify actual practices before launch.</div>
  </article></main>;
}
