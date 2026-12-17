import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";

export const dynamic = "force-dynamic";
const TYPES: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" };

// One file of an event (briefings, kneeboards, .miz, Tacview, debrief files). Coalition
// files only for that coalition until the mission ends, then for everyone signed in.
// ?inline=1 shows PNG/JPG/PDF in the site's viewer; the rest is a download.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const id = (await params).id;
  const stored = await (await import("@/lib/db/events")).getEvent(id).catch(() => null);
  const op = stored?.published ? stored.event.op : undefined;
  const fid = req.nextUrl.searchParams.get("f") ?? "";
  const extra = op ? (await (await import("@/lib/db/items")).items<{ files?: import("@/lib/ops").EvFile[]; tacview?: import("@/lib/ops").EvFile }>(id, ["post", "debrief", "intel"])).flatMap((i) => [...(i.data.files ?? []), ...(i.data.tacview ? [i.data.tacview] : [])]) : [];
  const f = op && [...op.files, ...extra].find((x) => x.id === fid);
  if (!op || !stored || !f) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const { canOpen, isOver, sideOpen } = await import("@/lib/ops");
  let coal: "blue" | "red" | null = null;
  if (f.vis !== "all") {
    const row = (await (await import("@/lib/db/signups")).readSignups(id)).rows.find((r) => r.id === s.id);
    coal = (row?.coal as "blue" | "red" | null) ?? null;
  }
  // PvP: both sides only for the editor and who is on its "Vede tutto" list; officers and warrants
  // are like everyone else (Tommy 7/12). Elsewhere officers and warrants not signed up see all.
  const all = f.vis === "all" ? true : (await (await import("@/lib/see-all")).viewer(op, s)).files(coal);
  // PvP (Tommy 15/12): the other coalition opens by the event's rule (end of mission, end of campaign, a date, never).
  let open = isOver(stored.event.date, op.hours);
  if (op.coals.length > 1 && f.vis !== "all") {
    const sib = op.campaign ? (await (await import("@/lib/db/events")).listEvents()).filter((e) => e.published).map((e) => ({ date: e.event.date, op: e.event.op })) : [];
    open = sideOpen(op, stored.event.date, sib);
  }
  if (!canOpen(f, coal, open, all)) return NextResponse.json({ error: "classified" }, { status: 403 });
  // Uploaded to Google Drive (Tommy, 17/12/2026): the browser goes to Google, the file never passes through Vercel.
  const links = await import("@/lib/drive-links");
  const did = links.drivePathId(f.path);
  if (did) return NextResponse.redirect(req.nextUrl.searchParams.get("inline") === "1" ? links.driveViewUrl(did, f.name) : links.driveDownloadUrl(did), { status: 302, headers: { "Cache-Control": "private, no-store" } });
  const { ftpReady, fileStream, safePath } = await import("@/lib/ftp");
  if (!ftpReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const p = safePath(f.path);
  if (!p) return NextResponse.json({ error: "bad path" }, { status: 400 });
  const ext = (f.name.split(".").pop() ?? "").toLowerCase();
  const inline = req.nextUrl.searchParams.get("inline") === "1" && TYPES[ext];
  try {
    return new Response(await fileStream(p), { headers: {
      "Content-Type": inline ? TYPES[ext] : "application/octet-stream",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    } });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
