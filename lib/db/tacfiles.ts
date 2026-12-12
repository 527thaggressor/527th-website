// Registro dei Tacview (Tommy 10/12/2026): the files loaded on the site, from the "tacfile"
// items, plus the official Tacviews loaded before the registry (no fingerprint: name and size).
import type { TacFile, TacRow } from "../tacfile.ts";
import type { Post } from "../debrief.ts";

export async function tacRows(): Promise<TacRow[]> {
  const it = await import("./items.ts");
  const evs = new Map((await (await import("./events.ts")).listEvents()).map((e) => [e.id, e]));
  const files = await it.itemsOfKind<TacFile>(["tacfile"]);
  const posts = await it.itemsOfKind<Post>(["post"]);
  const off = new Map(posts.map((p) => [p.event, p.data.tacview]));
  const att = await (await import("./presenze.ts")).attCounts().catch(() => new Map<string, number>());
  const more = (e: { id: string; meta: { imported?: boolean } }) => ({ ...(e.meta.imported ? { imported: true } : {}), ...(att.get(e.id) ? { att: att.get(e.id) } : {}) });
  const rows: TacRow[] = [];
  for (const f of files) {
    const e = evs.get(f.event);
    if (!e) continue;
    const o = off.get(f.event);
    rows.push({ ...f.data, event: f.event, title: e.event.title, date: e.event.date, at: f.at, test: !!e.meta.test || undefined, ...more(e), ...(o && o.name === f.data.name && (o.size ?? 0) === f.data.size ? { official: true, fileId: o.id } : {}) });
  }
  // Before the registry: the official Tacview of each mission, with no fingerprint.
  for (const p of posts) {
    const t = p.data.tacview, e = evs.get(p.event);
    if (!t || !e || rows.some((r) => r.event === p.event && r.name === t.name && r.size === (t.size ?? 0))) continue;
    rows.push({ sha: "", name: t.name, size: t.size ?? 0, origin: e.meta.imported ? "panel" : "post", event: p.event, title: e.event.title, date: e.event.date, at: p.at, test: !!e.meta.test || undefined, ...more(e), legacy: true, official: true, fileId: t.id });
  }
  return rows.sort((a, b) => b.at.localeCompare(a.at));
}

/** The same file already on the site: same fingerprint, or (older ones) same name and size. */
export async function tacFind(sha: string, name: string, size: number): Promise<TacRow[]> {
  return (await tacRows()).filter((r) => (r.sha ? r.sha === sha : r.name === name && r.size === size));
}

/** Records one file; the same file on the same mission replaces its old record. */
export async function tacRecord(event: string, owner: string, f: TacFile) {
  const it = await import("./items.ts");
  await it.deleteItems(event, ["tacfile"], undefined, f.sha);
  await it.addItem(event, "tacfile", owner, f, f.sha);
}
