import Link from "next/link";
import { ArrowLeft, Check, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import { findOAuthClient, validateOAuthRequest } from "@/lib/oauth";
import { getAppUrl } from "@/lib/urls";
import { SUPPORTED_SCOPES } from "@/lib/oauth-constants";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

function paramsToUrlSearchParams(search: SearchParams) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (typeof value === "string") params.set(key, value);
    else if (Array.isArray(value)) value.forEach((item) => params.append(key, item));
  }
  return params;
}

function authorizePath(params: URLSearchParams) {
  return `/oauth/authorize?${params.toString()}`;
}

export default async function AuthorizePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const input = paramsToUrlSearchParams(await searchParams);
  const clientId = input.get("client_id") || "";
  const client = clientId ? await findOAuthClient(clientId) : null;
  const valid = client ? validateOAuthRequest(input, client) : { error: "invalid_client" as const };
  const auth = await getAuthContext();

  if (!client || "error" in valid) {
    return (
      <main className="min-h-screen bg-[#f5f7fa] px-5 py-14 text-ink">
        <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-9 shadow-soft">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600"><LockKeyhole size={23} /></div>
          <h1 className="text-2xl font-semibold">This connection request can’t be verified</h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">The requesting app or redirect details are invalid. Close this page and try connecting again from ChatGPT or Claude.</p>
          <Link href="/" className="mt-7 inline-flex rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-white">Back to Goshbuzz</Link>
        </div>
      </main>
    );
  }

  if (!auth) {
    const loginUrl = new URL("/login", getAppUrl());
    loginUrl.searchParams.set("next", authorizePath(input));
    return (
      <main className="min-h-screen bg-[#f5f7fa] px-5 py-14 text-ink">
        <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-9 shadow-soft">
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-mint"><LockKeyhole size={23} /></div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-mint">Secure authorization</p>
          <h1 className="mt-3 text-2xl font-semibold">Sign in to approve access</h1>
          <p className="mt-3 text-sm leading-6 text-slate-500"><strong>{client.clientName}</strong> is requesting access to your connected Momentum AMS and GoHighLevel sub-accounts. Sign in first, then review the permissions before approving.</p>
          <Link href={loginUrl.pathname + loginUrl.search} className="mt-7 inline-flex w-full justify-center rounded-xl bg-ink px-5 py-3.5 text-sm font-semibold text-white">Continue to sign in</Link>
          <Link href="/" className="mt-4 flex items-center justify-center gap-2 text-sm font-medium text-slate-500 hover:text-ink"><ArrowLeft size={15} /> Back to Goshbuzz</Link>
        </div>
      </main>
    );
  }

  const scopes = valid.value.scopes as string[];
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_right,_#e9faf5,_transparent_38%),#f5f7fa] px-5 py-12 text-ink">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center gap-3 text-sm font-semibold text-slate-500"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#132540] text-white"><Sparkles size={17} /></div> Goshbuzz <span className="text-slate-300">/</span> Secure authorization</div>
        <section className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-soft">
          <div className="border-b border-slate-100 px-8 py-8 sm:px-10">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-mint"><ShieldCheck size={28} /></div>
            <p className="mt-6 text-xs font-bold uppercase tracking-[.17em] text-mint">Review access</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{client.clientName} wants to connect</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-500">ChatGPT / Claude wants to access your connected Momentum AMS &amp; GoHighLevel sub-accounts. You’re signed in as <strong className="text-ink">{auth.user.email}</strong>.</p>
          </div>
          <div className="px-8 py-8 sm:px-10">
            <h2 className="text-sm font-semibold">This app is requesting</h2>
            <div className="mt-4 space-y-3">
              {scopes.includes("crm:read") && <div className="flex gap-3 rounded-2xl bg-slate-50 p-4"><div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Check size={14} /></div><div><p className="text-sm font-semibold">Read CRM information</p><p className="mt-1 text-xs leading-5 text-slate-500">Search client details, connected sub-accounts, opportunities, and policy expirations.</p></div></div>}
              {scopes.includes("crm:write") && <div className="flex gap-3 rounded-2xl bg-slate-50 p-4"><div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Check size={14} /></div><div><p className="text-sm font-semibold">Make approved CRM updates</p><p className="mt-1 text-xs leading-5 text-slate-500">Sync a lead to Momentum and send an SMS only after you confirm the exact message.</p></div></div>}
            </div>
            <p className="mt-4 rounded-xl border border-amber-100 bg-amber-50 px-3.5 py-3 text-xs leading-5 text-amber-900">Only continue if you started this connection from a client you trust. The app name is supplied by the requesting client and is not independently verified by Goshbuzz.</p>
            <form method="post" action="/oauth/authorize/decision" className="mt-7 grid gap-3 sm:grid-cols-2">
              {["client_id", "redirect_uri", "response_type", "code_challenge", "code_challenge_method", "state", "scope", "resource"].map((key) => {
                const value = key === "scope" ? scopes.join(" ") : (input.get(key) || (key === "resource" ? valid.value.resource : ""));
                return <input key={key} type="hidden" name={key} value={value} />;
              })}
              <button type="submit" name="decision" value="deny" className="rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">Deny</button>
              <button type="submit" name="decision" value="allow" className="rounded-xl bg-[#142b49] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#1d3b60]">Allow access</button>
            </form>
            <p className="mt-5 text-center text-xs leading-5 text-slate-400">Access is limited to the permissions shown above. You can disconnect the AI client at any time by revoking its access.</p>
          </div>
        </section>
        <p className="mt-5 text-center text-xs text-slate-400">{SUPPORTED_SCOPES.join(" · ")} · OAuth 2.1 with PKCE</p>
      </div>
    </main>
  );
}
