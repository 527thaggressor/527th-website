import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { readSession } from "@/lib/revoke";
import { dbReady, newId } from "@/lib/db";
import { STAFF } from "@/lib/hangar";
import type { SquadEvent } from "@/lib/data";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };
const MAX = 1_500_000;   // the whole event JSON, picture included (scaled down in the browser)

async function staff(req: NextRequest) {
  const s = await readSession(req);
  return s && STAFF.includes(s.level) ? s : null;
}

// Events made with the wizard (officers and warrants): ?id=… one, else all, drafts too.
export async function GET(req: NextRequest) {
  if (!(await staff(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const m = await import("@/lib/db/events");
  const id = req.nextUrl.searchParams.get("id");
  try {
    if (id) {
      const e = await m.getEvent(id);
      return e ? NextResponse.json(e, { headers: NO_STORE }) : NextResponse.json({ error: "not-found" }, { status: 404 });
    }
    // The list without pictures, which can be big.
    const all = (await m.listEvents()).map((e) => ({ id: e.id, published: e.published, title: e.event.title, date: e.event.date, type: e.event.type, by: e.by, at: e.at }));
    return NextResponse.json(all, { headers: NO_STORE });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 40) || "evento";

// Save a draft or publish: { id?, published, draft, event }.
export async function POST(req: NextRequest) {
  const s = await staff(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const text = await req.text();
  if (text.length > MAX) return NextResponse.json({ error: "too-big" }, { status: 413 });
  let b: { id?: unknown; published?: unknown; draft?: unknown; event?: Partial<SquadEvent> };
  try { b = JSON.parse(text); } catch { return NextResponse.json({ error: "bad" }, { status: 400 }); }
  const ev = b.event;
  if (!ev || typeof ev.title !== "string" || typeof ev.date !== "string" || isNaN(Date.parse(ev.date)) || !Array.isArray(ev.flights) || typeof b.draft !== "object" || !b.draft)
    return NextResponse.json({ error: "bad" }, { status: 400 });
  // The picture stays in the draft only (served by /api/events/<id>/image).
  if (typeof ev.image === "string" && ev.image.startsWith("data:")) delete ev.image;
  const m = await import("@/lib/db/events");
  let id = typeof b.id === "string" && /^[\w-]{1,64}$/.test(b.id) ? b.id : "";
  if (id && !(await m.getEvent(id))) id = "";
  id ||= `${slug(ev.title)}-${newId().slice(-5)}`;
  try {
    await m.saveEvent({ id, published: b.published === true, draft: b.draft as Record<string, unknown>, event: ev as SquadEvent }, s.name);
    revalidatePath("/", "layout");   // calendar, home and event pages
    return NextResponse.json({ id }, { headers: NO_STORE });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

export async function DELETE(req: NextRequest) {
  if (!(await staff(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const id = req.nextUrl.searchParams.get("id") ?? "";
  try {
    await (await import("@/lib/db/events")).deleteEvent(id);
    revalidatePath("/", "layout");   // calendar, home and event pages
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
