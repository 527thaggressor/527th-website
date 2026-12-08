"use client";
// The landing debrief, as the approved preview greenie-board v3 (Tommy 8/12/2026):
// grade with the LSO calls in plain words, the pattern seen from above against the standard
// one (Case I) or the approach from 10 nm (Case III), the height along the pattern, the
// standard of every section with the LSO call, and the groove point by point (glideslope,
// lineup, AoA, ramp and wires) with the groove entry (NATOPS: wings level on final) and how
// many seconds before the touchdown it was. The distance shown is selectable, 10 nm to 1 nm.
import { useId, useState } from "react";
import { acName } from "@/lib/flight-log";
import type { Grade, Pass } from "@/lib/tacstats";
import { lsoTranslate } from "@/lib/tacstats";
import { GRADE_STYLE, GRADES, gradeLabel } from "@/lib/greenie";
import { withDefaults, range, num, type Params } from "@/lib/stats-params";
import { GSquare } from "./Greenie";
import { LsoCalls } from "./LsoCode";

const NM = 1852, FT = 3.28084;
type Sec = "X" | "IM" | "IC" | "AR";
const SECS: Sec[] = ["X", "IM", "IC", "AR"];
const SEC_D: Record<Sec, number> = { X: 0.75 * NM, IM: 0.5 * NM, IC: 0.25 * NM, AR: 60 };
const C = { ok: "#6fd897", warn: "#e3b53b", bad: "#ec1b30", grid: "#33353b", mute: "#8b8d94", line: "#fff", std: "#1d8f4a" };

/** A Ford-class carrier seen from above, monochrome: hull, island, landing area and wires.
 * Ship coordinates in metres (x to starboard, y forward from the stern), turned into the landing
 * frame (x to the right of the final course, y along it, ramp at 0,0) by the angled-deck angle. */
// Hull and island traced from the US Navy overhead photo of USS Gerald R. Ford (CVN-78), 19 March 2023
// (public domain, Wikimedia Commons), scaled to the 333 m flight deck.
const HULL: [number, number][] = [[-26, 0], [-21.8, 0], [-21.5, 0.9], [-15.2, 0.9], [-14.6, 0], [20, 0], [20.6, 3], [26.3, 3], [26.6, 5.7], [38.5, 6.6], [38.5, 9.9], [39.7, 11.1], [39.7, 16.1], [36.4, 16.4], [35.5, 43.6], [36.4, 43.9], [36.4, 52.6], [38.8, 54.7], [39.1, 59.4], [41.5, 59.7], [41.5, 62.4], [36.7, 62.7], [36.4, 89.6], [34.6, 91.1], [34.6, 112.3], [40.3, 114.1], [39.7, 124.5], [37, 124.8], [36.4, 138.3], [39.4, 138.6], [39.4, 141.3], [36.7, 141.6], [36.7, 148.4], [39.1, 148.7], [39.1, 159.5], [37.3, 159.8], [37.3, 166.4], [40.9, 167.2], [40.9, 170.2], [43, 170.8], [43, 175.3], [34.9, 175.6], [35.5, 195.9], [40.9, 196.2], [40.9, 205.2], [39.1, 206.4], [39.1, 216.2], [40.3, 218], [41.8, 218], [41.8, 221.6], [38.8, 221.9], [39.1, 230.6], [35.5, 230.9], [35.5, 237.1], [34, 237.1], [30.2, 242.8], [27.8, 243.7], [25.1, 248.5], [25.1, 254.2], [32.6, 254.5], [32.6, 257.1], [27.2, 257.4], [26.9, 263.1], [23.9, 269.1], [22.1, 269.1], [17.9, 273.9], [17.9, 281], [20.3, 281.3], [20.3, 288.8], [17, 291.2], [17, 298.1], [18.8, 299.3], [18.5, 308.2], [15.5, 308.5], [14.3, 318.4], [15.2, 329.4], [12.8, 330.6], [12.2, 332.7], [-11.1, 331.2], [-14.9, 327.3], [-15.8, 322.2], [-14.9, 311.2], [-15.5, 305.5], [-17.3, 304.6], [-18.2, 275.1], [-20.6, 272.4], [-24.2, 272.4], [-24.2, 265.8], [-21.5, 265.5], [-21.5, 261], [-20.3, 260.7], [-20.3, 251.8], [-30.5, 237.4], [-34.9, 237.1], [-34.9, 230.9], [-38.8, 224.9], [-40.9, 224.3], [-40.6, 211.1], [-40.9, 207.3], [-42.1, 207], [-40.9, 190.2], [-42.7, 176.2], [-37.3, 175.9], [-37.3, 170.5], [-39.7, 170.2], [-40.6, 168.7], [-42.4, 146.3], [-36.4, 145.4], [-36.4, 139.2], [-37.3, 138], [-39.4, 138], [-39.4, 127.2], [-40.9, 123.6], [-39.7, 108.7], [-41.2, 108.4], [-41.2, 104.5], [-43, 103.3], [-41.8, 94.4], [-39.7, 92.3], [-39.7, 86.6], [-40.6, 84.2], [-41.8, 83.9], [-41.8, 78.5], [-42.7, 78.2], [-42.7, 75], [-39.7, 74.7], [-39.7, 66.3], [-41.8, 65.1], [-42.4, 56.1], [-39.7, 55.8], [-39.7, 49.3], [-41.8, 48.7], [-41.8, 46], [-38.5, 45.7], [-38.5, 37.9], [-40.3, 36.7], [-40.6, 29.3], [-33.4, 29], [-33.4, 17.3], [-36.7, 17], [-37.6, 11.6], [-42.7, 11.6], [-43, 5.4], [-40, 5.4], [-38.2, 6.3], [-37.9, 7.8], [-26, 6.6]];
const ISLAND: [number, number][] = [[16.4, 66.3], [11.1, 76.2], [11.1, 89.6], [31.4, 90.2], [31.4, 66.3]];
const RAMP_X = 3;
function toLanding([x, y]: [number, number], a: number): [number, number] {
  const r = (a * Math.PI) / 180, dx = x - RAMP_X;
  return [dx * Math.cos(r) + y * Math.sin(r), -dx * Math.sin(r) + y * Math.cos(r)];
}
export function Ship({ to, angled, wires, wire }: { to: (x: number, y: number) => [number, number]; angled: number; wires: number[]; wire?: number }) {
  const pt = (p: [number, number]) => to(...toLanding(p, angled)).join(",");
  const L = (x: number, y: number) => to(x, y).join(",");
  const len = 205, half = 12;
  return (
    <g aria-hidden>
      <polygon points={HULL.map(pt).join(" ")} fill="#5a5e67" strokeLinejoin="round" />
      <polygon points={`${L(-half, 0)} ${L(-half, len)} ${L(half, len)} ${L(half, 0)}`} fill="none" stroke="#e8e8e8" strokeWidth={0.9} />
      <polyline points={`${L(0, 4)} ${L(0, len)}`} stroke="#e8e8e8" strokeWidth={0.7} strokeDasharray="3 3" />
      {wires.map((w, i) => <polyline key={i} points={`${L(-half + 2, w)} ${L(half - 2, w)}`} stroke={wire === i + 1 ? C.ok : "#e8e8e8"} strokeWidth={wire === i + 1 ? 1.6 : 0.9} />)}
      <polygon points={ISLAND.map(pt).join(" ")} fill="#b9bdc5" />
    </g>
  );
}

/** The calls of one section in an LSO comment: [code, level 1 = a little, 2 = a lot]. */
function calls(comment: string | undefined, sec: Sec): [string, number][] {
  return (comment ?? "").split(" ").flatMap((p) => { const m = /^([(_])(HI|LO|LUL|LUR|F|SLO)[)_](X|IM|IC|AR)$/.exec(p); return m && m[3] === sec ? [[m[2], m[1] === "(" ? 1 : 2] as [string, number]] : []; });
}
const callText = (c: [string, number][], sec: Sec) => c.map(([k, l]) => (l === 1 ? `(${k})` : `_${k}_`) + sec).join(" ");

export function PassDebrief({ pass, params, lang, canEdit, onClose, onSave }: { pass: Pass; params?: Params; lang: string; canEdit?: boolean; onClose: () => void; onSave?: (u: Partial<Pass>) => Promise<void> }) {
  const en = lang === "en";
  const P = withDefaults(params);
  const [edit, setEdit] = useState<Partial<Pass> | null>(null);
  const [busy, setBusy] = useState(false);
  const glide = num(P, "glide"), [w1, w4] = range(P, "wires"), gsTol = range(P, "gsTol"), luTol = range(P, "luTol"), aoa = num(P, "aoa"), [gLo, gHi] = range(P, "groove");
  const touch = (w1 + w4) / 2;
  const L = en
    ? { title: "Carrier landing", trap: "trap", bolter: "bolter", wo: "wave-off", wire: "wire", pts: "points", grade: "Grade", autoT: "calculated from the Tacview", lsoT: "confirmed by the LSO", by: "by", pattern: "Pattern", flight: "Mission", acShip: "Aircraft · ship", groove: "Groove", confirm: "✓ Confirm grade", edit: "✎ Correct", save: "Save", cancel: "Cancel", close: "Close", comment: "LSO comment", shitHot: "Shit hot break", night: "night", day: "day", legend: "In brackets = a little; plain = a lot; underlined = very much.", top: "Pattern · seen from above", topD: "green = standard Case I pattern (with its tolerance band) · white = your flight · ship enlarged ×3", alt: "Height along the pattern", altD: "height (ft) · green boxes = standard height at each point", c3: "Case III · from the marshal to the deck, seen from the side", c3D: "green = standard Case III: marshal, commence at 4,000 ft/min, platform at 5,000 ft, 2,000 ft/min, dirty-up at 10 nm, glideslope from 3 nm · white = your flight", c3top: "Case III · seen from above", stdT: "Standard by section", sec: "Section", std: "Standard", you: "Your flight", call: "LSO call", res: "Section", stdNote: "Standards from the P-1211 / NATOPS, tuned by our LSO in Standard and parameters.", gT: "The groove, point by point", gD: "glideslope, lineup, attitude, ramp and wires", dist: "Distance", gs: "Glideslope · side view", lu: "Lineup · seen from above", aoaT: "Attitude (AoA)", ramp: "Ramp and wires", entry: "groove entry", before: "before the touchdown", ideal: "ideal", noAoa: "This Tacview has no AoA (DCS doesn't always write it).", rampIdeal: "ideal over the ramp", hook: "over the ramp", left: "left", right: "right", noData: "No data at this distance.", circuit: "PATTERN", grooveH: "GROOVE", case3: "CASE III" }
    : { title: "Appontaggio", trap: "appontato", bolter: "bolter", wo: "wave-off", wire: "cavo", pts: "punti", grade: "Voto", autoT: "calcolato dal Tacview", lsoT: "confermato dall'LSO", by: "di", pattern: "Circuito", flight: "Missione", acShip: "Velivolo · nave", groove: "Groove", confirm: "✓ Conferma voto", edit: "✎ Correggi", save: "Salva", cancel: "Annulla", close: "Chiudi", comment: "Commento LSO", shitHot: "Shit hot break", night: "notte", day: "giorno", legend: "Tra parentesi = un po'; senza = molto; sottolineato = moltissimo.", top: "Circuito · vista dall'alto", topD: "verde = circuito standard Case I (con la fascia di tolleranza) · bianco = il tuo volo · nave ingrandita ×3", alt: "Quota lungo il circuito", altD: "quota (ft) · riquadri verdi = quota standard di ogni punto", c3: "Case III · dal marshal all'appontaggio, vista di lato", c3D: "verde = Case III standard: marshal, commence a 4.000 ft/min, platform a 5.000 ft, 2.000 ft/min, dirty-up a 10 nm, planata da 3 nm · bianco = il tuo volo", c3top: "Case III · vista dall'alto", stdT: "Standard per sezione", sec: "Sezione", std: "Standard", you: "Il tuo volo", call: "Chiamata LSO", res: "Sezione", stdNote: "Standard dal P-1211 / NATOPS, tarati dal nostro LSO in Standard e parametri.", gT: "Il groove, punto per punto", gD: "planata, allineamento, assetto, rampa e cavi", dist: "Distanza", gs: "Planata · vista di lato", lu: "Allineamento · vista dall'alto", aoaT: "Assetto (AoA)", ramp: "Rampa e cavi", entry: "inizio groove", before: "prima dell'appontaggio", ideal: "ideale", noAoa: "Questo Tacview non ha l'AoA (DCS non sempre lo scrive).", rampIdeal: "ideale sopra la rampa", hook: "sopra la rampa", left: "sinistra", right: "destra", noData: "Nessun dato a questa distanza.", circuit: "CIRCUITO", grooveH: "GROOVE", case3: "CASE III" };
  const SN: Record<Sec, string> = en ? { X: "X · start", IM: "IM · middle", IC: "IC · in close", AR: "AR · at the ramp" } : { X: "X · inizio", IM: "IM · a metà", IC: "IC · vicino", AR: "AR · rampa" };
  const st = GRADE_STYLE[pass.grade];
  const res = pass.result === "trap" ? L.trap : pass.result === "bolter" ? L.bolter : L.wo;
  const bullets = pass.comment ? lsoTranslate(pass.comment, en ? "en" : "it").split(", ").filter(Boolean) : [];
  const date = new Date(pass.at).toLocaleDateString(en ? "en-GB" : "it-IT", { day: "numeric", month: "numeric" });

  // ---- Standard table.
  type Row = { k: string; std: string; v?: string; call?: string; lvl: number | null };
  const pat = pass.pattern;
  const lvl = (v: number | undefined, lo: number, hi: number, slack: number) => (v === undefined ? null : v >= lo && v <= hi ? 0 : v >= lo - slack && v <= hi + slack ? 1 : 2);
  const circ: Row[] = [];
  // Case III: the whole approach in time order, from the marshal stack to the deck, and its phases.
  const app3 = pass.case === 3 ? [...(pass.far ?? []), ...(pass.pre ?? []), ...pass.prof] : [];
  const ph = (() => {
    if (app3.length < 5) return null;
    const zs = app3.slice(0, Math.max(3, Math.floor(app3.length * 0.15))).map((p) => p[1]).sort((a, b) => a - b);
    const zHold = zs[Math.floor(zs.length / 2)];
    let com = -1; for (let i = 0; i < app3.length; i++) if (app3[i][1] >= zHold - 400) com = i;
    const holding = zHold > num(P, "platform") + 500 && com > 2;
    const from = holding ? com : 0;
    const find = (f: (p: [number, number, number]) => boolean) => { const i = app3.findIndex((p, j) => j > from && f(p)); return i < 0 ? undefined : i; };
    return { zHold, holding, com: holding ? com : undefined, hold: holding ? app3.slice(0, com + 1).reduce((bi, x, i, arr) => (x[0] < arr[bi][0] ? i : bi), 0) : undefined,
      plat: holding ? find((p) => p[1] <= num(P, "platform") + 150) : undefined, dirty: find((p) => -p[0] <= 10 * NM && -p[0] > 9 * NM), icp: find((p) => -p[0] <= num(P, "intercept") * NM && -p[0] > (num(P, "intercept") - 0.6) * NM) };
  })();
  if (pass.case === 1) {
    const b = num(P, "break"), d = num(P, "downwind"), n = num(P, "ninety"), [aLo, aHi] = range(P, "abeam"), [fLo, fHi] = range(P, "fortyfive");
    circ.push({ k: "Break", std: `${b} ft · ${en ? "over or past the ship" : "sopra o oltre la nave"}`, v: pat.break !== undefined ? `${pat.break} ft` : undefined, lvl: lvl(pat.break, b - 50, b + 50, 100) });
    circ.push({ k: en ? "Downwind" : "Sottovento", std: `${d} ft · ${en ? "gear and flaps down" : "carrello e flap giù"}`, v: pat.downwind !== undefined ? `${pat.downwind} ft` : undefined, lvl: lvl(pat.downwind, d - 50, d + 50, 100) });
    circ.push({ k: "Abeam", std: `${aLo}–${aHi} nm ${en ? "from the ship" : "dalla nave"}`, v: pat.abeam !== undefined ? `${pat.abeam} nm` : undefined, call: pat.abeam !== undefined && (pat.abeam > aHi || pat.abeam < aLo) ? (pat.abeam > aHi ? "(WIDE)AB" : "(NRW)AB") : undefined, lvl: lvl(pat.abeam, aLo, aHi, 0.25) });
    circ.push({ k: "90°", std: `${n} ft`, v: pat.ninety !== undefined ? `${pat.ninety} ft` : undefined, lvl: lvl(pat.ninety, n - 50, n + 50, 100) });
    circ.push({ k: "45°", std: `${fLo}–${fHi} ft`, v: pat.fortyfive !== undefined ? `${pat.fortyfive} ft` : undefined, lvl: lvl(pat.fortyfive, fLo, fHi, 75) });
  } else {
    const A = ph?.holding ? Math.round(ph.zHold / 1000) : undefined;
    const dAt = (i: number | undefined) => (i === undefined ? undefined : -app3[i][0] / NM);
    const hd = ph?.hold !== undefined ? Math.max(...app3.slice(0, (ph.com ?? 0) + 1).map(([y]) => -y)) / NM : undefined;
    circ.push({ k: "Marshal", std: en ? "angels A, A+15 nm behind the ship" : "angels A, a A+15 nm dietro la nave", v: A !== undefined ? `angels ${A} · ${dAt(ph?.com)?.toFixed(1)} nm` : undefined, lvl: A !== undefined && dAt(ph?.com) !== undefined ? lvl(dAt(ph?.com), A + 14, A + 16, 2) : null });
    circ.push({ k: "Commence", std: en ? "from the marshal fix · 250 kt · 4,000 ft/min" : "dal fix del marshal · 250 kt · 4.000 ft/min", v: ph?.com !== undefined ? `${dAt(ph.com)!.toFixed(1)} nm${hd ? "" : ""}` : undefined, lvl: null });
    circ.push({ k: "Platform", std: `${num(P, "platform")} ft · ${en ? "then 2,000 ft/min" : "poi 2.000 ft/min"}`, v: ph?.plat !== undefined ? `${dAt(ph.plat)!.toFixed(1)} nm` : undefined, lvl: null });
    circ.push({ k: "Dirty-up", std: `10 nm · ${num(P, "dirty")} ft`, v: ph?.dirty !== undefined ? `${app3[ph.dirty][1]} ft` : undefined, lvl: ph?.dirty !== undefined ? lvl(app3[ph.dirty][1], num(P, "dirty") - 100, num(P, "dirty") + 100, 200) : null });
    circ.push({ k: en ? "Glideslope intercept" : "Intercetto planata", std: `${num(P, "intercept")} nm · ${num(P, "dirty")} ft`, v: ph?.icp !== undefined ? `${app3[ph.icp][1]} ft` : undefined, lvl: ph?.icp !== undefined ? lvl(app3[ph.icp][1], num(P, "dirty") - 100, num(P, "dirty") + 100, 250) : null });
  }
  const grooveRows: Row[] = [];
  grooveRows.push({ k: L.groove, std: `${gLo}–${gHi} s ${en ? "from wings level on final" : "da ali livellate in finale"}`, v: pass.groove !== undefined ? `${pass.groove} s${pass.gin ? ` · ${(pass.gin / NM).toFixed(2)} nm` : ""}` : undefined, call: pass.groove !== undefined ? (pass.groove < gLo - 2 ? "(NESA)" : pass.groove > gHi + 3 ? "(LIG)" : undefined) : undefined, lvl: lvl(pass.groove, gLo, gHi, 3) });
  for (const k of SECS) {
    const v = pass.pts[k], c = calls(pass.comment, k);
    const you = v ? (k === "AR" ? `${(v.h ?? 0) > 0 ? "+" : ""}${v.h ?? 0} ft · ${Math.abs(v.s ?? 0)} m ${(v.s ?? 0) < 0 ? L.left : L.right}` : `${(glide + v.gs).toFixed(1)}° · ${v.lu > 0 ? "+" : ""}${v.lu.toFixed(1)}°`) + (v.aoa !== undefined ? ` · ${v.aoa}°` : "") : undefined;
    grooveRows.push({ k: SN[k], std: `${glide}° · ${en ? "on centreline" : "sull'asse"} · ${aoa}°`, v: you, call: c.length ? callText(c, k) : undefined, lvl: v ? Math.max(0, ...c.map(([, l]) => l)) : null });
  }
  grooveRows.push({ k: en ? "Ramp" : "Rampa", std: `${en ? "hook" : "gancio"} ≈ 14 ft ${L.hook}`, v: pass.ramp !== undefined ? `${pass.ramp} ft` : undefined, lvl: lvl(pass.ramp, 10, 20, 5) });
  grooveRows.push({ k: en ? "IW · wires" : "IW · cavi", std: en ? "wire 3 (of 4) · no bolter" : "cavo 3 (su 4) · niente bolter", v: pass.wire ? `${L.wire} ${pass.wire}` : pass.result === "trap" ? "—" : res, lvl: pass.result !== "trap" ? 2 : pass.wire === 3 ? 0 : pass.wire === 2 || pass.wire === 4 ? 1 : pass.wire === 1 ? 2 : null });
  const badge = (l: number | null) => (l === null ? <span className="meta">—</span> : <span className={`gsec l${l}`}>{l === 0 ? "✓" : l === 1 ? "(…)" : "✗"}</span>);
  const row = (r: Row) => <tr key={r.k}><td><b>{r.k}</b></td><td className="meta">{r.std}</td><td className={r.lvl === 1 ? "ev-warn" : r.lvl === 2 ? "ev-bad" : ""}>{r.v ?? "—"}</td><td>{r.call ? <LsoCalls text={r.call} lang={lang} /> : <span className="meta">—</span>}</td><td>{badge(r.lvl)}</td></tr>;

  // ---- Charts.
  const W = 900;
  // The groove and what came before it (the turn to final, the descent), in time order: the charts
  // draw it as far as it stays inside their box.
  const before = pass.pre?.length ? [...(pass.case === 3 ? (pass.far ?? []) : []), ...pass.pre] : (pass.far ?? []).filter((x) => x[0] < (pass.prof[0]?.[0] ?? 0));
  const prof = [...before, ...pass.prof];
  // The final approach only (the last stretch where the distance keeps shrinking): for the scales and the groove entry.
  let fs = prof.length - 1; while (fs > 0 && prof[fs - 1][0] <= prof[fs][0]) fs--;
  const finalSeg = prof.slice(fs);
  const maxAvail = Math.max(1, ...prof.map(([y]) => -y)) / NM;
  const OPTS = [10, 5, 3, 2, 1].filter((d) => d <= Math.ceil(maxAvail * 1.05) || d === 1);
  const [range0, setRange] = useState<number>(Math.min(1, OPTS[0]));
  const dmax = range0 * NM;
  const shown = finalSeg.filter(([y]) => -y <= dmax);
  const px = (y: number) => 40 + ((dmax + y) / dmax) * (W - 110);
  const cid = useId().replace(/:/g, "");
  const clip = (H: number) => <defs><clipPath id={`${cid}${H}`}><rect x={40} y={8} width={W - 40} height={H - 30} /></clipPath></defs>;   // ramp on the right, as the v3
  const marks = (H: number) => SECS.map((k) => SEC_D[k] <= dmax && <g key={k}><line x1={px(-SEC_D[k])} x2={px(-SEC_D[k])} y1={14} y2={H - 18} stroke={C.grid} strokeDasharray="3 4" /><text x={px(-SEC_D[k]) - 6} y={H - 4} fill={C.mute} fontSize="12">{k}</text></g>);
  const gin = pass.gin && pass.gin <= dmax ? pass.gin : undefined;
  const entryLabel = `${L.entry} · T-${pass.groove ?? "?"} s`;
  const entryCol = pass.groove !== undefined && pass.groove >= gLo && pass.groove <= gHi ? C.ok : C.warn;
  // Glideslope: height above (+) or below (−) the ideal glideslope, with the tolerance fans.
  const devFt = ([y, z]: [number, number, number]) => z - (Math.tan((glide * Math.PI) / 180) * (touch - y) * FT);
  const H1 = 230;
  const fanG = (deg: number, d: number) => Math.tan((deg * Math.PI) / 180) * d * FT;
  const gMax = Math.max(fanG(gsTol[1], dmax) * 1.25, ...shown.map((p) => Math.abs(devFt(p))) , 20);
  const gy = (v: number) => H1 / 2 - (v / gMax) * (H1 / 2 - 20);
  const fan = (f: (d: number) => number, yf: (v: number) => number, col: string, dash: string, key: string) => <g key={key}>{[1, -1].map((s) => <line key={s} x1={px(0)} y1={yf(0)} x2={px(-dmax)} y2={yf(s * f(dmax))} stroke={col} strokeDasharray={dash} />)}</g>;
  const entryY = (yf: (v: number) => number, val: (p: [number, number, number]) => number) => { if (!gin) return null; const p = finalSeg.reduce((a, x) => (Math.abs(x[0] + gin) < Math.abs(a[0] + gin) ? x : a), finalSeg[0]); return p ? <g><circle cx={px(-gin)} cy={yf(val(p))} r={5} fill={entryCol} /><text x={px(-gin)} y={yf(val(p)) - 10} fill={entryCol} fontSize="13" textAnchor="middle" fontWeight={600}>{entryLabel}</text></g> : null; };
  // Lineup.
  const luMax = Math.max(Math.tan((luTol[1] * Math.PI) / 180) * dmax * 1.25, ...shown.map(([, , x]) => Math.abs(x)), 10);
  const ly = (v: number) => H1 / 2 + (v / luMax) * (H1 / 2 - 20);
  // Ramp and wires: the last 160 m and the deck.
  const RW = W, RH = 200, rx = (y: number) => 60 + ((y + 160) / 280) * (RW - 90), ry = (z: number) => RH - 30 - (z / 60) * (RH - 50);
  const near = pass.prof.filter(([y]) => y >= -160);
  const wires = [0, 1, 2, 3].map((i) => w1 + ((w4 - w1) / 3) * i);
  // Pattern from above (Case I): the standard racetrack, scaled on the abeam standard.
  const tr = pass.track;
  const TH = 420, TW = 440;
  const ext = Math.max(2.6 * NM, ...tr.map(([x, y]) => Math.max(Math.abs(x) * 1.1, Math.abs(y)))) * 1.05;
  const tx = (x: number) => TW / 2 + 40 + (x / ext) * (TW / 2), ty = (y: number) => TH / 2 - (y / ext) * (TH / 2);
  const ab = ((range(P, "abeam")[0] + range(P, "abeam")[1]) / 2) * NM;
  const stdPath: [number, number][] = [];
  for (let y = -3 * NM; y <= 0.6 * NM; y += 200) stdPath.push([250, y]);
  for (let a = 0; a <= 180; a += 10) { const t = (a * Math.PI) / 180; stdPath.push([(250 - ab) / 2 + ((250 + ab) / 2) * Math.cos(t), 0.6 * NM + 0.35 * NM * Math.sin(t)]); }
  for (let y = 0.6 * NM; y >= -0.75 * NM; y -= 200) stdPath.push([-ab, y]);
  for (let a = 180; a <= 360; a += 10) { const t = (a * Math.PI) / 180; stdPath.push([-ab / 2 + (ab / 2) * Math.cos(t), -0.75 * NM + (ab / 2) * 0.8 * Math.sin(t)]); }
  stdPath.push([0, -0.75 * NM], [0, 0]);
  const PT: [keyof NonNullable<Pass["pidx"]>, string][] = [["break", "Break"], ["downwind", en ? "Downwind" : "Sottovento"], ["abeam", "Abeam"], ["ninety", "90°"], ["fortyfive", "45°"], ["groove", "X"]];
  const ptVal = (k: string) => (k === "abeam" ? (pat.abeam !== undefined ? `${pat.abeam} nm` : "") : k === "groove" ? "" : pat[k as "break"] !== undefined ? `${pat[k as "break"]} ft` : "");
  // Height along the pattern.
  const talt = pass.talt ?? [];
  const AH = 240, aW = 440;
  const aMax = Math.max(900, ...talt) * 1.05;
  const ax = (i: number) => 40 + (i / Math.max(1, talt.length - 1)) * (aW - 60), ay = (z: number) => AH - 30 - (z / aMax) * (AH - 50);
  const stdAlt: Partial<Record<string, [number, number]>> = { break: [num(P, "break") - 50, num(P, "break") + 50], downwind: [num(P, "downwind") - 50, num(P, "downwind") + 50], abeam: [num(P, "downwind") - 50, num(P, "downwind") + 50], ninety: [num(P, "ninety") - 50, num(P, "ninety") + 50], fortyfive: range(P, "fortyfive") };
  // Case III: the approach from the side.
  const cW = 900, cH = 270;
  const far = app3;
  const fMax = Math.max(10.5 * NM, ...far.map(([y]) => -y)) * 1.03, fx = (y: number) => 40 + ((fMax + y) / fMax) * (cW - 110);
  const fzMax = Math.max(1500, ...far.map(([, z]) => z)) * 1.12, fy = (z: number) => cH - 30 - (z / fzMax) * (cH - 50);
  const fk = (fx(0) - fx(-fMax)) / fMax, fpy = (x: number) => cH / 2 + x * fk;   // from above: same scale both ways
  let f3 = far.length - 1; while (f3 > 0 && far[f3 - 1][0] <= far[f3][0]) f3--;
  const fEntryI = pass.gin && far.length ? far.reduce((bi, x, i) => (i >= f3 && Math.abs(x[0] + pass.gin!) < Math.abs(far[bi][0] + pass.gin!) ? i : bi), f3) : undefined;
  const platD = 10 + (num(P, "platform") - num(P, "dirty")) / 480;
  const stdC3: [number, number][] = ph?.holding
    ? [[-fMax, ph.zHold], [-(platD + (ph.zHold - num(P, "platform")) / 960) * NM, ph.zHold], [-platD * NM, num(P, "platform")], [-10 * NM, num(P, "dirty")], [-num(P, "intercept") * NM, num(P, "dirty")], [0, 12]]
    : [[-fMax, num(P, "dirty")], [-10 * NM, num(P, "dirty")], [-num(P, "intercept") * NM, num(P, "dirty")], [0, 12]];
  const PH3: [number | undefined, string, string][] = [
    [ph?.hold, `Marshal · angels ${ph ? Math.round(ph.zHold / 1000) : ""}`, "#e8e8e8"], [ph?.com, "Commence", "#e8e8e8"], [ph?.plat, `Platform ${num(P, "platform")} ft`, "#e8e8e8"],
    [ph?.dirty, "Dirty-up 10 nm", "#e8e8e8"], [ph?.icp, `${en ? "Glideslope" : "Planata"} ${num(P, "intercept")} nm`, "#e8e8e8"], [fEntryI, entryLabel, entryCol]];
  const LB: [number, number, "start" | "middle" | "end"][] = [[0, -12, "middle"], [0, 20, "middle"], [10, -8, "start"], [0, 20, "middle"], [0, -12, "middle"], [0, 20, "end"]];
  const lab3 = (j: number, x: number, y: number, n: string, col: string) => <text x={x + LB[j][0]} y={y + LB[j][1]} fill={col} fontSize="12" textAnchor={LB[j][2]} fontWeight={col === "#e8e8e8" ? 400 : 600} paintOrder="stroke" stroke="#1b1c20" strokeWidth={3}>{n}</text>;
  const ticks3 = [5, 10, 15, 20, 25, 30, 35, 40].filter((d) => d * NM <= fMax);

  return (
    <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="opmodal-box wide pdeb">
        <p className="meta" style={{ margin: 0 }}>Greenie Board · {pass.pilot}</p>
        <div className="phead"><GSquare p={pass} /><h2 className="disp" style={{ margin: 0 }}>{L.title} {en ? "of" : "del"} {date}</h2></div>
        <div className="dgrid">
          <div className="dcard">
            <div className="lso">{gradeLabel(pass.grade)} · {GRADE_STYLE[pass.grade][en ? "en" : "it"].toLowerCase()} <small className="meta">· {st.pts} {L.pts}{pass.wire ? ` · ${L.wire} ${pass.wire}` : ` · ${res}`}</small></div>
            {pass.comment && <div className="lsoc">{pass.comment}</div>}
            {bullets.length > 0 && <ul>{bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
            <p className="meta" style={{ fontSize: 12.5, margin: "6px 0 0" }}>{L.legend}</p>
          </div>
          <div className="dcard">
            <table className="kv"><tbody>
              <tr><td>{L.grade}</td><td><span className={`gsrc${pass.auto ? "" : " lso"}`}>{pass.auto ? L.autoT : L.lsoT}</span>{!pass.auto && pass.by ? <span className="meta"> · {L.by} {pass.by}</span> : null}</td></tr>
              <tr><td>{L.pattern}</td><td>Case {pass.case === 1 ? "I" : "III"} · {pass.night ? L.night : L.day}{pass.shitHot ? ` · ${L.shitHot}` : ""}</td></tr>
              <tr><td>{L.acShip}</td><td>{acName(pass.ac)} · {pass.ship}</td></tr>
              <tr><td>{L.groove}</td><td className={pass.groove !== undefined && (pass.groove < gLo || pass.groove > gHi) ? "ev-warn" : ""}>{pass.groove !== undefined ? `${pass.groove} s` : "—"} <span className="meta">({gLo}–{gHi} s)</span></td></tr>
            </tbody></table>
            {canEdit && onSave && !edit && <div className="sacts" style={{ marginTop: 10 }}>
              {pass.auto && <button type="button" className="btn s" disabled={busy} onClick={async () => { setBusy(true); await onSave({}); setBusy(false); }}>{L.confirm}</button>}
              <button type="button" className="btn s o" onClick={() => setEdit({ grade: pass.grade, wire: pass.wire, case: pass.case, night: pass.night, shitHot: pass.shitHot, comment: pass.comment })}>{L.edit}</button>
            </div>}
          </div>
        </div>
        {canEdit && onSave && edit && (
          <div className="sform">
            <label>{L.grade}<select value={edit.grade} onChange={(e) => setEdit({ ...edit, grade: e.target.value as Grade })}>{GRADES.map((g) => <option key={g} value={g}>{gradeLabel(g)} · {GRADE_STYLE[g][en ? "en" : "it"]}</option>)}</select></label>
            <label>{L.wire}<select value={edit.wire ?? ""} onChange={(e) => setEdit({ ...edit, wire: e.target.value ? Number(e.target.value) : undefined })}><option value="">—</option>{[1, 2, 3, 4].map((w) => <option key={w}>{w}</option>)}</select></label>
            <label>Case<select value={edit.case} onChange={(e) => setEdit({ ...edit, case: Number(e.target.value) as 1 | 3 })}><option value={1}>Case I</option><option value={3}>Case III</option></select></label>
            <label>{L.night}<select value={edit.night ? "1" : ""} onChange={(e) => setEdit({ ...edit, night: !!e.target.value })}><option value="">{L.day}</option><option value="1">{L.night}</option></select></label>
            <label>{L.shitHot}<select value={edit.shitHot ? "1" : ""} onChange={(e) => setEdit({ ...edit, shitHot: !!e.target.value })}><option value="">—</option><option value="1">✓</option></select></label>
            <label style={{ gridColumn: "1/-1" }}>{L.comment}<input value={edit.comment ?? ""} onChange={(e) => setEdit({ ...edit, comment: e.target.value })} /></label>
            <div style={{ gridColumn: "1/-1", display: "flex", gap: 8 }}>
              <button type="button" className="btn s" disabled={busy} onClick={async () => { setBusy(true); await onSave(edit); setBusy(false); setEdit(null); }}>{L.save}</button>
              <button type="button" className="btn s o" onClick={() => setEdit(null)}>{L.cancel}</button>
            </div>
          </div>
        )}

        {/* Pattern (Case I) or approach (Case III). */}
        <div className="dgrid">
          {pass.case === 1 ? (
            <div className="chart"><span className="t">{L.top.toUpperCase()}</span>
              <svg viewBox={`0 0 ${TW + 80} ${TH}`} width="100%" role="img" aria-label={L.top}>
                <line x1={tx(0)} y1={ty(-3 * NM)} x2={tx(0)} y2={ty(0.9 * NM)} stroke="#4a4c53" strokeDasharray="4 4" />
                <polyline points={stdPath.map(([x, y]) => `${tx(x)},${ty(y)}`).join(" ")} fill="none" stroke={C.std} strokeOpacity={0.35} strokeWidth={16} strokeLinejoin="round" />
                <polyline points={stdPath.map(([x, y]) => `${tx(x)},${ty(y)}`).join(" ")} fill="none" stroke={C.ok} strokeDasharray="5 5" />

                <Ship to={(x, y) => [tx(0) + (tx(x) - tx(0)) * 3, ty(0) + (ty(y) - ty(0)) * 3]} angled={num(P, "angled")} wires={wires} wire={pass.wire} />
                <polyline points={tr.map(([x, y]) => `${tx(x)},${ty(y)}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2.2} />
                {PT.map(([k, n]) => { const i = pass.pidx?.[k]; if (i === undefined || !tr[i]) return null; const [x, y] = tr[i]; return <g key={k}><circle cx={tx(x)} cy={ty(y)} r={4.5} fill={C.line} /><text x={tx(x) + (x < 0 ? -8 : 8)} y={ty(y) + 4} textAnchor={x < 0 ? "end" : "start"} fill="#e8e8e8" fontSize="12">{n}{ptVal(k) ? ` · ${ptVal(k)}` : ""}</text></g>; })}
                <text x={tx(0) + 6} y={ty(0.9 * NM) + 4} fill={C.mute} fontSize="11">↑ {en ? "ship's course" : "rotta della nave"}</text>
              </svg>
              <p className="cap">{L.topD}</p>
            </div>
          ) : (
            <div className="chart" style={{ gridColumn: "1/-1" }}><span className="t">{L.c3.toUpperCase()}</span>
              <svg viewBox={`0 0 ${cW} ${cH}`} width="100%" role="img" aria-label={L.c3}>
                {[0, 2000, 4000, 6000, 8000, 10000].filter((z) => z < fzMax).map((z) => <g key={z}><line x1={40} x2={fx(0)} y1={fy(z)} y2={fy(z)} stroke={C.grid} /><text x={4} y={fy(z) + 4} fill={C.mute} fontSize="11">{z}</text></g>)}
                {ticks3.map((d) => <g key={d}><line x1={fx(-d * NM)} x2={fx(-d * NM)} y1={14} y2={cH - 26} stroke={C.grid} strokeDasharray="3 4" /><text x={fx(-d * NM)} y={cH - 10} fill={C.mute} fontSize="11" textAnchor="middle">{d} nm</text></g>)}
                <polyline points={stdC3.map(([y, z]) => `${fx(y)},${fy(z)}`).join(" ")} fill="none" stroke={C.std} strokeOpacity={0.35} strokeWidth={12} strokeLinejoin="round" />
                <polyline points={stdC3.map(([y, z]) => `${fx(y)},${fy(z)}`).join(" ")} fill="none" stroke={C.ok} strokeDasharray="5 5" />
                <polyline points={far.map(([y, z]) => `${fx(y)},${fy(z)}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2} strokeLinejoin="round" />
                <polygon points={`${fx(0)},${fy(0)} ${fx(0) + 3},${fy(0) + 5} ${fx(0) + 60},${fy(0) + 5} ${fx(0) + 62},${fy(0) - 1} ${fx(0)},${fy(0) - 1}`} fill="#2b2d33" stroke="#9aa0aa" />
                {PH3.map(([i, n, col], j) => i !== undefined && far[i] && <g key={n}><circle cx={fx(far[i][0])} cy={fy(far[i][1])} r={4.5} fill={col} />{lab3(j, fx(far[i][0]), fy(far[i][1]), n, col)}</g>)}
              </svg>
              <p className="cap">{L.c3D}</p>
            </div>
          )}
          {pass.case === 1 ? (
            <div className="chart"><span className="t">{L.alt.toUpperCase()}</span>
              <svg viewBox={`0 0 ${aW} ${AH}`} width="100%" role="img" aria-label={L.alt}>
                {[0, 300, 600, 900].map((z) => <g key={z}><line x1={40} x2={aW - 20} y1={ay(z)} y2={ay(z)} stroke={C.grid} /><text x={6} y={ay(z) + 4} fill={C.mute} fontSize="11">{z}</text></g>)}
                {PT.map(([k, n], j) => { const i = pass.pidx?.[k]; if (i === undefined) return null; const s = stdAlt[k]; return <g key={k}>{s && <rect x={ax(i) - 9} y={ay(s[1])} width={18} height={Math.max(4, ay(s[0]) - ay(s[1]))} fill={C.std} fillOpacity={0.3} stroke={C.ok} strokeDasharray="2 2" />}<line x1={ax(i)} x2={ax(i)} y1={14} y2={AH - 28} stroke={C.grid} strokeDasharray="2 4" /><text x={ax(i)} y={AH - (j % 2 ? 2 : 13)} fill={C.mute} fontSize="11" textAnchor="middle">{n}</text></g>; })}
                <polyline points={talt.map((z, i) => `${ax(i)},${ay(z)}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2} />
              </svg>
              <p className="cap">{L.altD}</p>
            </div>
          ) : (
            <div className="chart" style={{ gridColumn: "1/-1" }}><span className="t">{L.c3top.toUpperCase()}</span>
              <svg viewBox={`0 0 ${cW} ${cH}`} width="100%" role="img" aria-label={L.c3top}>
                <line x1={fx(-fMax)} x2={fx(0)} y1={cH / 2} y2={cH / 2} stroke={C.ok} strokeDasharray="5 5" />
                {ticks3.map((d) => <g key={d}><line x1={fx(-d * NM)} x2={fx(-d * NM)} y1={cH / 2 - 4} y2={cH / 2 + 4} stroke={C.mute} /><text x={fx(-d * NM)} y={cH - 10} fill={C.mute} fontSize="11" textAnchor="middle">{d} nm</text></g>)}
                <polyline points={far.map(([y, , x]) => `${fx(y)},${fpy(x)}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2} strokeLinejoin="round" />
                <Ship to={(x, y) => [fx(0) + 4 + y * 0.17, cH / 2 + x * 0.17]} angled={num(P, "angled")} wires={wires} wire={pass.wire} />
                {PH3.map(([i, n, col], j) => i !== undefined && far[i] && <g key={n}><circle cx={fx(far[i][0])} cy={fpy(far[i][2])} r={4.5} fill={col} />{lab3(j, fx(far[i][0]), fpy(far[i][2]), n, col)}</g>)}
              </svg>
              <p className="cap">{en ? "Same scale both ways · green = the final course" : "Stessa scala nei due sensi · verde = la rotta finale"}</p>
            </div>
          )}
        </div>

        {/* Standard by section. */}
        <h3 className="dh">{L.stdT}</h3>
        <div className="swrap"><table className="stbl">
          <thead><tr><th>{L.sec}</th><th>{L.std}</th><th>{L.you}</th><th>{L.call}</th><th>{L.res}</th></tr></thead>
          <tbody>
            <tr className="grp"><td colSpan={5}>{pass.case === 1 ? `${L.circuit} · CASE I` : L.case3}</td></tr>
            {circ.map(row)}
            <tr className="grp"><td colSpan={5}>{L.grooveH}</td></tr>
            {grooveRows.map(row)}
          </tbody>
        </table></div>
        <p className="cap">{L.stdNote}</p>

        {/* The groove point by point. */}
        <div className="dh" style={{ display: "flex", gap: 14, alignItems: "baseline", flexWrap: "wrap" }}>
          <h3 style={{ margin: 0 }}>{L.gT}</h3><span className="meta">{L.gD}</span>
          <span className="schips" style={{ marginLeft: "auto" }}><span className="meta" style={{ marginRight: 6 }}>{L.dist}</span>{OPTS.map((d) => <button key={d} type="button" className={range0 === d ? "on" : ""} onClick={() => setRange(d)}>{d} nm</button>)}</span>
        </div>
        <div className="chart"><span className="t">{L.gs.toUpperCase()}</span>
          <svg viewBox={`0 0 ${W} ${H1}`} width="100%" role="img" aria-label={L.gs}>
            {marks(H1)}
            <line x1={px(-dmax)} x2={px(0)} y1={gy(0)} y2={gy(0)} stroke={C.ok} strokeDasharray="6 5" />
            {fan((d) => fanG(gsTol[0], d), gy, C.warn, "4 4", "a")}{fan((d) => fanG(gsTol[1], d), gy, C.bad, "4 4", "b")}
            <text x={px(-dmax) + 4} y={gy(fanG(gsTol[0], dmax)) - 4} fill={C.warn} fontSize="11">±{gsTol[0]}°</text>
            <text x={px(-dmax) + 4} y={gy(fanG(gsTol[1], dmax)) - 4} fill={C.bad} fontSize="11">±{gsTol[1]}°</text>
            <text x={px(-dmax) + 4} y={gy(0) - 4} fill={C.ok} fontSize="11">{glide}°</text>
            {clip(H1)}{shown.length > 1 ? <polyline clipPath={`url(#${cid}${H1})`} points={prof.map((p) => `${px(p[0])},${gy(Math.max(-gMax * 3, Math.min(gMax * 3, devFt(p))))}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2.2} /> : <text x={W / 2} y={H1 / 2} fill={C.mute} textAnchor="middle">{L.noData}</text>}
            {entryY(gy, devFt)}
            <polygon points={`${px(0)},${gy(0)} ${px(0) + 4},${gy(0) + 3} ${px(0) + 60},${gy(0) + 3} ${px(0) + 60},${gy(0) - 1} ${px(0)},${gy(0) - 1}`} fill="#2b2d33" stroke="#9aa0aa" />
          </svg>
        </div>
        <div className="chart"><span className="t">{L.lu.toUpperCase()}</span>
          <svg viewBox={`0 0 ${W} ${H1}`} width="100%" role="img" aria-label={L.lu}>
            {marks(H1)}
            <text x={px(-dmax) + 4} y={30} fill={C.mute} fontSize="11">{L.left}</text><text x={px(-dmax) + 4} y={H1 - 26} fill={C.mute} fontSize="11">{L.right}</text>
            <line x1={px(-dmax)} x2={px(0)} y1={ly(0)} y2={ly(0)} stroke={C.ok} strokeDasharray="6 5" />
            {fan((d) => Math.tan((luTol[0] * Math.PI) / 180) * d, ly, C.warn, "4 4", "c")}{fan((d) => Math.tan((luTol[1] * Math.PI) / 180) * d, ly, C.bad, "4 4", "d")}
            {clip(H1 + 1)}{shown.length > 1 && <polyline clipPath={`url(#${cid}${H1 + 1})`} points={prof.map(([y, , x]) => `${px(y)},${ly(Math.max(-luMax * 3, Math.min(luMax * 3, x)))}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2.2} />}
            {entryY(ly, (p) => p[2])}
            <Ship to={(x, y) => [px(0) + y * 0.2, ly(0) + x * 0.2]} angled={num(P, "angled")} wires={wires} wire={pass.wire} />
          </svg>
        </div>
        <div className="chart"><span className="t">{L.aoaT.toUpperCase()}</span>
          {SECS.some((k) => pass.pts[k]?.aoa !== undefined) || pass.aoaS?.length ? (
            <svg viewBox={`0 0 ${W} 170`} width="100%" role="img" aria-label={L.aoaT}>
              {(() => { const ay2 = (v: number) => 150 - ((v - 5.5) / 5) * 130; const xs = (k: Sec) => px(-Math.min(SEC_D[k], dmax)); return <>
                <rect x={px(-dmax)} y={ay2(aoa + 0.7)} width={px(0) - px(-dmax)} height={ay2(aoa - 0.7) - ay2(aoa + 0.7)} fill={C.std} fillOpacity={0.22} />
                {[aoa - 1.4, aoa + 1].map((v) => <g key={v}><line x1={px(-dmax)} x2={px(0)} y1={ay2(v)} y2={ay2(v)} stroke={C.bad} strokeOpacity={0.7} /><text x={6} y={ay2(v) + 4} fill={C.mute} fontSize="11">{v.toFixed(1)}°</text></g>)}
                <line x1={px(-dmax)} x2={px(0)} y1={ay2(aoa)} y2={ay2(aoa)} stroke={C.ok} strokeDasharray="6 5" /><text x={6} y={ay2(aoa) + 4} fill={C.ok} fontSize="11">{aoa}°</text>
                {clip(170)}
                {pass.aoaS?.length ? <polyline clipPath={`url(#${cid}170)`} points={pass.aoaS.map(([y, v]) => `${px(y)},${ay2(Math.max(3, Math.min(12, v)))}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2} />
                  : <polyline points={SECS.filter((k) => pass.pts[k]?.aoa !== undefined).map((k) => `${xs(k)},${ay2(pass.pts[k]!.aoa!)}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2} />}
                {SECS.map((k) => pass.pts[k]?.aoa !== undefined && <g key={k}><circle cx={xs(k)} cy={ay2(pass.pts[k]!.aoa!)} r={4} fill={Math.abs(pass.pts[k]!.aoa! - aoa) < 0.7 ? C.ok : C.warn} /><text x={xs(k)} y={166} fill={C.mute} fontSize="12" textAnchor="middle">{k} · {pass.pts[k]!.aoa}°</text></g>)}
              </>; })()}
            </svg>
          ) : <p className="meta" style={{ padding: "26px 12px 12px", margin: 0 }}>{L.noAoa}</p>}
        </div>
        <div className="chart"><span className="t">{L.ramp.toUpperCase()}</span>
          <svg viewBox={`0 0 ${RW} ${RH}`} width="100%" role="img" aria-label={L.ramp}>
            {[0, 20, 40, 60].map((z) => <text key={z} x={6} y={ry(z) + 4} fill={C.mute} fontSize="11">{z} ft</text>)}
            <polygon points={`${rx(0)},${ry(0)} ${rx(130)},${ry(0)} ${rx(130)},${ry(0) + 22} ${rx(14)},${ry(0) + 22} ${rx(2)},${ry(0) + 10} ${rx(-3)},${ry(0) + 3}`} fill="#2b2d33" stroke="#9aa0aa" />
            {wires.map((w, i) => <g key={i}><line x1={rx(w)} x2={rx(w)} y1={ry(0) - 7} y2={ry(0) + 3} stroke={pass.wire === i + 1 ? C.ok : "#cacaca"} strokeWidth={pass.wire === i + 1 ? 3 : 1.5} /><text x={rx(w)} y={ry(0) - 11} fill={pass.wire === i + 1 ? C.ok : C.mute} fontSize="11" textAnchor="middle">{i + 1}</text></g>)}
            <line x1={rx(-160)} y1={ry(Math.tan((glide * Math.PI) / 180) * (touch + 160) * FT)} x2={rx(touch)} y2={ry(0)} stroke={C.ok} strokeDasharray="6 5" />
            {near.length > 1 && <polyline points={[...near.map(([y, z]) => `${rx(y)},${ry(Math.max(0, z))}`), ...(pass.wire ? [`${rx(wires[pass.wire - 1])},${ry(0)}`] : [])].join(" ")} fill="none" stroke={C.line} strokeWidth={2.2} />}
            <line x1={rx(0)} x2={rx(0)} y1={ry(0)} y2={ry(60)} stroke={C.grid} strokeDasharray="3 3" />
            {pass.ramp !== undefined && <><circle cx={rx(0)} cy={ry(pass.ramp)} r={4.5} fill={pass.ramp >= 10 && pass.ramp <= 20 ? C.ok : C.warn} /><text x={rx(0) + 8} y={24} fill={pass.ramp >= 10 && pass.ramp <= 20 ? C.ok : C.warn} fontSize="13" fontWeight={600}>{pass.ramp} ft {L.hook} ({L.rampIdeal} ≈ 14 ft)</text></>}
            <text x={rx(0) - 4} y={RH - 6} fill={C.mute} fontSize="11" textAnchor="end">AR</text>
          </svg>
        </div>
        <div className="wrow" style={{ display: "flex", marginTop: 12 }}><button type="button" className="btn s o" onClick={onClose}>{L.close}</button></div>
      </div>
    </div>
  );
}
