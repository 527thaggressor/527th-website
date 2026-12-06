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

/** What the site keeps about a former member, shown under the arrow in Gestione dati. */
export type FormerMember = {
  id: string; name: string; level: string | null; at: string | null;
  modules: string[];                                          // deletable
  profile: { motto: string | null; top: string | null } | null; // deletable
  permission: { level: string | null; blocked: boolean; note: string | null } | null; // deletable
  future: { title: string; at: string }[];                    // sign-ups to future events, deletable
  savedName: boolean;                                         // last Discord name kept by the site, deletable
  past: number;                                               // sign-ups to past events: kept with the name
  files: number;                                              // Hangar files they uploaded: kept
  onDiscord: boolean;                                         // name and avatar still come live from Discord
  inSheet: boolean;                                           // attendance and medals: in the Google sheet
};

/** Everyone with data to delete who has no squadron role now: those seen
 *  leaving (with the date) and those who left before the site watched. */
export async function formerMembers(current: Set<string>, names: Map<string, string>): Promise<FormerMember[]> {
  const k = await db();
  const at = now();
  const [deps, mods, profs, perms, sign, pilots, seen, files] = await Promise.all([
    k.selectFrom("member_departures").selectAll().execute(),
    k.selectFrom("module_checks").select(["discord_id", "module"]).execute(),
    k.selectFrom("profiles").select(["discord_id", "motto", "top"]).execute(),
    k.selectFrom("permissions").select(["discord_id", "level", "blocked", "note"]).execute(),
    k.selectFrom("event_signups").innerJoin("events", "events.id", "event_signups.event_id").select(["event_signups.discord_id", "event_signups.name", "events.title", "events.starts_at"]).execute(),
    k.selectFrom("pilots").select(["discord_id", "name"]).where("discord_id", "is not", null).execute(),
    k.selectFrom("member_names").select(["discord_id", "name"]).execute(),
    k.selectFrom("file_owners").select("owner_id").execute(),
  ]);
  // Names: Discord if still on the server, else the last name seen there, else
  // the one saved when they left, else the medals sheet, else a sign-up.
  const known = new Map(names);
  const fill = (id: string | null, name: string) => { if (id && name && !known.has(id)) known.set(id, name); };
  for (const n of seen) fill(n.discord_id, n.name);
  for (const d of deps) fill(d.discord_id, d.name);
  for (const p of pilots) fill(p.discord_id, p.name);
  for (const s of sign) fill(s.discord_id, s.name);
  const out = new Map<string, FormerMember>();
  const get = (id: string) => {
    let r = out.get(id);
    if (!r) out.set(id, (r = { id, name: known.get(id) ?? id, level: null, at: null, modules: [], profile: null, permission: null, future: [], savedName: false, past: 0, files: 0, onDiscord: names.has(id), inSheet: false }));
    return r;
  };
  for (const d of deps) Object.assign(get(d.discord_id), { level: d.level, at: d.left_at, savedName: true });
  for (const n of seen) get(n.discord_id).savedName = true;
  for (const m of mods) if (m.module !== "-") get(m.discord_id).modules.push(m.module);
  for (const p of profs) get(p.discord_id).profile = { motto: p.motto, top: p.top };
  for (const p of perms) get(p.discord_id).permission = { level: p.level, blocked: Number(p.blocked) === 1, note: p.note };
  for (const s of sign) { const r = get(s.discord_id); if (s.starts_at > at) r.future.push({ title: s.title, at: s.starts_at }); else r.past++; }
  for (const f of files) get(f.owner_id).files++;
  for (const p of pilots) if (p.discord_id) get(p.discord_id).inSheet = true;
  // A member given a level by hand in the admin panel is still in, even without the Discord role.
  const handLevel = new Set(perms.filter((p) => p.level && p.level !== "guest").map((p) => p.discord_id));
  const deletable = (r: FormerMember) => r.modules.length > 0 || !!r.profile || !!r.permission || r.future.length > 0 || r.savedName;
  return [...out.values()]
    .filter((r) => !current.has(r.id) && !handLevel.has(r.id) && deletable(r))
    .map((r) => ({ ...r, modules: r.modules.sort((a, b) => a.localeCompare(b)) }))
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
