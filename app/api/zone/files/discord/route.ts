import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { ftpReady, fileStream, safePath } from "@/lib/ftp";
import { driveReady, driveFile, isPubsFolder } from "@/lib/gdrive";
import { canSee, dirsOf } from "@/lib/hangar";
import { readCapped } from "@/lib/capped";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
// "Mandamelo su Discord": the squadron bot sends a Hangar file to the member in a
// private message. Up to 10 MB the file goes as an attachment (Discord's limit for
// bots); bigger ones as a link to download it from the site.
const MAX = 10 * 1024 * 1024;
const API = "https://discord.com/api/v10";

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || s.level === "guest") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const bot = process.env.DISCORD_BOT_TOKEN;
  if (!bot) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const { src, path, name } = (await req.json().catch(() => ({}))) as { src?: string; path?: string; name?: string };
  if (!path || !name) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const site = process.env.SITE_URL ?? req.nextUrl.origin;
  const link = `${site}/api/zone/files/download?src=${src === "drive" ? "drive" : "ftp"}&path=${encodeURIComponent(path)}`;

  let data: Uint8Array | null = null;
  try {
    if (src === "drive") {
      if (!driveReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
      const f = await driveFile(path, (dirs) => canSee(dirs, s.level) && !(s.level === "cadet" && !!dirs.length && isPubsFolder(dirs[0])));
      if (!f) return NextResponse.json({ error: "not found" }, { status: 404 });
      data = await readCapped(f.body, MAX);
    } else {
      if (!ftpReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
      const p = safePath(path);
      if (!p || !canSee(dirsOf(path.split("/").slice(0, -1).join("/")), s.level)) return NextResponse.json({ error: "not found" }, { status: 404 });
      data = await readCapped(await fileStream(p), MAX);
    }
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }

  const auth = { Authorization: `Bot ${bot}` };
  const dm = await fetch(`${API}/users/@me/channels`, { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify({ recipient_id: s.id }) });
  if (!dm.ok) return NextResponse.json({ error: "dm" }, { status: 502 });
  const { id: channel } = (await dm.json()) as { id: string };
  const form = new FormData();
  const content = data ? `📁 **${name}** dall'Hangar del 527th.` : `📁 **${name}** è troppo grande per Discord: scaricalo dal sito (accesso con Discord).\n${link}`;
  form.append("payload_json", JSON.stringify({ content, ...(data ? { attachments: [{ id: 0, filename: name }] } : {}) }));
  if (data) form.append("files[0]", new Blob([data]), name);
  const sent = await fetch(`${API}/channels/${channel}/messages`, { method: "POST", headers: auth, body: form });
  if (!sent.ok) {
    const code = ((await sent.json().catch(() => ({}))) as { code?: number }).code;
    return NextResponse.json({ error: code === 50007 ? "closed" : "dm" }, { status: 502 });
  }
  return NextResponse.json({ ok: true, attached: !!data });
}
