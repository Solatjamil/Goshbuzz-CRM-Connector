"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity, ArrowRight, ArrowUpRight, BadgeCheck, BookOpen, Check, ChevronDown,
  CircleHelp, Copy, ExternalLink, Eye, EyeOff, KeyRound, Layers3, LifeBuoy, Link2,
  LockKeyhole, LogIn, LogOut, MessageCircle, MoreHorizontal, RefreshCw, Settings2,
  Shield, ShieldCheck, Sparkles, WandSparkles, X
} from "lucide-react";

type SubAccount = { id: string; externalId: string; name: string; enabled: boolean };
type Connection = { id: string; provider: string; name: string; status: string; lastTestAt?: string | null; subAccounts: SubAccount[] };
type Overview = {
  authenticated: boolean;
  user?: { id: string; email: string; name: string };
  organization?: { id: string; name: string; slug: string };
  mcpUrl?: string;
  connections?: Connection[];
  error?: string;
};
type Notice = { kind: "success" | "error" | "info"; text: string };

function cn(...classes: Array<string | undefined | false>) { return classes.filter(Boolean).join(" "); }

function StatusPill({ connected, children }: { connected: boolean; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.08em]", connected ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500")}><span className={cn("h-1.5 w-1.5 rounded-full", connected ? "bg-emerald-500" : "bg-slate-400")} />{children}</span>;
}

function BrandMark({ small = false }: { small?: boolean }) {
  return <div className={cn("flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#45d3b2] to-[#16a487] text-[#0c2a36] shadow-[0_8px_20px_rgba(38,185,154,.22)]", small ? "h-9 w-9 rounded-xl" : "h-10 w-10")}><Sparkles size={small ? 18 : 20} strokeWidth={2.6} /></div>;
}

function NoticeBar({ notice, close }: { notice: Notice; close: () => void }) {
  const color = notice.kind === "error" ? "border-rose-200 bg-rose-50 text-rose-800" : notice.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-blue-200 bg-blue-50 text-blue-800";
  return <div role="status" className={cn("mb-5 flex items-start justify-between gap-4 rounded-2xl border px-4 py-3 text-sm", color)}><span>{notice.text}</span><button aria-label="Dismiss message" onClick={close} className="rounded-lg p-0.5 opacity-60 hover:opacity-100"><X size={16}/></button></div>;
}

function Toggle({ checked, disabled, onChange, label }: { checked: boolean; disabled?: boolean; onChange: () => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={onChange} className={cn("switch-track relative inline-flex h-6 w-11 shrink-0 items-center rounded-full disabled:cursor-wait disabled:opacity-60", checked ? "bg-mint" : "bg-slate-300")}><span className={cn("switch-knob inline-block h-[18px] w-[18px] rounded-full bg-white shadow-sm", checked ? "translate-x-[22px]" : "translate-x-[3px]")}/></button>;
}

function ConnectorLogo({ type }: { type: "momentum" | "ghl" }) {
  return type === "momentum"
    ? <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f2f6ff] text-[#4568b2]"><Shield size={24} strokeWidth={2.2}/></div>
    : <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1efff] text-[#6754c9]"><Layers3 size={24} strokeWidth={2.2}/></div>;
}

export function Dashboard() {
  const [overview, setOverview] = useState<Overview>({ authenticated: false, connections: [] });
  const [loading, setLoading] = useState(true);
  const [momentumMode, setMomentumMode] = useState<"token" | "login">("token");
  const [momentumToken, setMomentumToken] = useState("");
  const [momentumUsername, setMomentumUsername] = useState("");
  const [momentumPassword, setMomentumPassword] = useState("");
  const [showMomentumPassword, setShowMomentumPassword] = useState(false);
  const [ghlToken, setGhlToken] = useState("");
  const [ghlLocationId, setGhlLocationId] = useState("");
  const [showGhlFallback, setShowGhlFallback] = useState(false);
  const [showGhlToken, setShowGhlToken] = useState(false);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [advanced, setAdvanced] = useState(false);
  const [copied, setCopied] = useState(false);
  const [browserOrigin, setBrowserOrigin] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/account/overview", { cache: "no-store" });
      const data = await response.json() as Overview;
      setOverview(data);
      if (!response.ok && data.error) setNotice({ kind: "error", text: data.error });
    } catch {
      setNotice({ kind: "error", text: "We couldn’t reach your workspace. Please refresh and try again." });
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); setBrowserOrigin(window.location.origin); }, [refresh]);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const key = query.get("notice");
    const notices: Record<string, Notice> = {
      ghl_connected: { kind: "success", text: "GoHighLevel is connected. Choose which sub-accounts your AI tools can access." },
      ghl_oauth_not_configured: { kind: "error", text: "GoHighLevel OAuth is not configured yet. Add your Marketplace app credentials in the deployment settings, or use a Private Integration Token." },
      ghl_oauth_cancelled: { kind: "info", text: "GoHighLevel authorization was cancelled. No account was connected." },
      ghl_oauth_expired: { kind: "error", text: "That GoHighLevel authorization expired. Please start the connection again." },
      ghl_oauth_failed: { kind: "error", text: "GoHighLevel could not finish connecting. Check the OAuth callback and scopes, then try again." }
    };
    if (key && notices[key]) setNotice(notices[key]);
    if (key) {
      query.delete("notice");
      window.history.replaceState({}, "", `${window.location.pathname}${query.size ? `?${query}` : ""}${window.location.hash}`);
    }
  }, []);

  const connections = overview.connections || [];
  const momentum = connections.find((item) => item.provider === "momentum");
  const ghl = connections.find((item) => item.provider === "ghl");
  const activeLocations = ghl?.subAccounts.filter((account) => account.enabled).length || 0;
  const connectedCount = [momentum, ghl].filter((item) => item?.status === "connected").length;
  const mcpUrl = browserOrigin
    ? `${browserOrigin}/api/mcp`
    : overview.mcpUrl && !/localhost|127\.0\.0\.1/.test(overview.mcpUrl)
      ? overview.mcpUrl
      : "https://your-domain.com/api/mcp";

  const enabledLabel = useMemo(() => `${activeLocations} enabled`, [activeLocations]);

  function requireSignIn() {
    if (!overview.authenticated) {
      window.location.assign("/login");
      return false;
    }
    return true;
  }

  async function saveMomentum(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!requireSignIn()) return;
    setBusy("momentum");
    setNotice(null);
    try {
      const credentials = momentumMode === "token" ? { apiToken: momentumToken } : { username: momentumUsername, password: momentumPassword };
      const response = await fetch("/api/integrations/momentum", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(credentials)
      });
      const data = await response.json() as { error?: string; detail?: string };
      if (!response.ok) throw new Error(data.error || "Momentum could not connect.");
      setMomentumToken(""); setMomentumPassword("");
      setNotice({ kind: "success", text: data.detail || "Momentum AMS connection tested and saved securely." });
      await refresh();
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Momentum could not connect." });
    } finally { setBusy(""); }
  }

  async function saveGhlPat(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!requireSignIn()) return;
    setBusy("ghl-pat"); setNotice(null);
    try {
      const response = await fetch("/api/integrations/ghl/pat", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apiToken: ghlToken, locationId: ghlLocationId || undefined })
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "GoHighLevel could not connect.");
      setGhlToken(""); setGhlLocationId(""); setShowGhlFallback(false);
      setNotice({ kind: "success", text: "GoHighLevel token verified. Your available sub-accounts are ready to review." });
      await refresh();
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "GoHighLevel could not connect." });
    } finally { setBusy(""); }
  }

  async function toggleSubaccount(account: SubAccount) {
    if (!requireSignIn()) return;
    setBusy(`toggle-${account.id}`);
    try {
      const response = await fetch(`/api/integrations/ghl/subaccounts/${account.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: !account.enabled })
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not update sub-account.");
      setOverview((current) => ({ ...current, connections: current.connections?.map((connection) => connection.id === ghl?.id ? { ...connection, subAccounts: connection.subAccounts.map((item) => item.id === account.id ? { ...item, enabled: !account.enabled } : item) } : connection) }));
      setNotice({ kind: "success", text: `${account.name} is now ${!account.enabled ? "available to" : "hidden from"} AI tools.` });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Could not update sub-account." });
    } finally { setBusy(""); }
  }

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(mcpUrl);
      setCopied(true); setNotice({ kind: "success", text: "MCP server URL copied to your clipboard." });
      window.setTimeout(() => setCopied(false), 2200);
    } catch { setNotice({ kind: "error", text: "Clipboard access is unavailable. Select and copy the URL manually." }); }
  }

  async function signOut() {
    setBusy("signout");
    try { await fetch("/api/auth/logout", { method: "POST" }); setOverview({ authenticated: false, connections: [] }); setNotice({ kind: "info", text: "You’re signed out. Your connected CRM credentials remain encrypted in your workspace." }); }
    finally { setBusy(""); }
  }

  function connectGhl() {
    if (!requireSignIn()) return;
    window.location.assign("/api/integrations/ghl/authorize");
  }

  const nav = [
    { label: "Overview", href: "#overview", icon: Activity },
    { label: "CRM connections", href: "#connections", icon: Link2 },
    { label: "Connect to AI", href: "#ai-connection", icon: Sparkles },
    { label: "Setup guide", href: "#guide", icon: BookOpen }
  ];

  return (
    <div className="min-h-screen bg-[#f6f8fb] text-ink">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[246px] flex-col border-r border-slate-200/80 bg-white px-5 py-6 md:flex">
        <Link href="/" className="flex items-center gap-3 px-2"><BrandMark/><div><span className="text-[16px] font-bold tracking-tight">goshbuzz<span className="text-mint">.</span></span><span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[.15em] text-slate-400">AI connector</span></div></Link>
        <div className="mt-10 px-3 text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">Workspace</div>
        <nav className="mt-3 space-y-1">
          {nav.map(({ label, href, icon: Icon }, index) => <a key={href} href={href} className={cn("group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition", index === 0 ? "bg-[#eef8f5] text-[#118c72]" : "text-slate-500 hover:bg-slate-50 hover:text-ink")}><Icon size={17} className={index === 0 ? "text-mint" : "text-slate-400 group-hover:text-ink"}/>{label}{index === 0 && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-mint"/>}</a>)}
        </nav>
        <div className="mt-8 px-3 text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">Resources</div>
        <nav className="mt-3 space-y-1">
          <Link href="/docs" className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-ink"><BookOpen size={17} className="text-slate-400 group-hover:text-ink"/>User guide</Link>
          <Link href="/privacy" className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-ink"><ShieldCheck size={17} className="text-slate-400 group-hover:text-ink"/>Privacy &amp; security</Link>
          <a href="mailto:support@example.com" className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-ink"><LifeBuoy size={17} className="text-slate-400 group-hover:text-ink"/>Get support</a>
        </nav>
        <div className="mt-auto rounded-2xl border border-slate-200 bg-[#f9fbfd] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink"><LockKeyhole size={15} className="text-mint"/>Built for privacy</div>
          <p className="mt-2 text-[11px] leading-5 text-slate-500">Your CRM credentials are encrypted before they’re stored.</p>
          <Link href="/privacy" className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-mint">Learn about security <ArrowUpRight size={12}/></Link>
        </div>
      </aside>

      <div className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur md:hidden">
        <Link href="/" className="flex items-center gap-2.5"><BrandMark small/><span className="font-bold">goshbuzz<span className="text-mint">.</span></span></Link>
        <button aria-label="Toggle navigation" onClick={() => setMobileMenu(!mobileMenu)} className="rounded-xl border border-slate-200 p-2 text-slate-500"><MoreHorizontal size={20}/></button>
        {mobileMenu && <div className="absolute left-3 right-3 top-[60px] rounded-2xl border border-slate-200 bg-white p-2 shadow-soft">{nav.map(({ label, href, icon: Icon }) => <a key={href} href={href} onClick={() => setMobileMenu(false)} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"><Icon size={17}/>{label}</a>)}</div>}
      </div>

      <main className="md:ml-[246px]">
        <header className="hidden h-[68px] items-center justify-between border-b border-slate-200/80 bg-white/70 px-8 lg:flex xl:px-11">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400"><span>Workspace</span><span className="text-slate-300">/</span><span className="font-semibold text-slate-600">Overview</span></div>
          <div className="flex items-center gap-4">
            <Link href="/docs" className="flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-ink"><CircleHelp size={16}/> Help center</Link>
            <span className="h-5 w-px bg-slate-200"/>
            {overview.authenticated ? <><span className="text-xs font-medium text-slate-500">{overview.user?.email}</span><button onClick={signOut} disabled={busy === "signout"} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100"><LogOut size={14}/>Sign out</button></> : <Link href="/login" className="rounded-lg bg-[#142b49] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d3b60]">Sign in</Link>}
          </div>
        </header>

        <div className="mx-auto max-w-[1320px] px-4 py-7 sm:px-7 lg:px-8 lg:py-9 xl:px-11">
          {notice && <NoticeBar notice={notice} close={() => setNotice(null)}/>}
          {overview.error && !notice && <NoticeBar notice={{ kind: "error", text: overview.error }} close={() => setOverview((current) => ({ ...current, error: undefined }))}/>}

          <section id="overview" className="scroll-mt-24">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[.17em] text-mint">Your agency workspace</p>
                <h1 className="mt-2 text-[27px] font-semibold tracking-[-.035em] text-[#13243b] sm:text-[32px]">{overview.authenticated ? `Welcome, ${overview.user?.name.split(" ")[0] || "back"}` : "Your CRM, ready for AI"}<span className="text-mint">.</span></h1>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">Connect your agency tools once. Your AI assistant can then find the right client information — without a developer or a pile of API keys.</p>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-slate-500 sm:inline-flex"><span className={cn("h-1.5 w-1.5 rounded-full", loading ? "animate-pulse bg-amber-400" : "bg-emerald-500")}/>{loading ? "Checking workspace" : "Secure connection"}</span>
                <button onClick={() => void refresh()} disabled={loading} aria-label="Refresh workspace" className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:text-ink disabled:opacity-50"><RefreshCw size={15} className={loading ? "animate-spin" : ""}/></button>
              </div>
            </div>

            <div className="mt-7 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card sm:p-5"><div className="flex items-center justify-between"><p className="text-[11px] font-semibold text-slate-500">Connected CRMs</p><div className="rounded-lg bg-blue-50 p-1.5 text-blue-600"><Link2 size={15}/></div></div><div className="mt-3 flex items-end gap-2"><span className="text-2xl font-semibold tracking-tight">{connectedCount}<span className="text-slate-300">/2</span></span><span className="mb-1 text-[10px] font-semibold text-slate-400">providers</span></div><div className="mt-2 text-[10px] text-slate-400">Momentum AMS + GoHighLevel</div></div>
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card sm:p-5"><div className="flex items-center justify-between"><p className="text-[11px] font-semibold text-slate-500">Enabled sub-accounts</p><div className="rounded-lg bg-violet-50 p-1.5 text-violet-600"><Layers3 size={15}/></div></div><div className="mt-3 flex items-end gap-2"><span className="text-2xl font-semibold tracking-tight">{activeLocations}</span><span className="mb-1 text-[10px] font-semibold text-slate-400">{activeLocations === 1 ? "location" : "locations"}</span></div><div className="mt-2 text-[10px] text-slate-400">Only selected locations are shared</div></div>
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card sm:p-5"><div className="flex items-center justify-between"><p className="text-[11px] font-semibold text-slate-500">AI connector</p><div className="rounded-lg bg-emerald-50 p-1.5 text-mint"><Sparkles size={15}/></div></div><div className="mt-3 flex items-end gap-2"><span className="text-[17px] font-semibold tracking-tight">Ready when you are</span></div><div className="mt-2 text-[10px] text-slate-400">One URL for ChatGPT and Claude</div></div>
            </div>
          </section>

          <section id="connections" className="mt-9 scroll-mt-24">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div><div className="flex items-center gap-2"><h2 className="text-lg font-semibold tracking-tight">Connect your CRMs</h2><span className="rounded-md bg-white px-2 py-1 text-[9px] font-bold uppercase tracking-[.1em] text-slate-400 shadow-sm">Step 1</span></div><p className="mt-1 text-xs text-slate-500">Your credentials are encrypted. They’re never shown to AI clients.</p></div>
              {overview.organization && <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-500"><ShieldCheck size={13} className="text-mint"/>{overview.organization.name}</span>}
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
              <article className="overflow-hidden rounded-[22px] border border-slate-200/80 bg-white shadow-card">
                <div className="flex items-start justify-between border-b border-slate-100 px-5 py-5 sm:px-6">
                  <div className="flex items-center gap-3.5"><ConnectorLogo type="momentum"/><div><h3 className="font-semibold tracking-tight">Momentum AMS</h3><p className="mt-1 text-[11px] text-slate-500">NowCerts agency management system</p></div></div>
                  <StatusPill connected={momentum?.status === "connected"}>{momentum?.status === "connected" ? "Connected" : "Not connected"}</StatusPill>
                </div>
                {momentum?.status === "connected" && <div className="flex items-center gap-3 border-b border-emerald-100 bg-emerald-50/60 px-5 py-3.5 sm:px-6"><div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-emerald-600"><BadgeCheck size={17}/></div><div><p className="text-xs font-semibold text-emerald-900">Connection verified</p><p className="mt-0.5 text-[10px] text-emerald-700">Credentials are encrypted and ready for AI tools.</p></div></div>}
                <div className="p-5 sm:p-6">
                  {!overview.authenticated && <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-3 text-[11px] leading-5 text-blue-800"><span className="font-bold">Save your setup:</span> create a workspace or sign in before connecting a live account.</div>}
                  <form onSubmit={saveMomentum} className="space-y-3.5">
                    <div className="flex items-center justify-between"><label className="text-xs font-semibold text-slate-600">How would you like to connect?</label><div className="flex rounded-lg bg-slate-100 p-0.5"><button type="button" onClick={() => setMomentumMode("token")} className={cn("rounded-md px-2.5 py-1.5 text-[10px] font-bold transition", momentumMode === "token" ? "bg-white text-ink shadow-sm" : "text-slate-500")}>API token</button><button type="button" onClick={() => setMomentumMode("login")} className={cn("rounded-md px-2.5 py-1.5 text-[10px] font-bold transition", momentumMode === "login" ? "bg-white text-ink shadow-sm" : "text-slate-500")}>Username</button></div></div>
                    {momentumMode === "token" ? <label className="block"><span className="sr-only">Momentum API token</span><input type="password" autoComplete="off" value={momentumToken} onChange={(event) => setMomentumToken(event.target.value)} placeholder="Paste your Momentum API token" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-xs outline-none transition placeholder:text-slate-400 focus:border-mint focus:ring-4 focus:ring-emerald-50" required={momentum?.status !== "connected"}/></label> : <div className="grid gap-3 sm:grid-cols-2"><label className="block"><span className="mb-1.5 block text-[10px] font-semibold text-slate-500">API username</span><input autoComplete="username" value={momentumUsername} onChange={(event) => setMomentumUsername(event.target.value)} placeholder="Integration username" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-xs outline-none focus:border-mint focus:ring-4 focus:ring-emerald-50" required={momentum?.status !== "connected"}/></label><label className="block"><span className="mb-1.5 block text-[10px] font-semibold text-slate-500">API password</span><div className="relative"><input type={showMomentumPassword ? "text" : "password"} autoComplete="new-password" value={momentumPassword} onChange={(event) => setMomentumPassword(event.target.value)} placeholder="Momentum password" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 pr-10 text-xs outline-none focus:border-mint focus:ring-4 focus:ring-emerald-50" required={momentum?.status !== "connected"}/><button type="button" onClick={() => setShowMomentumPassword(!showMomentumPassword)} aria-label={showMomentumPassword ? "Hide password" : "Show password"} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400">{showMomentumPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></div></label></div>}
                    <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between"><p className="max-w-[260px] text-[10px] leading-4 text-slate-400">Use a dedicated API Integration account. API token is the easiest option.</p><button disabled={busy === "momentum"} type="submit" className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#142b49] px-4 text-[11px] font-bold text-white transition hover:bg-[#1d3b60] disabled:opacity-60">{busy === "momentum" ? <RefreshCw size={14} className="animate-spin"/> : <ShieldCheck size={15}/>}Test &amp; save</button></div>
                  </form>
                  <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-[10px] text-slate-400"><LockKeyhole size={12} className="text-mint"/>We never store or log your credentials in plain text.</div>
                </div>
              </article>

              <article className="overflow-hidden rounded-[22px] border border-slate-200/80 bg-white shadow-card">
                <div className="flex items-start justify-between border-b border-slate-100 px-5 py-5 sm:px-6">
                  <div className="flex items-center gap-3.5"><ConnectorLogo type="ghl"/><div><h3 className="font-semibold tracking-tight">GoHighLevel</h3><p className="mt-1 text-[11px] text-slate-500">Connect your agency locations</p></div></div>
                  <StatusPill connected={ghl?.status === "connected"}>{ghl?.status === "connected" ? "Connected" : "Not connected"}</StatusPill>
                </div>
                {ghl?.status === "connected" && <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/60 px-5 py-3.5 sm:px-6"><div className="flex items-center gap-2.5"><div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-emerald-600"><BadgeCheck size={17}/></div><div><p className="text-xs font-semibold text-emerald-900">{ghl.subAccounts.length} {ghl.subAccounts.length === 1 ? "sub-account" : "sub-accounts"} found</p><p className="mt-0.5 text-[10px] text-emerald-700">{enabledLabel} available to AI</p></div></div><button onClick={connectGhl} className="text-[10px] font-bold text-emerald-800 hover:underline">Reconnect</button></div>}
                <div className="p-5 sm:p-6">
                  {!overview.authenticated && <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-3 text-[11px] leading-5 text-blue-800"><span className="font-bold">Save your setup:</span> sign in before connecting a live account.</div>}
                  <button type="button" onClick={connectGhl} className="group flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#6c55d8] text-xs font-bold text-white transition hover:bg-[#5b43c7]"><Layers3 size={15}/>Connect GoHighLevel with OAuth<ArrowRight size={14} className="transition group-hover:translate-x-0.5"/></button>
                  <div className="my-4 flex items-center gap-3"><div className="h-px flex-1 bg-slate-100"/><span className="text-[9px] font-bold uppercase tracking-[.15em] text-slate-400">or use a private token</span><div className="h-px flex-1 bg-slate-100"/></div>
                  <button type="button" onClick={() => setShowGhlFallback(!showGhlFallback)} className="flex w-full items-center justify-between text-left text-[11px] font-semibold text-slate-500 hover:text-ink"><span className="flex items-center gap-2"><KeyRound size={14}/>Use a Private Integration Token</span><ChevronDown size={15} className={cn("transition", showGhlFallback ? "rotate-180" : "")}/></button>
                  {showGhlFallback && <form onSubmit={saveGhlPat} className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <label className="block"><span className="mb-1.5 block text-[10px] font-semibold text-slate-500">Private Integration Token</span><div className="relative"><input type={showGhlToken ? "text" : "password"} autoComplete="off" value={ghlToken} onChange={(event) => setGhlToken(event.target.value)} placeholder="Paste your token" required className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 pr-10 text-xs outline-none focus:border-mint focus:ring-4 focus:ring-emerald-50"/><button type="button" aria-label={showGhlToken ? "Hide token" : "Show token"} onClick={() => setShowGhlToken(!showGhlToken)} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400">{showGhlToken ? <EyeOff size={14}/> : <Eye size={14}/>}</button></div></label>
                    <label className="block"><span className="mb-1.5 block text-[10px] font-semibold text-slate-500">Location ID <span className="font-normal text-slate-400">(for location-scoped tokens)</span></span><input value={ghlLocationId} onChange={(event) => setGhlLocationId(event.target.value)} placeholder="Optional · e.g. abc123..." className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-mint focus:ring-4 focus:ring-emerald-50"/></label>
                    <p className="text-[10px] leading-4 text-slate-400">Private tokens are often limited to one location. OAuth can discover agency sub-accounts.</p>
                    <button disabled={busy === "ghl-pat"} type="submit" className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#142b49] text-[11px] font-bold text-white disabled:opacity-60">{busy === "ghl-pat" ? <RefreshCw size={13} className="animate-spin"/> : <ShieldCheck size={14}/>}Test token &amp; save</button>
                  </form>}
                  {ghl?.subAccounts.length ? <div className="mt-5 border-t border-slate-100 pt-4"><div className="mb-2 flex items-center justify-between"><p className="text-[10px] font-bold uppercase tracking-[.13em] text-slate-400">Choose what AI can access</p><span className="text-[10px] font-semibold text-slate-400">{enabledLabel}</span></div><div className="max-h-[190px] divide-y divide-slate-100 overflow-y-auto pr-1">{ghl.subAccounts.map((account) => <div key={account.id} className="flex items-center justify-between gap-3 py-2.5"><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-700">{account.name}</p><p className="mt-0.5 truncate text-[10px] text-slate-400">{account.externalId}</p></div><Toggle checked={account.enabled} disabled={busy === `toggle-${account.id}`} onChange={() => void toggleSubaccount(account)} label={`${account.enabled ? "Disable" : "Enable"} ${account.name}`}/></div>)}</div></div> : null}
                  <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-[10px] text-slate-400"><LockKeyhole size={12} className="text-mint"/>Choose the locations your AI assistant can see.</div>
                </div>
              </article>
            </div>

            <div className="mt-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card sm:flex sm:items-center sm:justify-between sm:gap-5 sm:px-5">
              <div className="flex items-start gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><WandSparkles size={17}/></div><div><p className="text-xs font-semibold">Automatic field mapping</p><p className="mt-1 text-[11px] leading-5 text-slate-500">GHL contacts map to Momentum prospects or insureds using sensible defaults. No setup required.</p></div></div>
              <button type="button" onClick={() => setAdvanced(!advanced)} className="mt-3 inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50 sm:mt-0"><Settings2 size={13}/>{advanced ? "Hide advanced" : "Advanced"}<ChevronDown size={13} className={advanced ? "rotate-180" : ""}/></button>
              {advanced && <div className="mt-4 grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4"><Mapping from="Contact name" to="Insured / prospect name"/><Mapping from="Email" to="Email address"/><Mapping from="Phone" to="Mobile phone"/><Mapping from="Tags & source" to="Lead source"/></div>}
            </div>
          </section>

          <section id="ai-connection" className="mt-10 scroll-mt-24">
            <div className="mb-4 flex items-end justify-between gap-4"><div><div className="flex items-center gap-2"><h2 className="text-lg font-semibold tracking-tight">Connect to your AI assistant</h2><span className="rounded-md bg-white px-2 py-1 text-[9px] font-bold uppercase tracking-[.1em] text-slate-400 shadow-sm">Step 2</span></div><p className="mt-1 text-xs text-slate-500">One secure MCP server URL works for both ChatGPT and Claude.</p></div><span className="hidden items-center gap-1.5 text-[10px] font-semibold text-slate-400 sm:inline-flex"><ShieldCheck size={14} className="text-mint"/>OAuth protected</span></div>
            <div className="relative overflow-hidden rounded-[24px] bg-[#12243e] p-5 text-white shadow-[0_20px_50px_rgba(18,36,62,.16)] sm:p-7">
              <div className="soft-grid absolute inset-0 opacity-20"/><div className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-emerald-400/10 blur-2xl"/>
              <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
                <div className="max-w-lg"><div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.07] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[.14em] text-emerald-100"><span className="pulse-dot h-1.5 w-1.5 rounded-full bg-emerald-300"/>Your private MCP endpoint</div><h3 className="mt-3 text-xl font-semibold tracking-tight">One link. Your CRM, connected.</h3><p className="mt-1.5 text-xs leading-5 text-slate-300">Sign in to Goshbuzz through OAuth when ChatGPT or Claude asks. You won’t paste an API key.</p></div>
                <div className="flex shrink-0 items-center gap-2 rounded-2xl border border-white/10 bg-white/[.08] p-2"><div className="min-w-0 px-2 sm:min-w-[290px]"><p className="text-[9px] font-bold uppercase tracking-[.14em] text-slate-400">MCP server URL</p><p className="mt-1 truncate font-mono text-xs text-emerald-100">{mcpUrl}</p></div><button onClick={() => void copyUrl()} aria-label="Copy MCP URL" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#142b49] transition hover:bg-emerald-50">{copied ? <Check size={17}/> : <Copy size={16}/>}</button></div>
              </div>
              <div className="relative z-10 mt-6 flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-2 text-[10px] leading-5 text-slate-300"><LockKeyhole size={14} className="shrink-0 text-emerald-300"/>Each AI app gets its own permissioned connection.</div><div className="flex gap-2"><a href="https://chatgpt.com/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-[10px] font-bold text-[#142b49] transition hover:bg-emerald-50">Open ChatGPT <ExternalLink size={12}/></a><a href="https://claude.ai/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 px-3.5 py-2.5 text-[10px] font-bold text-white transition hover:bg-white/10">Open Claude <ExternalLink size={12}/></a></div></div>
            </div>
          </section>

          <section id="guide" className="mt-10 scroll-mt-24">
            <div className="mb-4 flex items-end justify-between gap-3"><div><div className="flex items-center gap-2"><h2 className="text-lg font-semibold tracking-tight">You’re three small steps away</h2><span className="rounded-md bg-white px-2 py-1 text-[9px] font-bold uppercase tracking-[.1em] text-slate-400 shadow-sm">Step 3</span></div><p className="mt-1 text-xs text-slate-500">A quick guide for whichever AI you use.</p></div><Link href="/docs" className="hidden items-center gap-1 text-[10px] font-bold text-mint hover:text-emerald-700 sm:inline-flex">Full guide <ArrowRight size={13}/></Link></div>
            <div className="grid gap-3 md:grid-cols-2">
              <GuideCard app="ChatGPT" color="bg-[#e8f8f4] text-[#129676]" logo={<Sparkles size={18}/>} steps={["Open ChatGPT → Settings → Apps", "Choose Add custom connector and paste your MCP URL", "Sign in to Goshbuzz, review access, then Allow"]} href="https://chatgpt.com/"/>
              <GuideCard app="Claude" color="bg-[#fff2e9] text-[#bd6d3d]" logo={<MessageCircle size={18}/>} steps={["Open Claude → Settings → Connectors", "Select Add custom connector and paste your MCP URL", "Sign in to Goshbuzz, review access, then Allow"]} href="https://claude.ai/"/>
            </div>
          </section>

          <section className="mt-8 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-card sm:flex sm:items-center sm:justify-between sm:gap-5 sm:px-5">
            <div className="flex items-start gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-500"><ShieldCheck size={17}/></div><div><p className="text-xs font-semibold">You stay in control</p><p className="mt-1 max-w-xl text-[10px] leading-5 text-slate-500">AI actions follow your permissions. SMS needs a clear confirmation, and you can turn off any sub-account at any time. Keep a licensed team member involved in insurance decisions.</p></div></div>
            <Link href="/privacy" className="mt-3 inline-flex shrink-0 items-center gap-1.5 text-[10px] font-bold text-slate-500 hover:text-ink sm:mt-0">Privacy details <ArrowUpRight size={13}/></Link>
          </section>

          <footer className="mt-7 flex flex-col items-center justify-between gap-3 pb-5 text-[10px] text-slate-400 sm:flex-row"><span>© {new Date().getFullYear()} Goshbuzz CRM Connector</span><div className="flex items-center gap-4"><Link href="/privacy" className="hover:text-ink">Privacy</Link><Link href="/terms" className="hover:text-ink">Terms</Link><Link href="/docs" className="hover:text-ink">User guide</Link>{overview.authenticated ? <button onClick={signOut} className="inline-flex items-center gap-1 hover:text-ink"><LogOut size={12}/>Sign out</button> : <Link href="/login" className="inline-flex items-center gap-1 hover:text-ink"><LogIn size={12}/>Sign in</Link>}</div></footer>
        </div>
      </main>
    </div>
  );
}

function Mapping({ from, to }: { from: string; to: string }) {
  return <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"><span className="text-[10px] font-semibold text-slate-600">{from}</span><ArrowRight size={12} className="text-mint"/><span className="text-[10px] text-slate-400">{to}</span></div>;
}

function GuideCard({ app, color, logo, steps, href }: { app: string; color: string; logo: React.ReactNode; steps: string[]; href: string }) {
  return <article className="rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-card">
    <div className="flex items-center justify-between"><div className="flex items-center gap-3"><div className={cn("flex h-9 w-9 items-center justify-center rounded-xl", color)}>{logo}</div><div><h3 className="text-sm font-semibold">Connect with {app}</h3><p className="mt-0.5 text-[10px] text-slate-400">About 30 seconds</p></div></div><a aria-label={`Open ${app}`} href={href} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-slate-400 hover:bg-slate-50 hover:text-ink"><ArrowUpRight size={16}/></a></div>
    <div className="mt-5 space-y-3">{steps.map((step, index) => <div key={step} className="flex items-start gap-3"><span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold", index === 2 ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500")}>{index + 1}</span><p className="text-[11px] leading-5 text-slate-500">{step}</p></div>)}</div>
  </article>;
}
