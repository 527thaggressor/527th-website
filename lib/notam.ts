// NOTAM of the Pubblicazioni, stored and posted (Tommy 14/12/2026). Kept as items (event "-",
// kind "notam", ref = "527/0026/26"); a NOTAMC is an item of the same kind with `cancels`.
// The channel is the one marked "Pubblicazioni" in Pannello admin › Integrazioni. Without a
// channel or the bot a NOTAM is still stored (it shows on the site), just not posted.
import { GALLERY, notamNo, notamMessage, cancelledMessage, nextNo, inForce, type Notam, type NotamC } from "./notam-text.ts";

const API = "https://discord.com/api/v10";
const SITE = () => process.env.SITE_URL ?? "https://527th.it";
const LOGO = () => `${SITE()}/img/embed-527th.png`;

export type NotamRow = Notam & { ref: string; id: string; byId?: string; posted?: { ch: string; msg: string }[]; cancelled?: string | null; cancelledAt?: string; cancelledBy?: string; gone?: string[] };
type Stored = (Omit<NotamRow, "ref" | "id">) | (NotamC & { posted?: undefined });
const isC = (x: Stored): x is NotamC => "cancels" in x;

async function bot(path: string, init: RequestInit): Promise<Response | null> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;
  const headers: Record<string, string> = { Authorization: `Bot ${token}` };
  if (typeof init.body === "string") headers["Content-Type"] = "application/json";
  try { return await fetch(`${API}${path}`, { ...init, headers, signal: AbortSignal.timeout(20_000) }); }
  catch { return null; }
}

/** The channel marked "Pubblicazioni", with whether the cadets see it. */
export async function pubChannel(): Promise<{ id: string; name: string; cadets: boolean } | null> {
  const { listChannels } = await import("./discord-channels.ts");
  const c = (await listChannels().catch(() => [])).find((x) => x.pubs);
  return c ? { id: c.id, name: c.name, cadets: !!c.cadets } : null;
}

async function all() {
  const { items } = await import("./db/items.ts");
  return items<Stored>("-", ["notam"]);
}

/** Every NOTAM, newest first; each NOTAMN says which NOTAMC withdrew it. */
export async function listNotams(): Promise<{ list: NotamRow[]; next: string }> {
  const rows = await all();
  const list: NotamRow[] = [];
  for (const r of rows) if (!isC(r.data)) list.push({ ...(r.data as Omit<NotamRow, "ref" | "id">), ref: r.ref ?? "", id: r.id });
  const used = rows.map((r) => ({ n: r.data.n, y: r.data.y }));
  const nx = nextNo(used);
  return { list: list.sort((a, b) => b.at.localeCompare(a.at)), next: notamNo(nx.n, nx.y) };
}

export const liveFor = (list: NotamRow[], now = Date.now()) => list.filter((x) => inForce(x, now));

/** Stores a NOTAM with the next number and posts it. */
export async function sendNotam(x: Omit<Notam, "n" | "y" | "at">, byId: string): Promise<{ ref: string; posted: boolean }> {
  const m = await import("./db/items.ts");
  const at = new Date().toISOString();
  const { n, y } = nextNo((await all()).map((r) => ({ n: r.data.n, y: r.data.y })), at);
  const ref = notamNo(n, y);
  const full: Notam = { ...x, n, y, at };
  const item = await m.addItem("-", "notam", byId, { ...full, byId } as Stored, ref);
  const ch = await pubChannel();
  const posted: { ch: string; msg: string }[] = [];
  if (ch) {
    // The square gallery of the files (v10): made here, sent as an attachment of the message.
    const { renderGallery } = await import("./notam-gallery.ts");
    const png = await renderGallery(full.files);
    let body: string | FormData = JSON.stringify(notamMessage(full, SITE(), LOGO()));
    if (png) {
      body = new FormData();
      body.append("payload_json", JSON.stringify(notamMessage(full, SITE(), LOGO(), true)));
      body.append("files[0]", new Blob([new Uint8Array(png)], { type: "image/png" }), GALLERY);
    }
    const r = await bot(`/channels/${ch.id}/messages`, { method: "POST", body });
    if (r?.ok) posted.push({ ch: ch.id, msg: ((await r.json()) as { id: string }).id });
    else console.error("[notam] invio non riuscito", r?.status);
  }
  if (posted.length) await m.updateItem(item.id, { ...full, byId, posted } as Stored);
  return { ref, posted: posted.length > 0 };
}

/** Withdraws a NOTAM: a NOTAMC with the next number; the message turns grey and struck through. */
export async function cancelNotam(ref: string, by: string, byId: string | null): Promise<string | null> {
  const m = await import("./db/items.ts");
  const rows = await all();
  const it = rows.find((r) => r.ref === ref && !isC(r.data));
  if (!it) return null;
  const x = it.data as Omit<NotamRow, "ref" | "id">;
  if (x.cancelled) return x.cancelled;
  const at = new Date().toISOString();
  const { n, y } = nextNo(rows.map((r) => ({ n: r.data.n, y: r.data.y })), at);
  const c: NotamC = { n, y, cancels: ref, at, by };
  const cref = notamNo(n, y);
  await m.addItem("-", "notam", byId, c as Stored, cref);
  await m.updateItem(it.id, { ...x, cancelled: cref, cancelledAt: at, cancelledBy: by } as Stored);
  for (const p of x.posted ?? []) await bot(`/channels/${p.ch}/messages/${p.msg}`, { method: "PATCH", body: JSON.stringify(cancelledMessage(x, c, SITE(), LOGO())) });
  return cref;
}

/** What can be corrected in a NOTAM already sent (Tommy 18/12/2026, preview modifica-notam-v1). */
export type NotamFix = { notes: string; temp: boolean; must: boolean; changes: Record<string, string> };

/** Corrects a NOTAM: same number, the stored text and the same Discord message updated (Discord
 *  marks it "(modificato)" and pings nobody again; the gallery stays). Number, section, date and
 *  time, files and tag don't change. Null when there's no such NOTAM or it was withdrawn. */
export async function editNotam(ref: string, fix: NotamFix): Promise<{ before: Notam; after: Notam; posted: boolean | null } | null> {
  const m = await import("./db/items.ts");
  const it = (await all()).find((r) => r.ref === ref && !isC(r.data));
  if (!it) return null;
  const x = it.data as Omit<NotamRow, "ref" | "id">;
  if (x.cancelled) return null;
  const files = x.files.map((f) => {
    if (!(f.id in fix.changes)) return f;
    const c = fix.changes[f.id];
    const { changes: _old, ...rest } = f;
    return c ? { ...rest, changes: c } : rest;
  });
  const next = { ...x, notes: fix.notes, temp: fix.temp, must: fix.must, files };
  await m.updateItem(it.id, next as Stored);
  // null: it was never on Discord (no channel or no bot when it was sent).
  let posted: boolean | null = x.posted?.length ? false : null;
  for (const p of x.posted ?? []) {
    // The gallery goes with the message as an attachment: an edit without "attachments" keeps it.
    const cur = await bot(`/channels/${p.ch}/messages/${p.msg}`, { method: "GET" });
    const had = cur?.ok ? ((await cur.json()) as { attachments?: { filename: string }[] }).attachments?.some((a) => a.filename === GALLERY) : false;
    const { attachments: _a, ...msg } = notamMessage(next, SITE(), LOGO(), !!had);
    const r = await bot(`/channels/${p.ch}/messages/${p.msg}`, { method: "PATCH", body: JSON.stringify(msg) });
    if (r?.ok) posted = true; else console.error("[notam] modifica non riuscita", r?.status);
  }
  return { before: x, after: next, posted };
}

/** A file left Pubblicazioni: a NOTAM whose files are all gone is withdrawn. Never throws. */
export async function fileGone(driveId: string, by: string, byId: string | null): Promise<string[]> {
  try {
    const m = await import("./db/items.ts");
    const out: string[] = [];
    for (const r of await all()) {
      if (isC(r.data)) continue;
      const x = r.data as Omit<NotamRow, "ref" | "id">;
      if (x.cancelled || !x.files.some((f) => f.id === driveId)) continue;
      const gone = [...new Set([...(x.gone ?? []), driveId])];
      await m.updateItem(r.id, { ...x, gone } as Stored);
      if (x.files.every((f) => gone.includes(f.id))) { const c = await cancelNotam(r.ref ?? "", by, byId); if (c) out.push(r.ref ?? ""); }
    }
    return out;
  } catch (e) { console.error("[notam] file eliminato", e); return []; }
}
