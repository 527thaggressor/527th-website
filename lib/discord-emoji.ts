// Icons of the Discord announcement (Tommy 7/12/2026): our own icons uploaded as
// application emoji of the site bot, so they work in every server the bot is in.
// The PNGs and their names come from scripts/discord-emoji/build.mjs
// (public/discord-emoji/index.json): field icons (f_*) and aircraft silhouettes (ac_*).
// The sync uploads what is missing and removes our old versions; the announcement
// writes "<:name:id>" for the icons the bot already has, nothing for the others.

const API = "https://discord.com/api/v10";
const SITE = () => process.env.SITE_URL ?? "https://527th.it";

/** Silhouette of each module (names of lib/dcs.ts and their variants): one drawing for variants that look the same. */
const AIRCRAFT: [RegExp, string][] = [
  [/^A-4/, "a4"], [/^A-10/, "a10"], [/Viggen|AJS-?37/, "viggen"], [/AV-?8/, "av8b"], [/C-101/, "c101"],
  [/^F-4/, "f4"], [/^F-5/, "f5"], [/^F-14/, "f14"], [/^F-15/, "f15"], [/^F-16/, "f16"], [/^F-86/, "f86"],
  [/^F\/A-18C/, "f18c"], [/F\/A-18[EF]|EA-18G|Super Hornet/, "f18e"],
  [/^Su-33|^Su-30/, "su33"], [/^Su-27|^J-11|^Su-35/, "su27"], [/^JF-17/, "jf17"], [/^L-39/, "l39"], [/M-?2000/, "m2000"], [/Mirage F1/, "f1"],
  [/^MiG-15/, "mig15"], [/^MiG-19/, "mig19"], [/^MiG-21/, "mig21"], [/^MiG-29/, "mig29"], [/^Su-25/, "su25"], [/^C-130/, "c130"], [/MB-?339/, "mb339"],
  [/^AH-64/, "ah64"], [/^CH-47/, "ch47"], [/^Ka-50/, "ka50"], [/^Mi-8/, "mi8"], [/^Mi-24/, "mi24"], [/^OH-58/, "oh58"], [/Gazelle|SA-?342/, "sa342"],
  [/^UH-1/, "uh1"], [/^[UM]H-60/, "uh60"], [/^[AM]H-6J?\b/, "ah6"],
  [/Bf 109/, "bf109"], [/Fw 190 A/, "fw190a"], [/Fw 190 D/, "fw190d"], [/F4U/, "f4u"], [/^I-16/, "i16"], [/Mosquito/, "mosquito"],
  [/^P-47/, "p47"], [/^T?F-51|^P-51/, "p51"], [/Spitfire/, "spitfire"],
];
export const aircraftIcon = (aircraft: string): string | undefined => AIRCRAFT.find(([re]) => re.test(aircraft.trim()))?.[1];

/** Emoji text by icon key ("f_when", "ac_f16"…), as the bot has them now. */
export type EmojiMap = Record<string, string>;
const OURS = /^(f|ac)_[a-z0-9]+_[0-9a-f]{4}$/;
const keyOf = (name: string) => name.replace(/_[0-9a-f]{4}$/, "");

async function bot(path: string, method = "GET", body?: unknown): Promise<Response | null> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;
  try {
    return await fetch(`${API}${path}`, { method, headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
  } catch { return null; }
}

let appId: string | undefined;
async function application(): Promise<string | undefined> {
  if (appId) return appId;
  const r = await bot("/applications/@me");
  if (r?.ok) appId = ((await r.json()) as { id: string }).id;
  return appId;
}
async function listEmoji(): Promise<{ id: string; name: string }[] | null> {
  const app = await application();
  const r = app ? await bot(`/applications/${app}/emojis`) : null;
  return r?.ok ? ((await r.json()) as { items: { id: string; name: string }[] }).items : null;
}

let cache: { at: number; map: EmojiMap } | undefined;
/** The icons the bot has, kept for 10 minutes. Empty when Discord can't be reached: the announcement goes out without icons. */
export async function botEmoji(): Promise<EmojiMap> {
  if (cache && Date.now() - cache.at < 600_000) return cache.map;
  const items = await listEmoji();
  if (!items) return cache?.map ?? {};
  const map: EmojiMap = {};
  for (const e of items) if (OURS.test(e.name)) map[keyOf(e.name)] = `<:${e.name}:${e.id}>`;
  cache = { at: Date.now(), map };
  return map;
}

/** Sync job: uploads the icons of index.json the bot doesn't have yet (a few per run, Discord limits
 *  uploads) and deletes our older versions (another colour). Returns how many were uploaded. */
export async function syncEmoji(max = 20): Promise<number> {
  if (!process.env.DISCORD_BOT_TOKEN) return 0;
  const app = await application();
  const items = await listEmoji();
  if (!app || !items) throw new Error("Discord non raggiungibile: icone dell'annuncio non controllate");
  const r = await fetch(`${SITE()}/discord-emoji/index.json`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`index.json ${r.status}`);
  const want = Object.values((await r.json()) as Record<string, string>);
  const have = new Set(items.map((e) => e.name));
  let n = 0;
  const refused: string[] = [];
  for (const name of want.filter((x) => !have.has(x)).slice(0, max)) {
    const png = await fetch(`${SITE()}/discord-emoji/${name}.png`, { signal: AbortSignal.timeout(10_000) });
    if (!png.ok) { refused.push(`${name}: png ${png.status}`); continue; }
    const image = `data:image/png;base64,${Buffer.from(await png.arrayBuffer()).toString("base64")}`;
    const up = await bot(`/applications/${app}/emojis`, "POST", { name, image });
    if (up?.ok) { n++; have.add(name); continue; }
    // Why Discord said no, for the sync log and the admin panel (7/12: 20 icons refused with no trace).
    const j = up ? ((await up.json().catch(() => ({}))) as { code?: number; message?: string; retry_after?: number; errors?: unknown }) : {};
    refused.push(`${name}: ${up?.status ?? "rete"}${j.code ? ` ${j.code}` : ""} ${j.message ?? ""}${j.retry_after ? ` (riprova tra ${Math.ceil(j.retry_after)} s)` : ""}${j.errors ? ` ${JSON.stringify(j.errors).slice(0, 200)}` : ""}`.trim());
    if (up?.status === 429) break;
  }
  // Older versions of our icons (same key, another image, e.g. another colour): removed once the new one is up.
  for (const e of items) {
    const now = want.find((w) => keyOf(w) === keyOf(e.name));
    if (OURS.test(e.name) && now && now !== e.name && have.has(now)) await bot(`/applications/${app}/emojis/${e.id}`, "DELETE");
  }
  if (n) cache = undefined;
  const missing = want.filter((x) => !have.has(x)).length;
  if (refused.length) throw new Error(`icone caricate ${n}, mancano ${missing}; Discord rifiuta ${refused[0]}${refused.length > 1 ? ` (e altre ${refused.length - 1})` : ""}`);
  return n;
}
