// Reads the Presenze sheet once, to move it into the database (Pannello admin >
// Presenze e medaglie > Importa). Through the Sheets API with the service account
// the "Membro da" cells come with the day (the formulas count whole months from
// it); without the service account the CSV export gives only month and year.
import { parseSheet, type SheetPilot } from "./awards.ts";
import { googleToken } from "./gdrive.ts";
import { fetchSheet, SHEET_ID, SHEET_TAB } from "./sheet.ts";

const pad = (n: number) => String(n).padStart(2, "0");
/** A Sheets/Excel date serial (days from 30/12/1899) as "dd/mm/yyyy". */
export const serialDate = (n: number) => { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 864e5); return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; };

/** A grid read with raw values (numbers, date serials) turned into what parseSheet expects. */
export function gridToPilots(grid: unknown[][], dates?: unknown[][]): SheetPilot[] {
  const rows = grid.map((r) => (r ?? []).map((v) => (v == null ? "" : String(v).replace(/^(\d+)\.0+$/, "$1"))));
  const sub = rows.findIndex((r) => r.some((c) => /^membro/i.test(c.trim())));
  if (sub >= 0) {
    const col = rows[sub].findIndex((c) => /^membro/i.test(c.trim()));
    const mx = rows[sub].findIndex((c) => /^(id|modex)$/i.test(c.trim()));
    rows.slice(sub + 1).forEach((r, i) => {
      const raw = dates ? String(dates[sub + 1 + i]?.[col] ?? "") : r[col] ?? "";
      if (/^\d{4,6}(\.\d+)?$/.test(raw)) r[col] = serialDate(Number(raw));
      // Modex are three digits: 25 read as a number is 025.
      if (mx >= 0 && /^\d{1,2}$/.test(r[mx] ?? "")) r[mx] = r[mx].padStart(3, "0");
    });
  }
  return realPilots(parseSheet(rows));
}

/** Drops the notes under the list ("LAST UPDATE", dates…): a pilot has a date or some attendance. */
export const realPilots = (ps: SheetPilot[]) => ps.filter((p) => p.since || p.attendance.squadron || p.attendance.jatf || p.awards.length > 1);

export async function readSourceSheet(): Promise<{ pilots: SheetPilot[]; days: boolean }> {
  if (SHEET_ID && process.env.GOOGLE_SA_EMAIL && process.env.GOOGLE_SA_KEY) {
    try {
      const t = await googleToken("https://www.googleapis.com/auth/spreadsheets.readonly");
      const get = async (q: Record<string, string>) => {
        const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(SHEET_TAB)}?${new URLSearchParams(q)}`, { headers: { Authorization: `Bearer ${t}` }, signal: AbortSignal.timeout(20000) });
        return r.ok ? ((await r.json()) as { values?: unknown[][] }).values ?? [] : null;
      };
      // Text as shown (modex 025 stays 025), and the dates as serials to get the day.
      const [shown, raw] = await Promise.all([get({ valueRenderOption: "FORMATTED_VALUE" }), get({ valueRenderOption: "UNFORMATTED_VALUE", dateTimeRenderOption: "SERIAL_NUMBER" })]);
      if (shown && raw) {
        const pilots = gridToPilots(shown, raw);
        if (pilots.length) return { pilots, days: true };
      }
    } catch { /* fall back to the CSV */ }
  }
  const s = await fetchSheet();
  if (!s) throw new Error("Foglio Presenze non raggiungibile");
  return { pilots: realPilots(s.pilots), days: false };
}
