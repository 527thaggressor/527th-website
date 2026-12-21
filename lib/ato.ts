// The ATO line of a seat, USMTF style (Tommy 16/12/2026: shown in the "Iscrizione confermata"
// popup and in the Discord DM). Sets separated by "/", each set ends with "//", "-" = no data.
// Source of the format: AFIT, "Air Tasking Order" (scholar.afit.edu, article 2172, fig. 2).
// IFF (Tommy 16/12): Mode 1 (from the task), Mode 3/A (the squawk), Mode 4 on. Mode 2 is never in an ATO.
import type { OpData, OpFlight } from "./ops.ts";
import { TASKS, flightName } from "./ops.ts";
import { squawks, modes1, seatSquawk } from "./squawk.ts";

const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const pad = (n: number) => String(n).padStart(2, "0");
/** "171800ZDEC2026" (with the year) or "172000ZDEC" (without). */
export function dtg(ms: number, year = true) {
  const d = new Date(ms);
  return `${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}Z${MON[d.getUTCMonth()]}${year ? d.getUTCFullYear() : ""}`;
}
const up = (s: string) => s.replace(/[\/\n\r]+/g, " ").trim().toUpperCase() || "-";
const tight = (s: string) => s.replace(/[^A-Za-z0-9]/g, "").toUpperCase();

export type AtoInput = {
  oper: string;            // operation or event name
  day?: number;            // campaign day
  unit: string;            // our squadron
  start: number; end: number;
  pack?: string;           // package name
  callsign: string;        // "Enfield 1"
  slot: number;            // 0 = lead
  aircraft: string; size: number; task: string;
  mode1?: string; squawk?: string;
};
export function atoLines(a: AtoInput): string[] {
  const cs = `${tight(a.callsign)}${a.slot + 1}`;              // ENFIELD11
  const initials = up(a.oper).split(/\s+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).join("").slice(0, 3) || "MSN";
  const msn = `${initials}${a.squawk || pad(a.slot + 1)}`;
  const iff = [a.mode1 ? `1:${a.mode1}` : "", a.squawk ? `3:${a.squawk}` : "", "4:ON"].filter(Boolean).join("/");
  return [
    `OPER/${up(a.oper)}//`,
    `MSGID/ATO/${up(a.unit)}/${a.day ? `DAY${a.day}` : "-"}/${MON[new Date(a.start).getUTCMonth()]}//`,
    `PERIOD/FROM:${dtg(a.start)}/TO:${dtg(a.end)}//`,
    `TASKUNIT/${up(a.unit)}/-//`,
    `AMSNDAT/N/${msn}/-/${a.pack ? up(a.pack) : "-"}/${cs}/${up(a.task)}/-/-/DEPLOC:-/${dtg(a.start, false)}/ARRLOC:-/${dtg(a.end, false)}//`,
    `MSNACFT/${a.size}/ACTYP:${tight(a.aircraft)}/${cs}/-/-/${iff}//`,
  ];
}

// ——— one seat of an event, with everything the popup and the DM show ———

export type SeatInfo = {
  flight: string;             // "Enfield 1-1"
  lead: boolean;
  aircraft: string; task: string; task2?: string; objective?: string;
  pack?: string; mc?: string; mcMe: boolean;
  squawk?: string; mode1?: string;
  lines: string[];            // the ATO line
};
type OpenFl = { key: string; name: string; number: number; aircraft: string; task: string; task2?: string; size: number; coal?: string; objective?: string; pack?: string };
export const UNIT = "527th Aggressor Sqn";
/** The seat `slot` of flight `key` (fixed or opened); null for support roles and unknown keys. */
export function seatInfo(ev: { title: string; date: string; op?: OpData }, opened: OpenFl[], key: string, slot: number): SeatInfo | null {
  const op = ev.op; if (!op) return null;
  const fx = op.fixed.find((f) => f.id === key) as OpFlight | undefined;
  const o = fx ? undefined : opened.find((f) => f.key === key);
  const f = fx ?? (o && { id: o.key, coal: (o.coal === "red" ? "red" : "blue") as "blue" | "red", aircraft: o.aircraft, name: o.name, number: o.number, size: o.size, task: o.task, task2: o.task2, objective: o.objective, pack: o.pack });
  if (!f) return null;
  const packs = op.packs ?? [];
  const pack = f.pack ? packs.find((p) => p.id === f.pack) : undefined;
  const sq = squawks(op, opened.map((x) => ({ key: x.key, coal: x.coal, pack: x.pack })));
  const m1 = modes1(op, opened.map((x) => ({ key: x.key, task: x.task })), (t) => TASKS.some((x) => x.id.toLowerCase() === t.trim().toLowerCase()))[f.id];
  const squawk = seatSquawk(sq, f.id, slot) || undefined;
  const mcFl = pack?.mc ? op.fixed.find((x) => x.id === pack.mc) : undefined;
  const label = `${flightName(f)}-${slot + 1}`;
  const start = Date.parse(ev.date), end = start + (op.hours ?? 2) * 3600_000;
  const oper = op.campaign?.name ?? ev.title;
  return {
    flight: label, lead: slot === 0, aircraft: f.aircraft, task: f.task, task2: (f as OpFlight).task2, objective: f.objective,
    pack: pack?.name, mc: mcFl ? `${flightName(mcFl)}-1` : undefined, mcMe: !!mcFl && mcFl.id === f.id && slot === 0,
    squawk, mode1: m1,
    lines: atoLines({ oper, day: op.campaign?.day, unit: UNIT, start, end, pack: pack?.name, callsign: flightName(f), slot, aircraft: f.aircraft, size: f.size, task: f.task, mode1: m1, squawk }),
  };
}
