// Who sees what in the Pannello admin (Tommy, 8/12/2026). Officers: everything. Warrant
// officers are moderators: they handle the day to day, only on who is below them
// (aggressor, cadets, guests), and what can't be undone or touches everyone goes to an
// officer as a request (lib/admin-requests.ts). Every change ends in the Registro.
// Pure rules, no database: used by the panel, the APIs and the tests.
import { isSuper } from "./role-policy.ts";

export const PANEL = ["officer", "warrant"];
export const SECTIONS = ["statistiche", "membri", "alleati", "file", "gestione", "permessi", "moduli", "presenze", "debrief", "tacview", "parametri", "dati", "media", "gulag", "integrazioni", "sicurezza", "registro", "testing"] as const;
export type Section = (typeof SECTIONS)[number];
// The panel's bar (Tommy 21/12/2026, revisione del sito 14-16): 11 sections on one line. The rights
// above stay as they are: "membri" also holds Permessi, Moduli dei membri and Sicurezza, "dati" the
// Registro dei Tacview; each part is shown only to who has its right.
export const NAV = ["statistiche", "membri", "alleati", "presenze", "debrief", "parametri", "dati", "gulag", "integrazioni", "registro", "testing"] as const;
export type NavSection = (typeof NAV)[number];
/** Old addresses (#permessi, #tacview…) and where they are now. */
export const NAV_ALIAS: Record<string, NavSection> = { permessi: "membri", moduli: "membri", sicurezza: "membri", tacview: "dati", file: "statistiche", gestione: "statistiche", media: "statistiche" };

// Sections a warrant sees. "integrazioni" read only (check and report a fault).
const WARRANT: Section[] = ["statistiche", "membri", "file", "gestione", "permessi", "moduli", "presenze", "debrief", "tacview", "parametri", "media", "gulag", "integrazioni", "registro"];

export const canPanel = (level: string | undefined) => !!level && PANEL.includes(level);
export function canSection(level: string | undefined, s: Section): boolean {
  if (level === "officer") return s !== "testing";   // testing: LAB_USERS only, checked apart
  if (level === "warrant") return WARRANT.includes(s);
  return false;
}
export const isOfficer = (level: string | undefined) => level === "officer";

const RANK: Record<string, number> = { officer: 4, warrant: 3, aggressor: 2, cadet: 1, guest: 0 };
/** A warrant acts only on who is below them; an officer on anyone (the super admin rules stay in role-policy). */
export function canActOn(actor: string, target: string | null | undefined): boolean {
  if (actor === "officer") return true;
  if (actor !== "warrant") return false;
  return !target || (RANK[target] ?? 0) < RANK.warrant;
}

/**
 * Who confirms a request (Tommy, 8/12/2026): one made by a warrant or an officer is
 * confirmed by an officer other than who asked; nobody confirms their own.
 */
// A super admin (env SUPER_ADMINS) also confirms his own requests (Tommy, 9/12/2026).
export const canConfirm = (who: { id: string; level: string }, req: { byId: string }) => who.level === "officer" && (who.id !== req.byId || isSuper(who.id));
