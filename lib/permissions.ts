// Overrides of the Discord level made in the admin panel (lib/db/permissions.ts),
// applied to every signed-in request. Cached two minutes; a save refreshes at once.
import { unstable_cache, revalidateTag } from "next/cache";
import { dbReady } from "./db/index.ts";
import type { Permission } from "./db/permissions.ts";
import type { Session } from "./session.ts";

export const LEVELS = ["officer", "warrant", "aggressor", "cadet", "guest"];
export { superAdmins, isSuper } from "./role-policy.ts";
export const PERMISSIONS_TAG = "permissions";
/** Showcase (Tommy 14/12/2026): set by hand by an officer to show the whole site to someone
 *  (e.g. another group). They read everything as an officer, but every change goes through
 *  with their real Discord level, and the ones that level can't make do nothing. Expires. */
export const SHOWCASE = "showcase";
export const SHOWCASE_DAYS = 14;
export const showcaseLive = (p: Pick<Permission, "level" | "at"> | undefined, now = Date.now()) =>
  p?.level === SHOWCASE && Date.parse(p.at) + SHOWCASE_DAYS * 864e5 > now;

async function read(): Promise<Record<string, Permission>> {
  if (!dbReady()) return {};
  return (await import("./db/permissions.ts")).readPermissionsDb();
}
export const permissions = unstable_cache(read, ["permissions"], { revalidate: 3600, tags: [PERMISSIONS_TAG] });

/** The session as the admins set it: other level, or none at all if blocked. */
export async function applyPermissions(s: Session): Promise<Session | null> {
  let p: Permission | undefined;
  try { p = (await permissions())[s.id]; } catch { return s; }   // database down: Discord decides
  if (!p) return s;
  if (p.blocked) return null;
  if (p.level === SHOWCASE) return showcaseLive(p) ? { ...s, level: "officer", showcase: s.level } : s;
  return p.level && LEVELS.includes(p.level) ? { ...s, level: p.level } : s;
}

export async function savePermission(id: string, p: { level: string | null; blocked: boolean; note: string | null }, by: string) {
  await (await import("./db/permissions.ts")).writePermissionDb(id, p, by);
  revalidateTag(PERMISSIONS_TAG);
}
