export function getAppUrl(): string {
  const configured = process.env.APP_URL?.trim().replace(/\/$/, "");
  const fallback = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL.replace(/\/$/, "")}` : "http://localhost:3000";
  const candidate = configured || fallback;
  let url: URL;
  try { url = new URL(candidate); } catch { throw new Error("APP_URL must be a valid absolute URL."); }
  if (url.username || url.password || url.search || url.hash || (url.pathname !== "/" && url.pathname !== "")) {
    throw new Error("APP_URL must be the public origin only, without a path, query, or credentials.");
  }
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new Error("APP_URL must use HTTPS in production.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("APP_URL must use HTTP or HTTPS.");
  return url.origin;
}

export function isSecureRedirectUri(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.username || url.password || url.hash) return false;
    if (url.protocol === "https:") return true;
    return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  } catch {
    return false;
  }
}

export function safeLocalReturnTo(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  return value;
}
