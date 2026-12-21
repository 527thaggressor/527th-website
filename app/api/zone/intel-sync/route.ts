import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";

export const dynamic = "force-dynamic";

// «Cambiamenti del Day N» (Tommy 21/12/2026): a campaign Day made before the previous one was flown («Ripeti» or
// created early) lacks what came out of that mission. Its editor sees those changes and picks what to bring in:
// in Crea evento (applied to the draft) or on the event page (applied here, POST).

type Sess = import("@/lib/session").Session;
async function load(s: Sess, name: string, day: number, curId?: string) {
  const [{ listEvents, getEvent }, { isOver, mayEdit }, { visibleIntel }] = await Promise.all([import("@/lib/db/events"), import("@/lib/ops"), import("@/lib/intel-view")]);
  const all = (await listEvents()).filter((e) => e.event.op?.campaign?.name === name);
  const days = all.filter((e) => e.published).sort((a, b) => a.event.op!.campaign!.day - b.event.op!.campaign!.day);
  const prev = days.find((e) => e.event.op!.campaign!.day === day - 1);
  const cur = curId ? all.find((e) => e.id === curId) : days.find((e) => e.event.op!.campaign!.day === day);
  const staff = ["officer", "warrant"].includes(s.level);
  if (!staff && !(cur && mayEdit(cur.event.op, s)) && !(prev && mayEdit(prev.event.op, s))) return { error: "access" as const };
  if (!prev?.event.op?.map?.on || !isOver(prev.event.date, prev.event.op.hours)) return { none: true as const };
  if (cur && isOver(cur.event.date, cur.event.op?.hours)) return { none: true as const };
  const p = await getEvent(prev.id, { maps: "op" });
  const c = cur ? await getEvent(cur.id, { maps: true }) : null;
  const { intel, pvp } = await visibleIntel(days, s);
  return { prev: { id: prev.id, day: day - 1, date: prev.event.date, map: p?.event.op?.map }, cur: c, reports: intel, pvp };
}

// GET ?campaign=<name>&day=<n>[&event=<id of the Day being edited>]
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const q = req.nextUrl.searchParams;
  const day = Math.round(Number(q.get("day")));
  if (!(day > 1)) return NextResponse.json({ none: true });
  const r = await load(s, (q.get("campaign") ?? "").slice(0, 200), day, q.get("event")?.slice(0, 200) || undefined);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: 403 });
  if ("none" in r) return NextResponse.json({ none: true }, { headers: { "Cache-Control": "private, no-store" } });
  return NextResponse.json({ prev: r.prev, reports: r.reports, pvp: r.pvp, cur: r.cur ? { id: r.cur.id, map: r.cur.event.op?.map } : null }, { headers: { "Cache-Control": "private, no-store" } });
}

// POST { event, take: [keys to bring in], shown: [keys shown in the window] }: from the event page.
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { event?: unknown; take?: unknown; shown?: unknown };
  const keys = (v: unknown) => new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 2000) : []);
  const [{ getEvent, saveEvent }, { mayEdit }, sync, { revalidateEvent }] = await Promise.all([import("@/lib/db/events"), import("@/lib/ops"), import("@/lib/intel-sync"), import("@/lib/revalidate-event")]);
  const e = await getEvent(String(b.event ?? "").slice(0, 200), { maps: true });
  const camp = e?.event.op?.campaign;
  if (!e || !camp || !e.event.op?.map?.on) return NextResponse.json({ error: "not-found" }, { status: 404 });
  if (!mayEdit(e.event.op, s)) return NextResponse.json({ error: "access" }, { status: 403 });
  const r = await load(s, camp.name, camp.day, e.id);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: 403 });
  if ("none" in r) return NextResponse.json({ ok: true, n: 0 });
  const wanted = keys(b.shown), take = keys(b.take);
  const shown = sync.pendingChanges(e.event.op.map, r.prev, r.reports).filter((c) => wanted.has(c.key));
  if (!shown.length) return NextResponse.json({ ok: true, n: 0 });
  e.event.op.map = sync.applyChanges(e.event.op.map, shown, take, r.pvp);
  const dm = e.draft.map as import("@/lib/intel-map").OpMap | undefined;
  if (dm && Array.isArray(dm.els)) e.draft.map = sync.applyChanges(dm, shown, take, r.pvp);
  await saveEvent({ id: e.id, published: e.published, draft: e.draft, event: e.event }, s.id);
  revalidateEvent(e.id);
  return NextResponse.json({ ok: true, n: shown.length });
}
