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
// Only people: no GROUNDED section (Tommy 7/12/2026: not brought over) and none of
// the notes under the table (LAST UPDATE, dates).
export const realPilots = (ps: SheetPilot[]) => ps.filter((p) => !p.grounded && /[a-z]/i.test(p.name) && !/update/i.test(p.name) && (p.since || p.attendance.squadron || p.attendance.jatf || p.awards.length > 1));

export async function readSourceSheet(): Promise<{ pilots: SheetPilot[]; days: boolean }> {
  const why: string[] = [];
  if (!SHEET_ID) why.push("manca MEDALS_SHEET_ID su Vercel");
  else if (!process.env.GOOGLE_SA_EMAIL || !process.env.GOOGLE_SA_KEY) why.push("API Google: manca il service account (GOOGLE_SA_EMAIL/GOOGLE_SA_KEY)");
  else {
    try {
      const t = await googleToken("https://www.googleapis.com/auth/spreadsheets.readonly");
      const get = async (q: Record<string, string>) => {
        const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(SHEET_TAB)}?${new URLSearchParams(q)}`, { headers: { Authorization: `Bearer ${t}` }, signal: AbortSignal.timeout(20000) });
        if (r.ok) return ((await r.json()) as { values?: unknown[][] }).values ?? [];
        const j = (await r.json().catch(() => null)) as { error?: { status?: string; message?: string } } | null;
        const st = j?.error?.status ?? String(r.status), msg = j?.error?.message ?? "";
        why.push(st === "PERMISSION_DENIED" && /has not been used|is disabled/i.test(msg) ? "API Google: la Google Sheets API non è attiva nel progetto del service account"
          : st === "PERMISSION_DENIED" ? "API Google: il foglio non è condiviso con il service account"
          : st === "NOT_FOUND" ? "API Google: foglio non trovato (MEDALS_SHEET_ID giusto?)" : `API Google: ${st} ${msg}`.slice(0, 200));
        return null;
      };
      // Text as shown (modex 025 stays 025), and the dates as serials to get the day.
      const shown = await get({ valueRenderOption: "FORMATTED_VALUE" });
      const raw = shown && (await get({ valueRenderOption: "UNFORMATTED_VALUE", dateTimeRenderOption: "SERIAL_NUMBER" }));
      if (shown && raw) {
        const pilots = gridToPilots(shown, raw);
        if (pilots.length) return { pilots, days: true };
        why.push(`API Google: nessun pilota nella scheda «${SHEET_TAB}»`);
      }
    } catch (e) { why.push(`API Google: ${String((e as Error)?.message ?? e).slice(0, 160)}`); }
  }
  const s = SHEET_ID ? await fetchSheet() : null;
  if (s && realPilots(s.pilots).length) return { pilots: realPilots(s.pilots), days: false };
  if (SHEET_ID) why.push("link pubblico (CSV): il foglio non è aperto a «chiunque abbia il link»");
  throw new Error(`Foglio Presenze non raggiungibile. ${why.join(" · ")}`);
}
