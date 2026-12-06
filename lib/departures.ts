// Level of a Discord member and who left the squadron between two copies of
// the member list. Pure: used by lib/members.ts, the sync and the tests.
import { fromRoles, GUEST_ROLES, type Member } from "./discord.ts";
import { parseNickname } from "./nickname.ts";

/** Site level from the Discord roles: squadron level, else guest for allied groups, else none. */
export const levelOf = (m: Member | undefined): string | undefined =>
  !m ? undefined : fromRoles(m.roles).level ?? (m.roles?.some((r) => GUEST_ROLES.includes(r)) ? "guest" : undefined);

export const nameOf = (m: Member) => parseNickname(m.nick || m.user.global_name || m.user.username).callsign || m.user.username;

// Squadron members who lose every squadron role, with the date, for
// Pannello admin > Gestione dati. Found by comparing two copies of the list.
const SQUADRON = ["officer", "warrant", "aggressor", "cadet"];
export type Departure = { id: string; name: string; level: string; at: string };

export function departures(before: Member[], after: Member[], at: string): { left: Departure[]; back: string[] } {
  const now = new Map(after.map((m) => [m.user.id, m]));
  const left: Departure[] = [], back: string[] = [];
  for (const m of before) {
    const was = fromRoles(m.roles).level;
    if (!was || !SQUADRON.includes(was)) continue;
    if (!fromRoles(now.get(m.user.id)?.roles).level) left.push({ id: m.user.id, name: nameOf(m), level: was, at });
  }
  for (const m of after) if (fromRoles(m.roles).level) back.push(m.user.id);
  return { left, back };
}
