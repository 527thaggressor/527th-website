import { loadSheet, SHEET_ID } from "../sheet.ts";
import type { SheetPilot } from "../awards.ts";
import { now, probe, type Connector } from "./types.ts";

// Google Sheet "Presenze": pilots, modex, attendance, medals, city, motto.
// Public CSV export, no key needed. Until the admin editor is ready the sheet
// is the reference; then the database leads and the sheet becomes a backup.
export const sheet: Connector<SheetPilot> = {
  id: "sheet", label: "Google Sheet Presenze", kind: "data", env: [], optional: ["MEDALS_SHEET_ID", "MEDALS_SHEET_GID"],
  fallback: "Copia del foglio salvata nel codice (lib/awards-snapshot.ts)",
  en: { label: "Attendance Google Sheet", fallback: "Copy of the sheet kept in the code (lib/awards-snapshot.ts)" }, table: "pilots",
  async pull() {
    const { pilots, live } = await loadSheet();
    return { records: pilots, live, at: now(), error: live ? undefined : "foglio non raggiungibile: usata la copia" };
  },
  check: () => probe(async () => {
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const rows = (await r.text()).split("\n").length;
    return `${rows} righe`;
  }),
};
