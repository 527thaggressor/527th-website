// The DKS session of the squadron's own account ("Joshua Falken", Viewer in the
// wing), used to read the ATO. DKS has no public API, so the site signs in with
// the account's session cookie, like the browser does.
//
// The cookie lives in the database, encrypted (lib/db/settings.ts): an officer
// pastes it once in Pannello admin > Integrazioni. DKS signs in with NextAuth,
// whose session cookie lasts 30 days but is re-issued with a fresh expiry every
// time /api/auth/session is read with it. The sync (every 10 minutes) does that
// twice a day and stores the new cookie, so the session renews itself. If DKS
// ever refuses it, the officers' channel on Discord gets a message (once a day)
// and the admin panel turns red. DKS_COOKIE on Vercel still works as a seed.
import { DKS_ORIGIN } from "./dks.ts";

export const DKS_COOKIE_NAME = "__Secure-next-auth.session-token";
const ALT_NAMES = [DKS_COOKIE_NAME, "__Secure-authjs.session-token"];
const SECRET = "dks.cookie", META = "dks.session";
const RENEW_EVERY = 12 * 3600_000, NOTIFY_EVERY = 24 * 3600_000, WARN_DAYS = 7;

export type DksSession = {
  ok: boolean; expires: string | null; user: string | null; checked: string | null;
  renewed: string | null; by: string | null; source: "db" | "env" | "none"; notified?: string | null; error?: string;
};

/** What the officer pasted → a Cookie header. Accepts "name=value; …", "Cookie: …" or just the token. */
export function normalizeCookie(input: string, name = DKS_COOKIE_NAME): string {
  const s = input.trim().replace(/^cookie:\s*/i, "").replace(/[\r\n]+/g, "");
  if (!s) return "";
  if (/^[\w.-]+=/.test(s)) return s.split(/;\s*/).filter((p) => /^[\w.-]+=/.test(p)).join("; ");
  return `${name}=${s}`;
}

/** Applies Set-Cookie headers to a Cookie header: new values replace old ones, expired ones are dropped. */
export function mergeSetCookie(cookie: string, setCookies: string[], now = Date.now()): string {
  const jar = new Map(cookie.split(/;\s*/).filter(Boolean).map((p) => { const i = p.indexOf("="); return [p.slice(0, i), p.slice(i + 1)] as [string, string]; }));
  for (const sc of setCookies) {
    const [pair, ...attrs] = sc.split(/;\s*/);
    const i = pair.indexOf("=");
    if (i < 1) continue;
    const name = pair.slice(0, i), value = pair.slice(i + 1);
    const a = Object.fromEntries(attrs.map((x) => { const j = x.indexOf("="); return j < 0 ? [x.toLowerCase(), ""] : [x.slice(0, j).toLowerCase(), x.slice(j + 1)]; }));
    const gone = !value || a["max-age"] === "0" || (a.expires && Date.parse(a.expires) <= now);
    if (gone) jar.delete(name); else jar.set(name, value);
  }
  return [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
}

/** Only the auth cookies matter (and DKS may chunk a long one as name.0, name.1…). */
const authOnly = (cookie: string) => cookie.split(/;\s*/).filter((p) => /(session-token|csrf-token|callback-url)/.test(p.split("=")[0])).join("; ") || cookie;

/** Asks DKS who the cookie belongs to; DKS answers with a renewed cookie. */
export async function checkDks(cookie: string): Promise<{ ok: boolean; user: string | null; expires: string | null; cookie: string; error?: string }> {
  try {
    const r = await fetch(`${DKS_ORIGIN}/api/auth/session`, { headers: { cookie, accept: "application/json" }, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(10_000) });
    const j = r.ok ? ((await r.json().catch(() => null)) as { user?: { name?: string; email?: string }; expires?: string } | null) : null;
    const fresh = mergeSetCookie(cookie, r.headers.getSetCookie?.() ?? []);
    if (!j?.user) return { ok: false, user: null, expires: null, cookie, error: r.ok ? "DKS non riconosce la sessione" : `DKS HTTP ${r.status}` };
    return { ok: true, user: j.user.name ?? j.user.email ?? null, expires: j.expires ?? null, cookie: authOnly(fresh) };
  } catch (e) {
    return { ok: false, user: null, expires: null, cookie, error: `DKS non raggiungibile (${(e as Error).message})` };
  }
}

const dbOn = () => !!process.env.DATABASE_URL && !!process.env.AUTH_SECRET;
let memo: { at: number; cookie: string | null } | null = null;

/** The cookie to use: the database copy (kept fresh), else DKS_COOKIE. */
export async function dksCookie(): Promise<string | null> {
  if (memo && Date.now() - memo.at < 60_000) return memo.cookie;
  let cookie: string | null = null;
  if (dbOn()) {
    try { cookie = await (await import("./db/settings.ts")).getSecret(SECRET); } catch { /* database down: env below */ }
  }
  cookie ||= process.env.DKS_COOKIE ? normalizeCookie(process.env.DKS_COOKIE) : null;
  memo = { at: Date.now(), cookie };
  return cookie;
}

export async function dksSession(): Promise<DksSession> {
  const empty: DksSession = { ok: false, expires: null, user: null, checked: null, renewed: null, by: null, source: "none" };
  if (dbOn()) {
    try {
      const s = await import("./db/settings.ts");
      const [meta, has] = await Promise.all([s.getSetting<DksSession | null>(META, null), s.getSetting<string | null>(SECRET, null)]);
      if (has) return { ...empty, ...meta, source: "db" };
    } catch { /* fall through */ }
  }
  return process.env.DKS_COOKIE ? { ...empty, source: "env" } : empty;
}

/** Saves a cookie pasted in the admin panel, after DKS has accepted it. */
export async function saveDksCookie(input: string, by: string): Promise<DksSession> {
  if (!dbOn()) throw new Error("Serve il database (DATABASE_URL) e AUTH_SECRET");
  const tries = /^[\w.-]+=/.test(input.trim().replace(/^cookie:\s*/i, "")) ? [normalizeCookie(input)] : ALT_NAMES.map((n) => normalizeCookie(input, n));
  let res: Awaited<ReturnType<typeof checkDks>> | null = null;
  for (const c of tries) { res = await checkDks(c); if (res.ok) break; }
  if (!res?.ok) return { ok: false, expires: null, user: null, checked: new Date().toISOString(), renewed: null, by, source: "none", error: res?.error ?? "cookie vuoto" };
  const s = await import("./db/settings.ts");
  const at = new Date().toISOString();
  const meta: DksSession = { ok: true, expires: res.expires, user: res.user, checked: at, renewed: at, by, source: "db", notified: null };
  await s.setSecret(SECRET, res.cookie, by);
  await s.setSetting(META, meta, by);
  memo = null;
  return meta;
}

/** Sync job: renews the session twice a day and warns the officers when it's lost. */
export async function renewDks(force = false): Promise<DksSession | null> {
  const cookie = await dksCookie();
  if (!cookie || !dbOn()) return null;
  const s = await import("./db/settings.ts");
  const meta = await s.getSetting<DksSession | null>(META, null);
  const last = meta?.checked ? Date.parse(meta.checked) : 0;
  if (!force && meta?.ok && Date.now() - last < RENEW_EVERY) return meta;
  const res = await checkDks(cookie);
  const at = new Date().toISOString();
  const next: DksSession = {
    ...(meta ?? { by: null, renewed: null, notified: null }), source: "db", checked: at,
    ok: res.ok, user: res.user ?? meta?.user ?? null, expires: res.ok ? res.expires : meta?.expires ?? null,
    renewed: res.ok ? at : meta?.renewed ?? null, error: res.ok ? undefined : res.error,
  };
  if (res.ok) await s.setSecret(SECRET, res.cookie, meta?.by ?? null);
  // DKS refused it, or it's about to run out without being renewed: tell the officers.
  const left = next.expires ? (Date.parse(next.expires) - Date.now()) / 86_400_000 : 0;
  const unreachable = !res.ok && /non raggiungibile|HTTP 5/.test(res.error ?? "");
  if ((!res.ok && !unreachable) || (res.ok && left < WARN_DAYS)) {
    if (!next.notified || Date.now() - Date.parse(next.notified) > NOTIFY_EVERY) {
      if (await notifyOfficers(next)) next.notified = at;
    }
  } else if (res.ok) next.notified = null;
  await s.setSetting(META, next, meta?.by ?? null);
  memo = null;
  return next;
}

async function notifyOfficers(m: DksSession): Promise<boolean> {
  const bot = process.env.DISCORD_BOT_TOKEN, ch = process.env.DISCORD_OFFICERS_CHANNEL_ID || process.env.DISCORD_FILES_CHANNEL_ID;
  if (!bot || !ch) return false;
  const site = process.env.SITE_URL ?? "https://527th.it";
  const why = m.ok ? `scade il ${new Date(m.expires!).toLocaleDateString("it-IT", { timeZone: "Europe/Rome" })}` : "DKS non accetta più la sessione";
  const content = `⚠️ **Collegamento DKS**: ${why}. Gli eventi creati da DKS non si aggiornano più.\nRifai il login su DKS con l'account del 527th e incolla il cookie nuovo in ${site}/it/zona/admin#integrazioni`;
  try {
    const r = await fetch(`https://discord.com/api/v10/channels/${ch}/messages`, { method: "POST", headers: { Authorization: `Bot ${bot}`, "Content-Type": "application/json" }, body: JSON.stringify({ content, allowed_mentions: { parse: [] } }), signal: AbortSignal.timeout(8_000) });
    return r.ok;
  } catch { return false; }
}
