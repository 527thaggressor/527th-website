import { NextResponse, after } from "next/server";
import { validSignature } from "@/lib/discord-verify";
import { revalidatePath } from "next/cache";
import { fromRoles, GUEST_ROLES } from "@/lib/discord";
import { parseNickname } from "@/lib/nickname";
import { DISCORD_IDS } from "@/lib/pilot-ids";
import { SQUAD_ONLY } from "@/lib/dcs";
import { applySignup, type SignupAction } from "@/lib/signup-actions";
import { announcement } from "@/lib/discord-events";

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
  type: number; data?: { custom_id?: string; values?: string[] }; locale?: string;
  member?: { user: { id: string; username: string; global_name?: string | null }; nick?: string | null; roles?: string[] };
};

const MSG = {
  it: { closed: "Le iscrizioni a questo evento sono chiuse.", gone: "Evento non trovato.", denied: "Questo evento non è aperto al tuo ruolo.", taken: "Quel posto è appena stato preso: scegline un altro.", bad: "Non sono riuscito a registrare la scelta.", down: "Il sito non risponde: riprova tra poco." },
  en: { closed: "Sign-ups for this event are closed.", gone: "Event not found.", denied: "This event isn't open to your role.", taken: "That seat was just taken: pick another one.", bad: "Couldn't save your choice.", down: "The site isn't answering: try again shortly." },
};
const ephemeral = (content: string) => NextResponse.json({ type: 4, data: { content, flags: 64 } });

export async function POST(req: Request) {
  const body = await req.text();
  const key = await publicKey();
  const sig = req.headers.get("x-signature-ed25519") ?? "", ts = req.headers.get("x-signature-timestamp") ?? "";
  if (!key || !validSignature(body, sig, ts, key)) return new NextResponse("invalid request signature", { status: 401 });
  const i = JSON.parse(body) as Interaction;
  if (i.type === 1) return NextResponse.json({ type: 1 });   // PING when the URL is saved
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
  const m = i.member, roles = m.roles ?? [];
  const level = fromRoles(roles).level ?? (roles.some((r) => GUEST_ROLES.includes(r)) ? "guest" : undefined);
  const access = ev.access?.length ? ev.access : SQUAD_ONLY;
  if (!level || (!roles.some((r) => access.includes(r)) && !["officer", "warrant"].includes(level))) return ephemeral(t.denied);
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
  // Answer by redrawing the announcement with the new sign-up.
  const img = typeof stored.draft.image === "string" && stored.draft.image.startsWith("data:") ? `/api/events/${stored.id}/image?v=${Date.parse(stored.at)}` : ev.image;
  return NextResponse.json({ type: 7, data: announcement({ ...ev, image: img }, await readSignups(id)) });
}
