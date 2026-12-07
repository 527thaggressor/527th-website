// Answers of an Apollo bot event on Discord (Tommy 7/12/2026): who said yes, no or maybe,
// to bring them into the same event published on the site without asking everyone again.
// The embed has one field per answer ("Accepted (11)" / "Accettato", "Declined" / "Rifiutato",
// "Tentative" / "Forse") listing server nicknames, e.g. "141 \| {527th} iena er beduino".

export type Rsvp = "yes" | "no" | "maybe";
type Field = { name: string; value: string };

export const APOLLO_BOT = "475744554910351370";
/** Import switched off (Tommy 7/12: "non serve più"): true brings back the button for the Testing users. */
export const APOLLO_IMPORT = false;

/** "https://discord.com/channels/<guild>/<channel>/<message>" → its ids. */
export function messageLink(url: string): { guild: string; channel: string; message: string } | null {
  const m = url.trim().match(/discord(?:app)?\.com\/channels\/(\d{15,21})\/(\d{15,21})\/(\d{15,21})/);
  return m ? { guild: m[1], channel: m[2], message: m[3] } : null;
}

const kindOf = (name: string): Rsvp | null =>
  /accept|accettat|ci sono/i.test(name) ? "yes" : /declin|rifiutat|non ci/i.test(name) ? "no" : /tentativ|forse|maybe/i.test(name) ? "maybe" : null;
const clean = (s: string) => s.replace(/\\(.)/g, "$1").replace(/\s+/g, " ").trim();

/** Names per answer from the embed fields (the "Time" field and empty lists are skipped). */
export function apolloAnswers(fields: Field[]): { name: string; rsvp: Rsvp }[] {
  const out: { name: string; rsvp: Rsvp }[] = [];
  for (const f of fields) {
    const k = kindOf(f.name);
    if (!k) continue;
    for (const line of f.value.replace(/^>>>\s*/, "").split("\n")) {
      const n = clean(line);
      if (n && n !== "-" && !/^\(?(none|nessuno)\)?$/i.test(n)) out.push({ name: n, rsvp: k });
    }
  }
  return out;
}

/** The member with that server nickname (or global name, or username). */
export function matchMember<M extends { user: { id: string; username: string; global_name?: string | null }; nick?: string | null }>(name: string, members: M[]): M | undefined {
  const n = clean(name).toLowerCase();
  const disp = (m: M) => clean(m.nick || m.user.global_name || m.user.username).toLowerCase();
  return members.find((m) => disp(m) === n) ?? members.find((m) => [m.nick, m.user.global_name, m.user.username].some((x) => x && clean(x).toLowerCase() === n));
}
