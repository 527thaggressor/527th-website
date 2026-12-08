import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { readSession } from "@/lib/revoke";
import { ftpReady, safePath, sizeOf, removeFile } from "@/lib/ftp";
import { canUpload, STAFF } from "@/lib/hangar";
import { readRegistry, updateRegistry, logRow, type DelRequest } from "@/lib/file-registry";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
// Delete requests: an aggressor asks, the bot writes in the officers/warrants channel
// (env DISCORD_FILES_CHANNEL_ID) with a link that opens the request on the site,
// and an officer or warrant approves (the file is deleted) or denies.
const API = "https://discord.com/api/v10";

async function toChannel(body: object) {
  const bot = process.env.DISCORD_BOT_TOKEN, ch = process.env.DISCORD_FILES_CHANNEL_ID;
  if (!bot || !ch) return false;
  const r = await fetch(`${API}/channels/${ch}/messages`, { method: "POST", headers: { Authorization: `Bot ${bot}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return !!r?.ok;
}
const where = (p: string) => p.split("/").slice(0, -1).join(" / ") || "/";
const fname = (p: string) => p.split("/").pop() ?? p;

export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !STAFF.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!ftpReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  try {
    const reg = await readRegistry();
    const id = req.nextUrl.searchParams.get("id");
    if (id) {
      const r = reg.requests.find((x) => x.id === id);
      return r ? NextResponse.json(r) : NextResponse.json({ error: "not found" }, { status: 404 });
    }
    return NextResponse.json({ requests: reg.requests.slice().reverse(), log: reg.log.slice(-300).reverse() }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !canUpload(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!ftpReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { op?: string; path?: string; id?: string; approve?: boolean; lang?: string };
  const who = { id: s.id, name: s.name }, now = new Date().toISOString();
  const site = process.env.SITE_URL ?? req.nextUrl.origin;
  try {
    if (b.op === "request") {
      const path = (b.path ?? "").replace(/^\/+/, "");
      if (!path || !safePath(path) || (await sizeOf(path)) < 0) return NextResponse.json({ error: "not found" }, { status: 404 });
      const r = await updateRegistry((reg) => {
        const old = reg.requests.find((x) => x.state === "pending" && x.path === path);
        if (old) return old;
        const n: DelRequest = { id: randomUUID().slice(0, 8), path, by: who, at: now, state: "pending" };
        reg.requests.push(n);
        logRow(reg, who, "request", path);
        return n;
      });
      const lang = b.lang === "en" ? "en" : "it";
      const sent = await toChannel({
        content: `🗑️ **${s.name}** chiede di cancellare **${fname(path)}** (cartella: ${where(path)}).`,
        components: [{ type: 1, components: [{ type: 2, style: 5, label: "Apri la richiesta sul sito", url: `${site}/${lang}/zona/hangar?richiesta=${r.id}` }] }],
      });
      return NextResponse.json({ ok: true, id: r.id, sent });
    }
    if (b.op === "decide") {
      if (!STAFF.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
      const reg = await readRegistry();
      const r = reg.requests.find((x) => x.id === b.id);
      if (!r) return NextResponse.json({ error: "not found" }, { status: 404 });
      if (r.state !== "pending") return NextResponse.json({ error: "done", request: r }, { status: 409 });
      // Nobody authorizes themselves (Tommy, 8/12/2026).
      if (r.by.id === s.id) return NextResponse.json({ error: "self", request: r }, { status: 409 });
      if (b.approve && (await sizeOf(r.path)) >= 0) await removeFile(r.path);
      const done = await updateRegistry((x) => {
        const q = x.requests.find((y) => y.id === b.id)!;
        Object.assign(q, { state: b.approve ? "approved" : "denied", who, when: now });
        if (b.approve) delete x.owners[q.path];
        logRow(x, who, b.approve ? "approve" : "deny", q.path);
        return q;
      });
      await (await import("@/lib/audit")).audit(s, { section: "gestione", action: b.approve ? "file-delete-approved" : "file-delete-denied", target: done.path, details: `chiesta da ${done.by.name}` });
      await toChannel({ content: `${b.approve ? "✅" : "❌"} **${s.name}** ha ${b.approve ? "approvato" : "negato"} la cancellazione di **${fname(done.path)}** chiesta da ${done.by.name}.` });
      return NextResponse.json({ ok: true, request: done });
    }
    return NextResponse.json({ error: "bad op" }, { status: 400 });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
