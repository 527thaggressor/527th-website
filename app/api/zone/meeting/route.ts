import { NextResponse, type NextRequest } from "next/server";
import { createHmac } from "node:crypto";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\x00-\x08\x0b-\x1f]/g, "").trim().slice(0, n) : "");
const MEMBERS = ["officer", "warrant", "aggressor"];
const STAFF = ["officer", "warrant"];
const LIVE_MAX = 6 * 3600_000;   // the live panel closes by itself after 6 hours
/** Invite link: the meeting's place is shown to Aggressors and to whoever has the full link. */
const inviteSig = (id: string) => createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`invite:${id}`).digest("base64url").slice(0, 22);

type Live = { startedAt: string; current?: string; pointAt?: string; closedAt?: string; closedBy?: string };
type Poll = { q: string; options: string[]; secret: boolean; show: "close" | "now"; open: boolean; decision?: string };
type Idea = { text: string; byName: string; to?: "agenda" | "next" };
type Action = { what: string; who: string; due?: string; done: boolean };

async function ctx(req: NextRequest, id: string) {
  const s = await readSession(req);
  const ev = await (await import("@/lib/db/events")).getEvent(id).catch(() => null);
  if (!ev?.published || ev.event.op?.kind !== "meeting") return null;
  const invited = req.nextUrl.searchParams.get("invito") === inviteSig(id);
  const member = !!s && MEMBERS.includes(s.level);
  const editor = !!s && (ev.event.op.editor === s.id || STAFF.includes(s.level));
  return { s, ev, op: ev.event.op, meeting: ev.event.op.meeting!, see: member || invited || editor, editor };
}

/** Who is in the voice channel now (bot REST, one call per member; cached a minute). */
let voiceCache: { at: number; ids: string[] } | null = null;
async function inVoice(channel: string): Promise<string[] | null> {
  const token = process.env.DISCORD_BOT_TOKEN, guild = process.env.DISCORD_GUILD_ID;
  if (!token || !guild) return null;
  if (voiceCache && Date.now() - voiceCache.at < 60_000) return voiceCache.ids;
  const levels = await (await import("@/lib/members")).currentLevels();
  const ids: string[] = [];
  for (const id of Object.keys(levels ?? {}).slice(0, 80)) {
    const r = await fetch(`https://discord.com/api/v10/guilds/${guild}/voice-states/${id}`, { headers: { Authorization: `Bot ${token}` }, signal: AbortSignal.timeout(4000) }).catch(() => null);
    if (r?.ok && ((await r.json()) as { channel_id?: string }).channel_id === channel) ids.push(id);
  }
  voiceCache = { at: Date.now(), ids };
  return ids;
}

export async function GET(req: NextRequest) {
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const c = await ctx(req, req.nextUrl.searchParams.get("event") ?? "");
  if (!c) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const it = await import("@/lib/db/items");
  const all = await it.items(c.ev.id, ["proposal", "live", "poll", "vote", "idea", "ideavote", "hand", "decision", "action", "notes", "attend", "post"]);
  const of = (k: string) => all.filter((i) => i.kind === k);
  const me = c.s?.id;
  const liveI = of("live")[0];
  let live = liveI?.data as Live | undefined;
  if (live && !live.closedAt && Date.now() - Date.parse(live.startedAt) > LIVE_MAX) live = { ...live, closedAt: new Date(Date.parse(live.startedAt) + LIVE_MAX).toISOString(), closedBy: "timeout" };
  // Who's there: the Discord voice channel when the bot can see it, else who opened the panel.
  if (live && !live.closedAt && me && c.see) await it.putOwn(c.ev.id, "attend", me, { name: c.s!.name, at: new Date().toISOString() });
  let present: string[] = of("attend").map((a) => (a.data as { name: string }).name);
  if (live && !live.closedAt && c.meeting.place.kind === "discord" && c.meeting.place.channel) {
    const ids = await inVoice(c.meeting.place.channel).catch(() => null);
    if (ids) {
      const byId = new Map(of("attend").map((a) => [a.owner, (a.data as { name: string }).name]));
      present = [...new Set([...ids.map((id) => byId.get(id) ?? id), ...present])];
    }
  }
  const votes = of("vote");
  const polls = of("poll").map((p) => {
    const d = p.data as Poll, mine = votes.find((v) => v.ref === p.id && v.owner === me);
    const show = !d.open || d.show === "now" || c.editor;
    const vs = votes.filter((v) => v.ref === p.id);
    return { id: p.id, ...d, mine: (mine?.data as { o?: number })?.o, total: vs.length,
      tally: show ? d.options.map((_, i) => vs.filter((v) => (v.data as { o: number }).o === i).length) : null,
      voters: show && !d.secret ? d.options.map((_, i) => vs.filter((v) => (v.data as { o: number }).o === i).map((v) => (v.data as { name: string }).name)) : null };
  });
  const iv = of("ideavote");
  const ideas = of("idea").map((i) => { const vs = iv.filter((v) => v.ref === i.id); const n = (k: number) => vs.filter((v) => (v.data as { v: number }).v === k).length;
    return { id: i.id, ...(i.data as Idea), up: n(1), mid: n(0), down: n(-1), mine: (vs.find((v) => v.owner === me)?.data as { v?: number })?.v }; });
  return NextResponse.json({
    see: c.see, editor: c.editor, place: c.see ? c.meeting.place : null, invite: c.editor ? `/${"it"}/operazioni/${c.ev.id}?invito=${inviteSig(c.ev.id)}` : undefined,
    live: live ?? null, liveId: liveI?.id,
    proposals: of("proposal").map((p) => ({ id: p.id, owner: p.owner, ...(p.data as { text: string; byName: string; state: string }) })).filter((p) => p.state === "ok" || c.editor || p.owner === me),
    polls, ideas,
    hands: of("hand").map((h) => ({ id: h.id, name: (h.data as { name: string }).name, mine: h.owner === me, at: h.at })),
    decisions: of("decision").map((d) => ({ id: d.id, ...(d.data as { text: string }) })),
    actions: of("action").map((a) => ({ id: a.id, ...(a.data as Action) })),
    notes: (of("notes")[0]?.data as { text?: string })?.text ?? "",
    present, docs: of("post").flatMap((p) => (p.data as { files?: unknown[] }).files ?? []),
  }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as Record<string, any>;
  const c = await ctx(req, clip(b.event, 64));
  if (!c || !c.s) return NextResponse.json({ error: "not-found" }, { status: 404 });
  if (!c.see) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const s = c.s, it = await import("@/lib/db/items");
  const id = c.ev.id, ok = () => NextResponse.json({ ok: true }, { headers: NO_STORE });
  const liveI = (await it.items<Live>(id, ["live"]))[0];
  const live = liveI && !liveI.data.closedAt && Date.now() - Date.parse(liveI.data.startedAt) < LIVE_MAX;
  const ed = () => { if (!c.editor) throw new Error("forbidden"); };
  try {
    switch (b.act) {
      case "propose": {   // members propose points up to one hour before
        if (Date.now() > Date.parse(c.ev.event.date) - 3600_000) return NextResponse.json({ error: "late" }, { status: 409 });
        const text = clip(b.text, 300); if (!text) break;
        await it.addItem(id, "proposal", s.id, { text, byName: s.name, state: "proposed" }); return ok();
      }
      case "proposal": { ed(); const p = await it.getItem<{ text: string }>(clip(b.id, 40)); if (p?.event === id) await it.updateItem(p.id, { ...p.data, state: b.state === "ok" ? "ok" : "rejected" }); return ok(); }
      case "start": { ed(); if (!live) { await it.deleteItems(id, ["live"]); await it.addItem(id, "live", s.id, { startedAt: new Date().toISOString(), current: clip(b.current, 40) || undefined, pointAt: new Date().toISOString() }); } return ok(); }
      case "point": { ed(); if (liveI && live) await it.updateItem(liveI.id, { ...liveI.data, current: clip(b.current, 40), pointAt: new Date().toISOString() }); return ok(); }
      case "close": {   // editor, officers, warrants only
        if (!c.editor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
        if (liveI) await it.updateItem(liveI.id, { ...liveI.data, closedAt: new Date().toISOString(), closedBy: s.name });
        for (const p of await it.items<Poll>(id, ["poll"])) if (p.data.open) await it.updateItem(p.id, { ...p.data, open: false });
        await it.deleteItems(id, ["hand"]);
        return ok();
      }
      case "poll": { ed(); const q = clip(b.q, 300); const options = (Array.isArray(b.options) ? b.options : []).map((o: unknown) => clip(o, 120)).filter(Boolean).slice(0, 8);
        if (!q || options.length < 2) break; await it.addItem(id, "poll", s.id, { q, options, secret: b.secret === true, show: b.show === "now" ? "now" : "close", open: true } satisfies Poll); return ok(); }
      case "poll-close": { ed(); const p = await it.getItem<Poll>(clip(b.id, 40)); if (p?.event === id) await it.updateItem(p.id, { ...p.data, open: false }); return ok(); }
      case "poll-decide": { ed(); const p = await it.getItem<Poll>(clip(b.id, 40)); if (p?.event === id) { const text = clip(b.text, 400); await it.updateItem(p.id, { ...p.data, open: false, decision: text }); await it.addItem(id, "decision", s.id, { text }); } return ok(); }
      case "vote": { const p = await it.getItem<Poll>(clip(b.id, 40)); const o = Number(b.o);
        if (!p || p.event !== id || !p.data.open || !(o >= 0 && o < p.data.options.length)) break; await it.putOwn(id, "vote", s.id, { o, name: s.name }, p.id); return ok(); }
      case "idea": { const text = clip(b.text, 400); if (!text) break; await it.addItem(id, "idea", s.id, { text, byName: s.name } satisfies Idea); return ok(); }
      case "ideavote": { const v = Math.sign(Number(b.v)); const i = await it.getItem(clip(b.id, 40)); if (i?.event !== id) break; await it.putOwn(id, "ideavote", s.id, { v }, i.id); return ok(); }
      case "idea-move": { ed(); const i = await it.getItem<Idea>(clip(b.id, 40)); if (i?.event !== id) break;
        await it.updateItem(i.id, { ...i.data, to: b.to === "agenda" ? "agenda" : "next" });
        if (b.to === "agenda") await it.addItem(id, "proposal", i.owner, { text: i.data.text, byName: i.data.byName, state: "ok" });
        return ok(); }
      case "hand": { const mine = (await it.items(id, ["hand"])).find((h) => h.owner === s.id); if (mine) await it.deleteItem(mine.id); else if (live) await it.addItem(id, "hand", s.id, { name: s.name }); return ok(); }
      case "hand-next": { ed(); const h = (await it.items(id, ["hand"]))[0]; if (h) await it.deleteItem(h.id); return ok(); }
      case "decision": { ed(); const text = clip(b.text, 400); if (text) await it.addItem(id, "decision", s.id, { text }); return ok(); }
      case "action": { ed(); const what = clip(b.what, 300); if (what) await it.addItem(id, "action", s.id, { what, who: clip(b.who, 60), due: clip(b.due, 10) || undefined, done: false } satisfies Action); return ok(); }
      case "action-done": { ed(); const a = await it.getItem<Action>(clip(b.id, 40)); if (a?.event === id) await it.updateItem(a.id, { ...a.data, done: !a.data.done }); return ok(); }
      case "notes": { ed(); await it.deleteItems(id, ["notes"]); await it.addItem(id, "notes", s.id, { text: clip(b.text, 20000) }); return ok(); }
      case "doc": {   // anyone may add documents (before and after)
        const f = b.file ?? {}; if (typeof f.path !== "string" || !(f.path.startsWith("Riunioni/") || /^drive:[\w-]+$/.test(f.path)) || /\.\./.test(f.path)) break;
        await it.addItem(id, "post", s.id, { files: [{ id: Math.random().toString(36).slice(2, 9), name: clip(f.name, 200), path: clip(f.path, 400), size: Number(f.size) || undefined, vis: "all", src: f.path.startsWith("drive:") ? "drive" : "ftp", folder: "post", by: s.name }] }); return ok();
      }
    }
  } catch { return NextResponse.json({ error: "forbidden" }, { status: 403 }); }
  return NextResponse.json({ error: "bad" }, { status: 400 });
}
