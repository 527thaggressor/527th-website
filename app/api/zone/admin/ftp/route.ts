import { audit } from "@/lib/audit";
import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { ftpReady, listDir, makeDir, uploadChunk, safeName, sizeOf, removeFile, renameFile } from "@/lib/ftp";
import { canUpload, canEdit, canDelete } from "@/lib/hangar";
import { readRegistry, updateRegistry, logRow } from "@/lib/file-registry";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
// The site's file manager on the FTP (Hangar and Pannello admin > File FTP).
// Officers and warrants do everything; aggressors upload and change their own
// files; cadets only download (from the Hangar list, not here).
const join = (dir: string, name: string) => (dir ? `${dir.replace(/\/+$/, "")}/${name}` : name);
const no = (status = 401) => NextResponse.json({ error: "unauthorized" }, { status });

export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !canUpload(s.level)) return no();
  if (!ftpReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const dir = req.nextUrl.searchParams.get("path") ?? "";
  try {
    const [list, reg] = await Promise.all([listDir(dir), readRegistry()]);
    const pending = new Set(reg.requests.filter((r) => r.state === "pending").map((r) => r.path));
    const rows = list.map((e) => {
      const p = join(dir, e.name), o = reg.owners[p];
      return { ...e, owner: o?.name, mine: !!o && o.id === s.id, edit: !e.dir && canEdit(s.level, s.id, o?.id), del: !e.dir && canDelete(s.level), asked: pending.has(p) };
    });
    return NextResponse.json(rows, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !canUpload(s.level)) return no();
  if (!ftpReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const q = req.nextUrl.searchParams;
  const dir = q.get("dir") ?? "", name = q.get("name") ?? "", op = q.get("op");
  if (!safeName(name)) return NextResponse.json({ error: "bad name" }, { status: 400 });
  const path = join(dir, name), who = { id: s.id, name: s.name };
  try {
    if (op === "mkdir") {
      await makeDir(path);
      await updateRegistry((r) => logRow(r, who, "mkdir", path));
      await audit(s, { section: "file", action: "file-mkdir", target: path });
      return NextResponse.json({ ok: true });
    }
    if (op === "chunk") {
      const offset = Number(q.get("offset") ?? NaN);
      if (!Number.isInteger(offset) || offset < 0) return NextResponse.json({ error: "bad offset" }, { status: 400 });
      // replacing someone else's file: staff only
      const exists = offset === 0 && (await sizeOf(path)) >= 0;
      if (exists && !canEdit(s.level, s.id, (await readRegistry()).owners[path]?.id)) return no(403);
      const size = await uploadChunk(path, new Uint8Array(await req.arrayBuffer()), offset);
      let replaced = false;
      if (q.get("last") === "1") await updateRegistry((r) => {
        replaced = !!r.owners[path] || q.get("replace") === "1";
        if (!r.owners[path]) r.owners[path] = { ...who, at: new Date().toISOString() };
        logRow(r, who, replaced ? "replace" : "upload", path);
      });
      if (q.get("last") === "1") await audit(s, { section: "file", action: replaced ? "file-replace" : "file-upload", target: path });
      return NextResponse.json({ size });
    }
    if (op === "rename") {
      const to = q.get("to") ?? "";
      if (!safeName(to)) return NextResponse.json({ error: "bad name" }, { status: 400 });
      const reg = await readRegistry();
      if (!canEdit(s.level, s.id, reg.owners[path]?.id)) return no(403);
      const dest = join(dir, to);
      if ((await sizeOf(dest)) >= 0) return NextResponse.json({ error: "exists" }, { status: 409 });
      await renameFile(path, dest);
      await updateRegistry((r) => {
        if (r.owners[path]) { r.owners[dest] = r.owners[path]; delete r.owners[path]; }
        r.requests.forEach((x) => { if (x.state === "pending" && x.path === path) x.path = dest; });
        logRow(r, who, "rename", path, dest);
      });
      await audit(s, { section: "file", action: "file-rename", target: path, before: path, after: dest });
      return NextResponse.json({ ok: true });
    }
    if (op === "delete") {
      if (!canDelete(s.level)) return no(403);
      await removeFile(path);
      await updateRegistry((r) => {
        delete r.owners[path];
        r.requests.forEach((x) => { if (x.state === "pending" && x.path === path) Object.assign(x, { state: "approved", who, when: new Date().toISOString() }); });
        logRow(r, who, "delete", path);
      });
      await audit(s, { section: "file", action: "file-delete", target: path });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "bad op" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message).startsWith("offset") ? "offset" : "source" }, { status: 502 });
  }
}
