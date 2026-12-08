// The bot announces new medals in a channel (Tommy 8/12/2026): one message per
// pilot, never a summary of a mission. One medal → card "Nuova medaglia" (S1);
// more medals of the same pilot from the same change → one card "N nuove
// medaglie" (M2). The button opens the pilot's profile. The pilot is tagged
// unless they switched it off in the profile. When a ribbon is taken back (a
// confirmation undone, a tick removed), its message is deleted.
// Channel: the ones marked "Medagliere" in Pannello admin > Integrazioni, else
// DISCORD_MEDALS_CHANNEL_ID. No channel or no bot: nothing happens.
import { medalDef } from "./awards.ts";

export type Change = { id: string | null; from: string | null };
export type Ctx = { kind: "event"; title: string } | { kind: "auto" } | { kind: "hand"; by: string };
export type Who = { key: string; name: string; modex: string; discordId: string | null; att: { squadron: number; jatf: number; food: number } };

const level = (id: string) => medalDef(id)?.level ?? 0;
const series = (id: string) => medalDef(id)?.series ?? id;

/** Ribbons a change gave: new ones and higher levels (x20 → x25), never a step down. */
export const gained = (cs: Change[]) =>
  cs.filter((c) => c.id && (!c.from || series(c.from) !== series(c.id) || level(c.id) > level(c.from))).map((c) => c.id!);
/** Ribbons a change took back: removed, or replaced by a lower level (an undo). An upgrade keeps its old message. */
export const lost = (cs: Change[]) =>
  cs.filter((c) => c.from && (!c.id || (series(c.id) === series(c.from) && level(c.id) < level(c.from)))).map((c) => c.from!);

/** "prossima x30 tra 5" for the attendance series. */
export function nextStep(id: string, att: Who["att"]): string | null {
  const m = /^(presenza|jatf)-x(\d+)$/.exec(id);
  if (!m) return null;
  const n = Number(m[2]), have = m[1] === "presenza" ? att.squadron : att.jatf;
  const next = n + 5;
  return `prossima x${next}${next === 50 ? "+" : ""} tra ${Math.max(1, next - have)}`;
}

/** The small line under the name on the card. */
export function lineFor(ids: string[], who: Who, ctx: Ctx): string {
  if (ctx.kind === "hand") return `${ids.length > 1 ? "assegnate" : "assegnata"} da ${ctx.by}`;
  if (ctx.kind === "auto") {
    const y = ids.map((id) => /^aggressor-year-(\d)$/.exec(id)?.[1]).find(Boolean);
    if (y) return `${y} ${y === "1" ? "anno" : "anni"} nel 527th`;
    if (ids.includes("aggressor")) return "6 mesi nel 527th";
    if (ids.includes("cadet-2")) return "benvenuto nel 527th";
    return "";
  }
  const p = ids.length === 1 ? /^(presenza|jatf)-x(\d+)/.exec(ids[0]) : null;
  const n = p ? (p[1] === "presenza" ? who.att.squadron : who.att.jatf) : 0;
  return p ? `${n} presenze${p[1] === "jatf" ? " JATF" : ""} · dopo ${ctx.title}` : `dopo ${ctx.title}`;
}

export const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** The message (without the image): content, embed, profile button. */
export function messageFor(who: Who, ids: string[], ctx: Ctx, site: string, tag: boolean) {
  const names = ids.map((id) => medalDef(id)?.name ?? id);
  const url = `${site}/it/roster/${slugOf(who.name)}`;
  const anniversary = ctx.kind === "auto" && ids.every((id) => series(id) === "aggressor");
  const mention = tag && who.discordId ? `<@${who.discordId}>` : `**${who.name}**`;
  const line = lineFor(ids, who, ctx);
  const next = ids.length === 1 ? nextStep(ids[0], who.att) : null;
  return {
    content: anniversary ? `Buon anniversario ${mention}! 🎂` : `Bravo Zulu ${mention}! 🎖️`,
    allowed_mentions: { parse: [] as string[], users: tag && who.discordId ? [who.discordId] : [] },
    embeds: [{
      title: (ids.length === 1 ? `Nuova medaglia · ${names[0]}` : `${ids.length} nuove medaglie · ${who.name}`).slice(0, 256),
      url, color: 0xec1b30,
      description: [ids.length > 1 ? names.join(" · ") : line, next].filter(Boolean).join(" · ").slice(0, 4000) || undefined,
      image: { url: "attachment://medaglia.png" },
    }],
    components: [{ type: 1, components: [{ type: 2, style: 5, label: `Profilo di ${who.name}`.slice(0, 80), url }] }],
    attachments: [{ id: 0, filename: "medaglia.png" }],
  };
}

// ——— Discord ———

const API = "https://discord.com/api/v10";
const SITE = () => process.env.SITE_URL ?? "https://527th.it";
const POSTED = "medals.posted";
type Posted = Record<string, { ch: string; msg: string; ids: string[]; at: string }[]>;

async function bot(path: string, init: RequestInit): Promise<Response | null> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;
  try { return await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bot ${token}`, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(15_000) }); }
  catch { return null; }
}

/** The channels marked "Medagliere", else DISCORD_MEDALS_CHANNEL_ID. */
export async function medalChannels(): Promise<string[]> {
  const { listChannels } = await import("./discord-channels.ts");
  const marked = (await listChannels().catch(() => [])).filter((c) => c.medals).map((c) => c.id);
  if (marked.length) return marked;
  const env = process.env.DISCORD_MEDALS_CHANNEL_ID;
  return env ? [env] : [];
}

/** Posts the new ribbons and deletes the messages of the ribbons taken back. Never throws. */
export async function announceMedals(changes: { key: string; changes: Change[] }[], people: Who[], ctx: Ctx): Promise<number> {
  try {
    if (!process.env.DISCORD_BOT_TOKEN || !changes.length) return 0;
    const { readSnapshot, saveSnapshot } = await import("./db/snapshots.ts");
    const { parse, json, now } = await import("./db/index.ts");
    const posted = parse<Posted>((await readSnapshot(POSTED).catch(() => null))?.data, {});
    let sent = 0, dirty = false;

    // Taken back: drop the ribbon from its message; a message left with none is deleted.
    for (const c of changes) {
      for (const id of lost(c.changes)) {
        for (const p of posted[c.key] ?? []) {
          if (!p.ids.includes(id)) continue;
          p.ids = p.ids.filter((x) => x !== id); dirty = true;
          if (!p.ids.length) await bot(`/channels/${p.ch}/messages/${p.msg}`, { method: "DELETE" });
        }
        posted[c.key] = (posted[c.key] ?? []).filter((p) => p.ids.length);
      }
    }

    const todo = changes.map((c) => ({ c, ids: gained(c.changes) })).filter((x) => x.ids.length);
    const channels = todo.length ? await medalChannels() : [];
    if (todo.length && channels.length) {
      const { MEDALS } = await import("./data.ts");
      const { rackRank } = await import("./attendance.ts");
      const { prefsOf } = await import("./db/items.ts");
      const { renderCard } = await import("./medal-card.ts");
      const prefs = await prefsOf(people.map((p) => p.discordId).filter((x): x is string => !!x)).catch(() => ({} as Record<string, { medalTag?: boolean }>));
      for (const { c, ids: raw } of todo) {
        const who = people.find((p) => p.key === c.key);
        if (!who) continue;
        const ids = [...raw].sort((a, b) => rackRank(a) - rackRank(b));
        const tag = !who.discordId || (prefs[who.discordId] as { medalTag?: boolean } | undefined)?.medalTag !== false;
        const png = await renderCard({
          modex: who.modex, name: who.name, line: lineFor(ids, who, ctx),
          medals: ids.map((id) => { const m = MEDALS.find((x) => x.id === id); return { id, name: m?.name ?? id, medal: m?.medal, ribbon: m?.ribbon ?? `/medals/ribbons/${id}.webp` }; }),
        });
        const body = messageFor(who, ids, ctx, SITE(), tag);
        for (const ch of channels) {
          const fd = new FormData();
          fd.append("payload_json", JSON.stringify(body));
          fd.append("files[0]", new Blob([new Uint8Array(png)], { type: "image/png" }), "medaglia.png");
          const r = await bot(`/channels/${ch}/messages`, { method: "POST", body: fd });
          if (!r?.ok) continue;
          const { id: msg } = (await r.json()) as { id: string };
          (posted[c.key] ??= []).push({ ch, msg, ids, at: now() });
          posted[c.key] = posted[c.key].slice(-40);
          sent++; dirty = true;
        }
      }
    }
    if (dirty) await saveSnapshot(POSTED, json(posted));
    return sent;
  } catch (e) {
    console.error("[medaglie] annuncio non riuscito", e);
    return 0;
  }
}
