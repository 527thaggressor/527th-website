import { NextResponse, after } from "next/server";
import { validSignature } from "@/lib/discord-verify";
import { revalidatePath } from "next/cache";
import { fromRoles, GUEST_ROLES } from "@/lib/discord";
import { parseNickname } from "@/lib/nickname";
import { DISCORD_IDS } from "@/lib/pilot-ids";
import { SQUAD_ONLY } from "@/lib/dcs";
import { applySignup, type SignupAction } from "@/lib/signup-actions";
import { announcement, withDiscordNames } from "@/lib/discord-events";
import { botEmoji } from "@/lib/discord-emoji";
// Discord waits 3 s for the answer: without the icons in time, the post goes out without them.
const quickEmoji = () => Promise.race([botEmoji(), new Promise<Record<string, string>>((ok) => setTimeout(() => ok({}), 1200))]);

// Discord "Interactions Endpoint URL" of the site's app: the buttons and the
// seat menu under the event announcements land here (no bot process needed).
// Every request is signed by Discord with the app's Ed25519 key, checked below.
export const dynamic = "force-dynamic";
export const maxDuration = 10;

let keyCache: { hex: string; at: number } | null = null;

/** The app's public key: DISCORD_PUBLIC_KEY, else read once from Discord with the bot token. */
async function publicKey(): Promise<string | null> {
  if (process.env.DISCORD_PUBLIC_KEY) return process.env.DISCORD_PUBLIC_KEY;
  if (keyCache && Date.now() - keyCache.at < 3600_000) return keyCache.hex;
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;
  const r = await fetch("https://discord.com/api/v10/applications/@me", { headers: { Authorization: `Bot ${token}` }, signal: AbortSignal.timeout(4_000) }).catch(() => null);
  const j = r?.ok ? ((await r.json()) as { verify_key?: string }) : null;
  if (j?.verify_key) keyCache = { hex: j.verify_key, at: Date.now() };
  return j?.verify_key ?? null;
}

type Interaction = {
  type: number; data?: { custom_id?: string; values?: string[] }; locale?: string; guild_id?: string; application_id?: string; token?: string;
  member?: { user: { id: string; username: string; global_name?: string | null }; nick?: string | null; roles?: string[] };
  /** In a DM there is no member, only the user. */
  user?: { id: string; username: string; global_name?: string | null };
  message?: { embeds?: Record<string, unknown>[] };
};

const MSG = {
  it: { outside: "Per rispondere devi essere nel Discord del 527th con un ruolo ammesso a questo evento. Trovi tutto sul sito:", closed: "Le iscrizioni a questo evento sono chiuse.", gone: "Evento non trovato.", denied: "Questo evento non è aperto al tuo ruolo.", taken: "Quel posto è appena stato preso: scegline un altro.", bad: "Non sono riuscito a registrare la scelta.", down: "Il sito non risponde: riprova tra poco." },
  en: { outside: "To answer you need to be in the 527th Discord with a role allowed for this event. Everything is on the site:", closed: "Sign-ups for this event are closed.", gone: "Event not found.", denied: "This event isn't open to your role.", taken: "That seat was just taken: pick another one.", bad: "Couldn't save your choice.", down: "The site isn't answering: try again shortly." },
};
const ephemeral = (content: string) => NextResponse.json({ type: 4, data: { content, flags: 64 } });

/** The roles of a member in our server (null: not in it), for clicks coming from other servers. */
async function homeRoles(guild: string, user: string): Promise<string[] | null> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;
  const r = await fetch(`https://discord.com/api/v10/guilds/${guild}/members/${user}`, { headers: { Authorization: `Bot ${token}` }, signal: AbortSignal.timeout(2_500) }).catch(() => null);
  return r?.ok ? ((await r.json()) as { roles: string[] }).roles : null;
}

export async function POST(req: Request) {
  const body = await req.text();
  const key = await publicKey();
  const sig = req.headers.get("x-signature-ed25519") ?? "", ts = req.headers.get("x-signature-timestamp") ?? "";
  if (!key || !validSignature(body, sig, ts, key)) return new NextResponse("invalid request signature", { status: 401 });
  const i = JSON.parse(body) as Interaction;
  if (i.type === 1) return NextResponse.json({ type: 1 });   // PING when the URL is saved
  if (i.type === 3 && (i.data?.custom_id ?? "").startsWith("fr:")) return flightReq(i);
  if (i.type !== 3 || !i.member) return NextResponse.json({ type: 1 });
  const t = MSG[i.locale?.startsWith("it") ? "it" : "en"];

  const [kind, ...rest] = (i.data?.custom_id ?? "").split(":");
  const action = rest[0], id = rest.slice(1).join(":");
  if (kind !== "ev" || !id) return ephemeral(t.bad);
  if (!process.env.DATABASE_URL) return ephemeral(t.down);
  const [{ getEvent }, { readSignups }] = await Promise.all([import("@/lib/db/events"), import("@/lib/db/signups")]);
  const stored = await getEvent(id).catch(() => null);
  if (!stored?.published) return ephemeral(t.gone);
  const ev = stored.event;

  // Who: the squadron callsign (as on the site), allowed by the event's roles; blocked members stay out.
  // A click from another group's server (e.g. the Flying Donkeys): the roles that count are the ones in ours.
  const m = i.member;
  const home = process.env.DISCORD_GUILD_ID;
  const outside = !!home && !!i.guild_id && i.guild_id !== home;
  let roles = outside ? (await homeRoles(home!, m.user.id)) : m.roles ?? [];
  const link = `${process.env.SITE_URL ?? "https://527th.it"}/${i.locale?.startsWith("it") ? "it" : "en"}/operazioni/${id}`;
  // A click from an allied group's server: their role there counts as the group (Tommy 8/12, Gruppi alleati).
  const groups = await (await import("@/lib/allies-store")).allies().catch(() => []);
  if (outside) {
    const g = groups.find((a) => a.guild === i.guild_id && a.guildRole && m.roles?.includes(a.guildRole));
    if (g) roles = [...(roles ?? []), g.role];
  }
  if (outside && !roles?.length) return ephemeral(`${t.outside} ${link}`);
  const level = fromRoles(roles!).level ?? (roles!.some((r) => GUEST_ROLES.includes(r) || groups.some((a) => a.role === r)) ? "guest" : undefined);
  const access = ev.access?.length ? ev.access : SQUAD_ONLY;
  if (!level || (!roles!.some((r) => access.includes(r)) && !["officer", "warrant"].includes(level))) return ephemeral(outside ? `${t.outside} ${link}` : t.denied);
  try {
    const { applyPermissions } = await import("@/lib/permissions");
    if (!(await applyPermissions({ id: m.user.id, name: "", level, exp: 0 }))) return ephemeral(t.denied);
  } catch { /* permissions table down: Discord roles decide */ }
  const known = Object.entries(DISCORD_IDS).find(([, d]) => d === m.user.id)?.[0];
  const nick = parseNickname(m.nick || m.user.global_name || m.user.username).callsign;
  const name = known ? (nick.toLowerCase() === known ? nick : known) : nick;

  let act: SignupAction;
  if (action === "seat") {
    const v = i.data?.values?.[0] ?? "";
    if (v === "leave") act = { act: "leave" };
    else { const at = v.lastIndexOf(":"); act = { act: "take", flight: v.slice(0, at), slot: Number(v.slice(at + 1)) }; }
  } else if (["yes", "maybe", "no"].includes(action)) act = { act: "rsvp", rsvp: action };
  else return ephemeral(t.bad);

  // v2 events: only the answer from Discord, the seat is chosen on the site (Tommy 6/12).
  if (ev.op && act.act !== "rsvp") return ephemeral(t.bad);
  const res = ev.op
    ? await (await import("@/lib/db/op")).applyOp(ev, { id: m.user.id, name }, { act: "rsvp", rsvp: act.rsvp }).then((r) => (r.ok ? r : { ok: false as const, error: r.error === "closed" ? "closed" as const : r.error === "taken" ? "taken" as const : "bad" as const })).catch(() => ({ ok: false as const, error: "bad" as const }))
    : await applySignup(ev, { id: m.user.id, name }, act).catch(() => ({ ok: false as const, error: "bad" as const }));
  if (!res.ok) return ephemeral(res.error === "closed" ? t.closed : res.error === "taken" ? t.taken : t.bad);
  after(() => revalidatePath("/", "layout"));   // event page and calendar show the new names
  // The same announcement in the other channels follows (the clicked one is redrawn by the answer below).
  after(async () => { try { await (await import("@/lib/discord-events")).refreshAnnouncement(id); } catch { /* Discord down */ } });
  // "Posto da scegliere" (Tommy 11/12): "Ci sono" without a seat in an event with only prepared seats → a reply only they see.
  if (ev.op && act.act === "rsvp" && act.rsvp === "yes" && i.application_id && i.token) {
    const op = ev.op, appId = i.application_id, itoken = i.token, uid = m.user.id, it = !!i.locale?.startsWith("it");
    after(async () => {
      try {
        const sn = await import("@/lib/seat-nudge");
        if (!sn.seatExpected(op)) return;
        const st = await readSignups(id), me = st.rows.find((r) => r.id === uid);
        if (!me || !sn.seatless(me)) return;
        const free = sn.freeSeats(op, st, me.coal);
        const content = it
          ? `✅ Hai confermato la presenza a **${ev.title}**.\nOra scegli il tuo posto: i voli sono già preparati e ${free === 1 ? "c'è ancora 1 posto libero" : `ci sono ancora ${free} posti liberi`}.`
          : `✅ You confirmed you're coming to **${ev.title}**.\nNow pick your seat: the flights are already prepared and ${free === 1 ? "there is 1 free seat" : `there are ${free} free seats`}.`;
        await fetch(`https://discord.com/api/v10/webhooks/${appId}/${itoken}`, { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(5_000),
          body: JSON.stringify({ content, flags: 64, components: [{ type: 1, components: [{ type: 2, style: 5, label: it ? "Scegli il tuo ruolo" : "Pick your flight", url: `${link}#voli` }] }] }) });
      } catch { /* Discord down: the site and the DMs still ask */ }
    });
  }
  // Answer by redrawing the announcement with the new sign-up.
  const img = typeof stored.draft.image === "string" && stored.draft.image.startsWith("data:") ? `/api/events/${stored.id}/image?v=${Date.parse(stored.at)}` : ev.image;
  return NextResponse.json({ type: 7, data: announcement({ ...ev, image: img }, ev.op ? await withDiscordNames(await readSignups(id)) : await readSignups(id), "it", Date.now(), ev.op ? await quickEmoji() : {}, ev.op ? await (await import("@/lib/discord-events")).seatGroups() : []) });
}

// "Modifica volo" (Tommy 14/12/2026): Approva / Rifiuta in the editor's DM. Only the editor of the
// event, its collaborators, officers and warrants; the message loses its buttons and says the outcome.
async function flightReq(i: Interaction) {
  const it = !!i.locale?.startsWith("it");
  const [, verdict, ev, req] = (i.data?.custom_id ?? "").split(":");
  const u = i.user ?? i.member?.user;
  const no = (txt: string) => ephemeral(txt);
  if (!u || !ev || !req || !process.env.DATABASE_URL) return no(it ? "Non sono riuscito a registrare la scelta." : "Couldn't save your choice.");
  const stored = await (await import("@/lib/db/events")).getEvent(ev).catch(() => null);
  const op = stored?.event.op;
  if (!stored || !op) return no(it ? "Evento non trovato." : "Event not found.");
  const home = process.env.DISCORD_GUILD_ID;
  const roles = home ? await homeRoles(home, u.id) : null;
  const level = fromRoles(roles ?? []).level ?? "";
  if (!(await import("@/lib/ops")).mayEdit(op, { id: u.id, level })) return no(it ? "Solo l'editor dell'evento, gli officer e i warrant possono rispondere." : "Only the event's editor, officers and warrants can answer.");
  const known = Object.entries(DISCORD_IDS).find(([, d]) => d === u.id)?.[0];
  const name = known ?? u.global_name ?? u.username;
  const r = await (await import("@/lib/db/flight-edit")).answerFlightReq(stored.event, req, verdict === "ok", { id: u.id, name }).catch(() => ({ ok: false as const, error: "gone" as const }));
  if (r.ok) {
    after(() => revalidatePath("/", "layout"));
    if (verdict === "ok") after(async () => { try { await (await import("@/lib/discord-events")).refreshAnnouncement(ev); } catch { /* Discord down */ } });
  }
  const line = !r.ok ? (it ? "Richiesta già decisa o volo non più esistente." : "Request already answered or flight gone.") : verdict === "ok" ? (it ? "✅ Approvata" : "✅ Approved") : (it ? "❌ Rifiutata" : "❌ Rejected");
  const embeds = (i.message?.embeds ?? []).slice(0, 1).map((e) => ({ ...e, footer: { text: line } }));
  return NextResponse.json({ type: 7, data: { embeds, components: [] } });
}
