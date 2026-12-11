"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, CircleHelp, Eye, EyeOff, LockKeyhole, Sparkles } from "lucide-react";

type Props = { nextPath?: string; googleState?: string };

function safeNextPath(path?: string) {
  return path && path.startsWith("/") && !path.startsWith("//") && !path.includes("\\") ? path : "/";
}

export function LoginForm({ nextPath, googleState }: Props) {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const next = safeNextPath(nextPath);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch(`/api/auth/${mode === "signup" ? "signup" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(mode === "signup" ? { name } : {}), email, password })
      });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error || "We couldn’t sign you in.");
      window.location.assign(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const googleHref = `/api/auth/google/start?next=${encodeURIComponent(next)}`;

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[.95fr_1.05fr]">
      <section className="relative hidden overflow-hidden bg-[#11233d] px-12 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div className="soft-grid absolute inset-0 opacity-60" />
        <div className="absolute -right-32 top-1/4 h-96 w-96 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-400 text-[#0b2636]"><Sparkles size={21} /></div>
          <span className="text-lg font-semibold tracking-tight">goshbuzz<span className="text-emerald-300">.</span></span>
        </div>
        <div className="relative z-10 max-w-xl pb-8">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.06] px-3 py-1.5 text-xs font-medium text-emerald-100"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> Your agency data, ready for AI</div>
          <h1 className="text-4xl font-semibold leading-[1.14] tracking-[-.04em] xl:text-5xl">A calmer way to connect your CRM to AI.</h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-slate-300">One secure bridge for Momentum AMS and GoHighLevel. No scripts, no copy-pasted API keys into ChatGPT or Claude.</p>
          <div className="mt-9 flex flex-col gap-3 text-sm text-slate-200">
            {["Keep credentials encrypted and private", "Choose exactly which sub-accounts AI can access", "Approve CRM changes before they happen"].map((item) => <div className="flex items-center gap-3" key={item}><CheckCircle2 size={17} className="text-emerald-300" />{item}</div>)}
          </div>
        </div>
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400"><span>© {new Date().getFullYear()} Goshbuzz</span><div className="flex gap-5"><Link href="/privacy" className="hover:text-white">Privacy</Link><Link href="/terms" className="hover:text-white">Terms</Link></div></div>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-[440px]">
          <div className="mb-10 flex items-center justify-between lg:hidden">
            <Link href="/" className="flex items-center gap-2.5"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#12233b] text-emerald-300"><Sparkles size={19} /></div><span className="font-semibold">goshbuzz<span className="text-mint">.</span></span></Link>
            <button type="button" onClick={() => setShowHelp(!showHelp)} className="rounded-full p-2 text-slate-400 hover:bg-slate-100"><CircleHelp size={19} /></button>
          </div>
          <div className="mb-8 hidden items-center justify-end lg:flex"><button type="button" onClick={() => setShowHelp(!showHelp)} className="flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-ink"><CircleHelp size={16} /> Need help?</button></div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-mint">{mode === "signup" ? "Start with Goshbuzz" : "Welcome back"}</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink">{mode === "signup" ? "Create your workspace" : "Sign in to your workspace"}</h2>
          <p className="mt-3 text-sm leading-6 text-slate-500">{mode === "signup" ? "Set up your secure agency connection in a few simple steps." : "Pick up right where you left off."}</p>

          {googleState && googleState !== "" && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{googleState === "not_configured" ? "Google sign-in is not set up yet. Use your email and password, or add the Google OAuth variables in deployment settings." : "Google sign-in didn’t complete. Please try again or use email and password."}</div>}
          {showHelp && <div className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-500">Need a hand? Email <a className="font-semibold text-mint" href="mailto:support@example.com">support@example.com</a> or read the <Link href="/docs" className="font-semibold text-mint">setup guide</Link>.</div>}

          <a href={googleHref} className="mt-8 flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-ink transition hover:bg-slate-50">
            <svg viewBox="0 0 48 48" aria-hidden="true" className="h-[18px] w-[18px]"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(0 4)"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.42 38.04 46.98 31.97 46.98 24.55Z" transform="translate(0 0)"/><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" transform="translate(0 0)"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.14 1.44-4.88 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" transform="translate(0 0)"/></svg>
            Continue with Google
          </a>

          <div className="my-6 flex items-center gap-3"><div className="h-px flex-1 bg-slate-200"/><span className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">or continue with email</span><div className="h-px flex-1 bg-slate-200"/></div>

          <form onSubmit={submit} className="space-y-4">
            {mode === "signup" && <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Your name</span><input autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Alex Morgan" className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none transition placeholder:text-slate-300 focus:border-mint focus:ring-4 focus:ring-emerald-50" /></label>}
            <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Work email</span><input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@agency.com" className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none transition placeholder:text-slate-300 focus:border-mint focus:ring-4 focus:ring-emerald-50" /></label>
            <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Password</span><div className="relative"><input type={showPassword ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={mode === "signup" ? 10 : 1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "signup" ? "At least 10 characters" : "Your password"} className="h-12 w-full rounded-xl border border-slate-200 px-4 pr-12 text-sm outline-none transition placeholder:text-slate-300 focus:border-mint focus:ring-4 focus:ring-emerald-50"/><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
            {error && <div role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
            <button disabled={busy} type="submit" className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#142b49] text-sm font-semibold text-white transition hover:bg-[#1d3b60] disabled:cursor-wait disabled:opacity-70">{busy ? "Please wait…" : mode === "signup" ? "Create secure workspace" : "Sign in"}{!busy && <ArrowRight size={16}/>}</button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">{mode === "signup" ? "Already have an account?" : "New to Goshbuzz?"} <button type="button" onClick={() => { setError(""); setMode(mode === "signup" ? "login" : "signup"); }} className="font-semibold text-mint hover:text-emerald-700">{mode === "signup" ? "Sign in" : "Create an account"}</button></p>
          <p className="mt-8 flex items-start gap-2 text-center text-[11px] leading-5 text-slate-400"><LockKeyhole size={13} className="mt-0.5 shrink-0"/>Your CRM access keys are encrypted before storage. Read our <Link href="/privacy" className="font-medium text-slate-500 underline underline-offset-2">Privacy Policy</Link> and <Link href="/terms" className="font-medium text-slate-500 underline underline-offset-2">Terms</Link>.</p>
        </div>
      </section>
    </main>
  );
}
