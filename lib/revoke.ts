// "Sign everybody out" for officers (Tommy, 1/12/2026): sessions signed in
// before a cutoff time stop working. The cutoff lives in a Vercel Edge Config
// (no database needed): read with EDGE_CONFIG, written through the Vercel API
// with VERCEL_API_TOKEN. Without them the button says it is not set up.
import type { NextRequest } from "next/server";
import { verify, COOKIE, type Session } from "./session.ts";
import { applyPermissions } from "./permissions.ts";
import { discordLevel } from "./members.ts";

const ITEM = "sessionsValidAfter";

/** Parses EDGE_CONFIG ("https://edge-config.vercel.com/<id>?token=<token>"). */
function edge(): { id: string; token: string } | null {
  const c = process.env.EDGE_CONFIG;
  if (!c) return null;
  try { const u = new URL(c); const id = u.pathname.replace(/\//g, ""); const token = u.searchParams.get("token"); return id && token ? { id, token } : null; } catch { return null; }
}

// Kept in the server's memory for a minute: every signed-in request used to read the Edge Config
// (Vercel Global Config Reads, 50,000 a month on the free plan, 18/12/2026). The server that runs
// "Disconnetti tutti" forgets it at once (forgetCutoff); the others follow within a minute.
let memo: { at: number; value: number } | null = null;
const MEMO_MS = 60_000;

function forgetCutoff() { memo = null; }

export async function cutoff(): Promise<number> {
  const e = edge();
  if (!e) return 0;
  if (memo && Date.now() - memo.at < MEMO_MS) return memo.value;
  try {
    const r = await fetch(`https://edge-config.vercel.com/${e.id}/item/${ITEM}?token=${e.token}`, { cache: "no-store", signal: AbortSignal.timeout(3000) });
    if (!r.ok) return memo?.value ?? 0;
    const value = Number(await r.json()) || 0;
    memo = { at: Date.now(), value };
    return value;
  } catch { return memo?.value ?? 0; }
}

/** The signed-in session, unless it was issued before the last "sign everybody out".
 *  The level is the one set in the admin panel when there is one, else the Discord one
 *  of the last sync; blocked members and members with no role any more get none. */
export async function readSession(req: NextRequest): Promise<Session | null> {
  const s = verify(req.cookies.get(COOKIE)?.value, process.env.AUTH_SECRET ?? "");
  if (!s) return null;
  const after = await cutoff();
  if (after && (s.iat ?? 0) < after) return null;
  // The level of the sign-in is checked again on the Discord copy (10 minutes old at most):
  // a role taken away signs the member out, a new role counts at once.
  let now = await discordLevel(s.id);
  // Guests of an allied group (Tommy 8/12): a group added in Gruppi alleati, or someone who
  // came in through their own server (our bot there), stays a guest while that holds.
  if (now === "" && s.level === "guest") now = (await stillGuest(s)) ? "guest" : "";
  const out = await applyPermissions(now === undefined ? { ...s, showcase: undefined } : { ...s, level: now, showcase: undefined });
  if (!out?.level) return null;
  // Showcase: reads as an officer, writes with the real level (the client fakes the refusals).
  if (out.showcase !== undefined && req.method !== "GET" && req.method !== "HEAD") return out.showcase ? { ...out, level: out.showcase } : null;
  return out;
}

async function stillGuest(s: Session): Promise<boolean> {
  try {
    const { whoIs, viaTheirServer } = await import("./allies-store.ts");
    const w = await whoIs({ id: s.id });
    if (w.groups.length) return true;
    if (!s.via) return false;
    return (await viaTheirServer(s.id, w.list.filter((a) => a.role === s.via)))?.role === s.via;
  } catch { return true; }   // Discord or the database down: keep what the cookie says
}

export const canRevoke = () => !!(edge() && process.env.VERCEL_API_TOKEN);

/** Sets the cutoff to now: every session issued before this moment is signed out. */
export async function revokeAll(): Promise<boolean> {
  const e = edge(), token = process.env.VERCEL_API_TOKEN;
  if (!e || !token) return false;
  const team = process.env.VERCEL_TEAM_ID ? `?teamId=${process.env.VERCEL_TEAM_ID}` : "";
  const r = await fetch(`https://api.vercel.com/v1/edge-config/${e.id}/items${team}`, {
    method: "PATCH", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ items: [{ operation: "upsert", key: ITEM, value: Date.now() }] }),
  });
  if (r.ok) forgetCutoff();
  return r.ok;
}
