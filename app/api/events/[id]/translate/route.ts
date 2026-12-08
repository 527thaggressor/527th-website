import { NextResponse, type NextRequest } from "next/server";
import { findEvent } from "@/lib/data";
import { eventTexts, googleTranslate, textsHash, translateReady, type Translated } from "@/lib/translate";

export const dynamic = "force-dynamic";

// POST: the event's own texts in English (machine translation, cached in the database).
// The texts are read here from the event, never taken from the request.
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const e = await findEvent((await params).id);
  if (!e) return NextResponse.json({ error: "not found" }, { status: 404 });
  const texts = eventTexts(e);
  if (!Object.keys(texts).length) return NextResponse.json({ texts: {}, from: "" });
  const hash = textsHash(texts), key = `tr:en:${e.id}`;
  const useDb = !!process.env.DATABASE_URL;
  if (useDb) {
    try {
      const { readSnapshot } = await import("@/lib/db/snapshots");
      const c = await readSnapshot(key);
      const old = c ? (JSON.parse(c.data) as Translated) : null;
      if (old?.hash === hash) return NextResponse.json({ texts: old.texts, from: old.from });
    } catch { /* database down: translate anyway */ }
  }
  if (!translateReady()) return NextResponse.json({ error: "not configured" }, { status: 501 });
  try {
    const out = await googleTranslate(texts);
    if (useDb) { try { await (await import("@/lib/db/snapshots")).saveSnapshot(key, JSON.stringify(out)); } catch { /* kept next time */ } }
    return NextResponse.json({ texts: out.texts, from: out.from });
  } catch {
    return NextResponse.json({ error: "translate failed" }, { status: 502 });
  }
}
