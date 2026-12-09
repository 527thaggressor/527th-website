// Who confirms a change of level or block (Tommy, 6/12/2026; officers via Oberkommando since 9/12/2026). Pure rules,
// no database: used by lib/role-requests.ts and the tests.

export type Via = "direct" | "mail" | "discord";
export type Change = { level: string | null; blocked: boolean; note: string | null };

// Super admin: above the officers, skips the confirmations, and nobody can
// block or change a super admin. Discord ids, comma-separated, in
// SUPER_ADMINS (Tommy, 9/12/2026: him). The requests stay as for any officer, but a super
// admin can confirm his own (lib/role-requests.ts, lib/admin-rights.ts canConfirm).
export const superAdmins = () => (process.env.SUPER_ADMINS ?? "").split(",").map((x) => x.trim()).filter(Boolean);
export const isSuper = (id: string) => superAdmins().includes(id);

/**
 * How a change may be made. `discord` is the target's level from the Discord
 * roles, `before` the current hand-made override. Errors: "super" (nobody
 * touches a super admin), "above" (a warrant on a warrant or officer),
 * "level" (warrants don't change levels).
 */
export function policy(actor: { id: string; level: string }, target: string, discord: string | undefined, before: { level: string | null; blocked: boolean } | undefined, next: Change): Via | "super" | "above" | "level" {
  if (isSuper(target)) return "super";
  if (isSuper(actor.id)) actor = { ...actor, level: "officer" };
  const from = before?.level ?? discord ?? null, to = next.level ?? discord ?? null;
  const levelChange = from !== to, blockChange = next.blocked !== !!before?.blocked;
  if (actor.level !== "officer") {
    // Warrants act only on who is below them (Tommy, 8/12/2026): block and unblock, and let
    // someone without a role in as guest (Membri e accessi > Respinti). Levels stay with the officers.
    if (from === "officer" || from === "warrant") return "above";
    const letIn = from === null && next.level === "guest" && !before?.level;
    if (!letIn && (levelChange || (next.level ?? null) !== (before?.level ?? null))) return "level";
    return "direct";
  }
  // Officers and warrants: another officer confirms (request in Oberkommando).
  // The 527 mailbox was the way for officers until 9/12/2026 (Tommy): "mail" stays as a type for old rows.
  if ((levelChange && (from === "officer" || to === "officer")) || (blockChange && from === "officer")) return "discord";
  if (levelChange && (from === "warrant" || to === "warrant")) return "discord";
  return "direct";
}

