// Former members and their data on the site (Pannello admin > Gestione dati,
// Tommy 6/12/2026). Two buttons per person: delete the modules, or delete the
// profile settings and data (modules, motto and favourites, hand-set level or
// block, sign-ups to future events). Sign-ups to past events keep the name,
// Hangar files are never touched, attendance and medals stay in the sheet.
import { db, now } from "./index.ts";
import type { Departure } from "../departures.ts";

/** Saves who left and forgets who came back (called by the Discord sync). */
export async function recordDepartures(left: Departure[], back: string[]) {
  if (!left.length && !back.length) return;
  const k = await db();
  await k.transaction().execute(async (t) => {
    if (back.length) await t.deleteFrom("member_departures").where("discord_id", "in", back).execute();
    for (const d of left) {
      await t.deleteFrom("member_departures").where("discord_id", "=", d.id).execute();
      await t.insertInto("member_departures").values({ discord_id: d.id, name: d.name, level: d.level, left_at: d.at }).execute();
    }
  });
}

/** Keeps the latest Discord name of everyone with a role (called by the Discord sync). */
export async function rememberNames(names: { id: string; name: string }[]) {
  if (!names.length) return;
  const k = await db(), at = now();
  await k.transaction().execute(async (t) => {
    await t.deleteFrom("member_names").where("discord_id", "in", names.map((n) => n.id)).execute();
    for (let i = 0; i < names.length; i += 100)
      await t.insertInto("member_names").values(names.slice(i, i + 100).map((n) => ({ discord_id: n.id, name: n.name, seen_at: at }))).execute();
  });
}

export type FormerMember = { id: string; name: string; level: string | null; at: string | null; modules: number; profile: boolean; permission: boolean; signups: number };

/** Everyone with data on the site who has no squadron role now: those seen
 *  leaving (with the date) and those who left before the site watched. */
export async function formerMembers(current: Set<string>, names: Map<string, string>): Promise<FormerMember[]> {
  const k = await db();
  const [deps, mods, profs, perms, sign, pilots, seen] = await Promise.all([
    k.selectFrom("member_departures").selectAll().execute(),
    k.selectFrom("module_checks").select(["discord_id", "module"]).execute(),
    k.selectFrom("profiles").select("discord_id").execute(),
    k.selectFrom("permissions").select(["discord_id", "level"]).execute(),
    k.selectFrom("event_signups").innerJoin("events", "events.id", "event_signups.event_id").select(["event_signups.discord_id", "event_signups.name"]).where("events.starts_at", ">", now()).execute(),
    k.selectFrom("pilots").select(["discord_id", "name"]).where("discord_id", "is not", null).execute(),
    k.selectFrom("member_names").select(["discord_id", "name"]).execute(),
  ]);
  // Names: Discord if still on the server, else the last name seen there, else
  // the one saved when they left, else the medals sheet, else a sign-up.
  const known = new Map(names);
  const fill = (id: string | null, name: string) => { if (id && name && !known.has(id)) known.set(id, name); };
  for (const n of seen) fill(n.discord_id, n.name);
  for (const d of deps) fill(d.discord_id, d.name);
  for (const p of pilots) fill(p.discord_id, p.name);
  const out = new Map<string, FormerMember>();
  const get = (id: string) => {
    let r = out.get(id);
    if (!r) out.set(id, (r = { id, name: known.get(id) ?? id, level: null, at: null, modules: 0, profile: false, permission: false, signups: 0 }));
    return r;
  };
  for (const d of deps) Object.assign(get(d.discord_id), { level: d.level, at: d.left_at });
  for (const m of mods) if (m.module !== "-") get(m.discord_id).modules++;
  for (const p of profs) get(p.discord_id).profile = true;
  for (const p of perms) get(p.discord_id).permission = true;
  for (const s of sign) { const r = get(s.discord_id); r.signups++; if (r.name === r.id) r.name = s.name; }
  // A member given a level by hand in the admin panel is still in, even without the Discord role.
  const handLevel = new Set(perms.filter((p) => p.level && p.level !== "guest").map((p) => p.discord_id));
  return [...out.values()]
    .filter((r) => !current.has(r.id) && !handLevel.has(r.id))
    .sort((a, b) => (b.at ?? "").localeCompare(a.at ?? "") || Number(a.name === a.id) - Number(b.name === b.id) || a.name.localeCompare(b.name));
}

export async function deleteModules(id: string) {
  const k = await db();
  await k.deleteFrom("module_checks").where("discord_id", "=", id).execute();
}

/** Everything but past sign-ups, Hangar files and the sheet. */
export async function deleteMemberData(id: string) {
  const k = await db();
  const future = k.selectFrom("events").select("id").where("starts_at", ">", now());
  await k.transaction().execute(async (t) => {
    await t.deleteFrom("module_checks").where("discord_id", "=", id).execute();
    await t.deleteFrom("profiles").where("discord_id", "=", id).execute();
    await t.deleteFrom("permissions").where("discord_id", "=", id).execute();
    await t.deleteFrom("event_signups").where("discord_id", "=", id).where("event_id", "in", future).execute();
    await t.deleteFrom("role_requests").where("target_id", "=", id).where("state", "=", "pending").execute();
    await t.deleteFrom("member_departures").where("discord_id", "=", id).execute();
    await t.deleteFrom("member_names").where("discord_id", "=", id).execute();
  });
}
