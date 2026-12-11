import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";

export const metadata = { title: "Terms of Service · Goshbuzz", description: "Terms for using the Goshbuzz CRM Connector." };

export default function TermsPage() {
  return <main className="min-h-screen bg-[#f6f8fb] px-5 py-10 text-ink sm:py-16"><article className="prose-page mx-auto max-w-3xl rounded-[28px] border border-slate-200 bg-white px-6 py-8 shadow-card sm:px-12 sm:py-12">
    <Link href="/" className="mb-8 inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-ink"><ArrowLeft size={15}/>Back to Goshbuzz</Link>
    <div className="mb-7 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><FileText size={23}/></div>
    <p className="text-xs font-bold uppercase tracking-[.16em] text-mint">Legal · Terms</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Terms of Service</h1>
    <p><strong>Effective date: December 11, 2026</strong></p>
    <p>These terms govern use of Goshbuzz CRM Connector (“Service”). By creating a workspace or connecting an AI client, you agree to these terms. Before public launch, the operator must identify its legal business name, jurisdiction, billing/support contact, and any applicable service-specific terms.</p>
    <h2>Who may use the Service</h2>
    <p>You must be authorized to act for your agency and to connect its Momentum AMS / NowCerts and GoHighLevel accounts. Keep your account details secure, use a dedicated integration user where available, and promptly revoke access that is no longer needed.</p>
    <h2>CRM permissions and responsibility</h2>
    <p>You choose which provider credentials and GoHighLevel locations to connect. You are responsible for confirming that you have authority and lawful basis to disclose data to this Service and any AI client you authorize, selecting least-privilege scopes, and reviewing AI-generated output. You are also responsible for maintaining accurate CRM data, opt-in/consent requirements for messages, and any provider or carrier rules applicable to your agency.</p>
    <h2>AI actions and insurance decisions</h2>
    <p>The Service provides software access to CRM records. It does not provide insurance, legal, financial, underwriting, binding, or coverage advice. AI-generated summaries may be incomplete or incorrect. Do not rely on them as the sole basis for a coverage or eligibility decision. A licensed and authorized human must review consequential work. SMS and other write operations should be used only after confirming the correct recipient, content, permissions, and applicable consent.</p>
    <h2>Acceptable use</h2>
    <ul><li>Do not use the Service to violate law, provider terms, privacy rights, or communications-consent rules.</li><li>Do not attempt to bypass tenant boundaries, authorization scopes, rate limits, or security controls.</li><li>Do not connect credentials you do not control or are not authorized to use.</li><li>Do not upload malware or use the Service to send unlawful, misleading, or unsolicited messages.</li></ul>
    <h2>Availability and third-party services</h2>
    <p>The Service depends on hosting, database, AI client, and CRM providers. They may change or interrupt their APIs, scopes, or availability. We do not control third-party systems and are not responsible for their independent services, data handling, terms, or outages.</p>
    <h2>Security, suspension, and termination</h2>
    <p>We may suspend access to protect users, respond to suspected compromise, or comply with law. You may stop using the Service and revoke an AI client in its connector settings. Contact the service operator to remove saved CRM credentials. The production operator should provide an account-deletion workflow and support contact before launch.</p>
    <h2>Warranty and liability</h2>
    <p>To the extent permitted by law, the Service is provided “as is” and “as available,” without warranties that it will be uninterrupted, error-free, or suitable for a particular compliance or insurance workflow. Nothing in these terms limits liability that cannot lawfully be limited. The operator should have counsel insert jurisdiction-specific warranty, liability, indemnity, and dispute terms before commercial use.</p>
    <h2>Changes and contact</h2>
    <p>We may update these terms by publishing a revised version. Continued use after an update means you accept the revised terms. Add the operator&apos;s legal name and contact address here before launch. Questions can be directed to <a href="mailto:support@example.com">support@example.com</a>.</p>
    <div className="mt-9 border-t border-slate-100 pt-5 text-xs text-slate-400">This page is a starter template, not legal advice. Have counsel review it before launch.</div>
  </article></main>;
}
