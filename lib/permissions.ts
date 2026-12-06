// Overrides of the Discord level made in the admin panel (lib/db/permissions.ts),
// applied to every signed-in request. Cached two minutes; a save refreshes at once.
import { unstable_cache, revalidateTag } from "next/cache";
import { dbReady } from "./db/index.ts";
import type { Permission } from "./db/permissions.ts";
import type { Session } from "./session.ts";

export const LEVELS = ["officer", "warrant", "aggressor", "cadet", "guest"];
// Super admin (Tommy, 6/12/2026): above the officers. Only a super admin changes
// levels by hand, and nobody can block or change a super admin. Discord ids,
// comma-separated, in SUPER_ADMINS; ienatom by default.
export const superAdmins = () => (process.env.SUPER_ADMINS || "695641692111503461").split(",").map((x) => x.trim()).filter(Boolean);
export const isSuper = (id: string) => superAdmins().includes(id);
export const PERMISSIONS_TAG = "permissions";

async function read(): Promise<Record<string, Permission>> {
  if (!dbReady()) return {};
  return (await import("./db/permissions.ts")).readPermissionsDb();
}
export const permissions = unstable_cache(read, ["permissions"], { revalidate: 120, tags: [PERMISSIONS_TAG] });

/** The session as the admins set it: other level, or none at all if blocked. */
export async function applyPermissions(s: Session): Promise<Session | null> {
  let p: Permission | undefined;
  try { p = (await permissions())[s.id]; } catch { return s; }   // database down: Discord decides
  if (!p) return s;
  if (p.blocked) return null;
  return p.level && LEVELS.includes(p.level) ? { ...s, level: p.level } : s;
}

export async function savePermission(id: string, p: { level: string | null; blocked: boolean; note: string | null }, by: string) {
  await (await import("./db/permissions.ts")).writePermissionDb(id, p, by);
  revalidateTag(PERMISSIONS_TAG);
}
