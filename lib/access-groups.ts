// Allied groups shown in Membri e accessi (8/12/2026). No server code here: the admin page uses it too.
import { PARTICIPANT_ROLES } from "./dcs.ts";

/** Allied groups from the most specific to the most generic: the first one a guest
 *  has is the one shown, the others go in "+N". "Alleati" is always last. Until the
 *  Gruppi alleati section can reorder them, the order is this one. */
export const GROUP_ORDER = ["1067424482890891344", "1245443080304463935", "978796436630159360"];
const NAMES = Object.fromEntries(PARTICIPANT_ROLES.map(([id, it, en]) => [id, { it, en }]));
export const groupName = (id: string, lang = "it") => NAMES[id]?.[lang === "en" ? "en" : "it"] ?? id;

/** A guest's groups, in the order above. */
export const groupsOf = (roles: string[] = []) => GROUP_ORDER.filter((g) => roles.includes(g));

