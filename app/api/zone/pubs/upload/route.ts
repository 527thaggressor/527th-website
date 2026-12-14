import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { driveWriteReady } from "@/lib/drive-write";
import { canPublish, isWord } from "@/lib/pubs";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
const PIECE = 4_000_000;         // the host takes up to 4.5 MB per request: the browser sends 3.5 MB pieces
const MAX_PIECES = 30;           // ~100 MB: a manual or a chart pack, not a mod (mods go on the FTP)
const clean = (v: string | null, n = 200) => (v ?? "").replace(/[\x00-\x1f]/g, " ").trim().slice(0, n);
const fileName = (s: string) => s.replace(/[\\/:*?"<>|\x00-\x1f]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 150);

// Upload to Hangar › Pubblicazioni › <section> (Tommy 8/12/2026): any file, Excel too, as if it
// were dropped in the Drive folder. Word files also become manuals split into pages. The file
// arrives in pieces (?u=<upload id>&n=<piece>), kept in the database until the last one
// (&last=1, with the details), then goes to Drive through the 527 account's Apps Script.
// &replace=<drive id>: a new revision of that file (the old one goes to the Drive bin).
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return bad("unauthorized", 401);
  const { pilots } = await import("@/lib/data");
  const me = (await pilots().catch(() => [])).find((p) => p.discordId === s.id);
  if (!canPublish(s.level, me?.qualifications ?? [])) return bad("forbidden", 403);
  if (!dbReady()) return bad("not-configured", 503);
  if (!driveWriteReady()) return bad("drive-off", 503);
  const q = req.nextUrl.searchParams;
  const upload = clean(q.get("u"), 40), n = Number(q.get("n"));
  if (!/^[\w-]{8,40}$/.test(upload) || !Number.isInteger(n) || n < 0 || n >= MAX_PIECES) return bad("piece");
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length > PIECE) return bad("big", 413);
  const store = await import("@/lib/db/pubs");
  await store.addPart(upload, n, s.id, bytes);
  if (q.get("last") !== "1") return NextResponse.json({ ok: true });

  const name = fileName(clean(q.get("name"), 150));
  const dir = clean(q.get("dir"), 300).split("/").map(fileName).filter(Boolean);
  if (!name || !dir.length) return bad("where");
  const all = await store.takeParts(upload, s.id);
  if (!all) return bad("pieces");
  const { driveSave, driveTrash } = await import("@/lib/drive-write");
  let id: string;
  try { id = await driveSave(["Pubblicazioni", ...dir], name, clean(q.get("mime"), 100) || "application/octet-stream", all); }
  catch { return bad("drive", 502); }
  const replace = clean(q.get("replace"), 100);
  const rows = replace ? await store.allPubs() : [];
  const prev = rows.find((r) => r.driveId === replace);
  // A new revision with another name: the old file goes to the bin (same name: the script already did it).
  if (replace && replace !== id && /^[\w-]+$/.test(replace)) await driveTrash(replace).catch(() => false);
  if (prev && prev.kind !== "book") await store.moveFlags(prev.key, id);
  let key: string | null = null;
  if (isWord(name)) {
    const { importBook } = await import("@/lib/pubs-import");
    try {
      key = await importBook({ bytes: all, driveId: id, name, dir: dir.join("/"), by: s.name, key: prev?.kind === "book" ? prev.key : undefined,
        title: clean(q.get("title")), rev: clean(q.get("rev"), 20), date: clean(q.get("date"), 30), note: clean(q.get("note"), 500) });
    } catch {
      if (q.has("classified")) await store.setClassified(id, "file", q.get("classified") === "1", s.name);
      return NextResponse.json({ ok: true, id, book: false, error: "convert" });
    }
  }
  // CLASSIFIED (Tommy 14/12/2026): the tick of the form (ticked by itself when the site finds the word).
  if (q.has("classified")) await store.setClassified(id, isWord(name) && key ? "book" : "file", q.get("classified") === "1", s.name);
  return NextResponse.json({ ok: true, id, key });
}
