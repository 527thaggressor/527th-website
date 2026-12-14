// Membri e accessi (Tommy, 8/12/2026): who actually uses the site, squadron and
// guests, and the order that decides what is shown for people with more roles.
// Pure: used by the admin API and the tests.
import { fromRoles, type Member } from "./discord.ts";
import { nameOf } from "./departures.ts";

export { GROUP_ORDER, groupName, groupsOf } from "./access-groups.ts";
import { groupsOf } from "./access-groups.ts";

type Perm = { level: string | null; blocked: boolean };
export type Guest = { id: string; name: string; avatar: string | null; groups: string[]; byHand: boolean; site?: string };

/** Everyone who is a guest on the site now: a guest role on Discord and no squadron
 *  role (the highest level wins), or "guest" set by hand. Blocked people are not here. */
export function guestsOf(members: Member[], perms: Record<string, Perm>, avatar: (m: Member) => string | null, order?: string[]): Guest[] {
  const out: Guest[] = [];
  const seen = new Set<string>();
  for (const m of members) {
    const p = perms[m.user.id];
    seen.add(m.user.id);
    if (p?.blocked) continue;
    const squad = fromRoles(m.roles).level;
    const groups = groupsOf(m.roles, order);
    // Listed by the Discord role (Tommy 14/12/2026): an ally given a squadron level by hand stays
    // a guest here, with the site level shown as secondary.
    const discord = squad ?? (groups.length ? "guest" : undefined);
    if (discord !== "guest" && p?.level !== "guest") continue;
    out.push({ id: m.user.id, name: nameOf(m), avatar: avatar(m), groups, byHand: p?.level === "guest", ...(p?.level && p.level !== "guest" ? { site: p.level } : {}) });
  }
  // Guest by hand but no longer on our Discord: they can't sign in, still listed.
  for (const [id, p] of Object.entries(perms)) if (!seen.has(id) && p.level === "guest" && !p.blocked) out.push({ id, name: id, avatar: null, groups: [], byHand: true });
  return out;
}
