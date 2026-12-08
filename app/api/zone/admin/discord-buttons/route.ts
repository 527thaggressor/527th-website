import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { ADMIN } from "@/lib/hangar";
import { audit, actorOf } from "@/lib/audit";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };
const SITE = process.env.SITE_URL ?? "https://527th.it";
const WANT = `${SITE}/api/discord/interactions`;

async function app(method: "GET" | "PATCH", body?: unknown) {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;
  const r = await fetch("https://discord.com/api/v10/applications/@me", {
    method, headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, cache: "no-store", signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  return r;
}

// Pannello admin > Integrazioni: the buttons under the Discord announcements
// work once the app's "Interactions Endpoint URL" points to the site. One click
// sets it (Discord checks the address on the spot). Officers only.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const r = await app("GET");
  if (!r?.ok) return NextResponse.json({ ok: false, url: null, want: WANT, error: r ? `HTTP ${r.status}` : "no-bot" }, { headers: NO_STORE });
  const j = (await r.json()) as { interactions_endpoint_url?: string | null };
  return NextResponse.json({ ok: j.interactions_endpoint_url === WANT, url: j.interactions_endpoint_url ?? null, want: WANT, channel: !!process.env.DISCORD_EVENTS_CHANNEL_ID }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const r = await app("PATCH", { interactions_endpoint_url: WANT });
  if (!r?.ok) {
    const j = r ? await r.json().catch(() => null) : null;
    return NextResponse.json({ ok: false, want: WANT, error: j?.errors ? JSON.stringify(j.errors).slice(0, 300) : r ? `HTTP ${r.status}` : "no-bot" }, { status: 502, headers: NO_STORE });
  }
  await audit(actorOf(s), { section: "integrazioni", action: "discord-buttons", after: WANT });
  return NextResponse.json({ ok: true, url: WANT, want: WANT }, { headers: NO_STORE });
}
