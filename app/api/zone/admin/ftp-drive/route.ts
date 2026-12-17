import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { canUpload } from "@/lib/hangar";
import { audit, actorOf } from "@/lib/audit";
import { moveToDrive } from "@/lib/ftp-drive";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// One-off (17/12/2026): after the FTP files were copied to Google Drive, the events and their
// items point to the Drive copies. Body: { map: { "<ftp path>": "<drive id>" }, dry?: true }.
// Officers and warrants only; with dry it only counts what would change.
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !canUpload(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { map?: Record<string, string>; dry?: boolean } | null;
  const map = Object.fromEntries(Object.entries(b?.map ?? {}).filter(([k, v]) => typeof k === "string" && typeof v === "string" && /^[\w-]+$/.test(v)).map(([k, v]) => [k.replace(/^\/+/, ""), v]));
  if (!Object.keys(map).length) return NextResponse.json({ error: "map" }, { status: 400 });
  const { db, parse, json } = await import("@/lib/db");
  const k = await db();
  const out = { events: 0, items: 0, files: 0 };
  for (const [table, key] of [["events", "events"], ["event_items", "items"]] as const) {
    const rows = await k.selectFrom(table).select(["id", "data"]).execute();
    for (const r of rows) {
      const { value, n } = moveToDrive(parse<unknown>(r.data, null), map);
      if (!n) continue;
      out[key]++; out.files += n;
      if (!b?.dry) await k.updateTable(table).set({ data: json(value) }).where("id", "=", r.id).execute();
    }
  }
  if (!b?.dry) await audit(actorOf(s), { section: "file", action: "file-ftp-drive", target: `${out.files} file`, details: JSON.stringify(out) });
  return NextResponse.json({ ...out, dry: !!b?.dry }, { headers: { "Cache-Control": "no-store" } });
}
