"use client";
// The landing debrief, as the approved preview greenie-board v3 (Tommy 8/12/2026):
// grade with the LSO calls in plain words, the pattern seen from above against the standard
// one (Case I) or the approach from 10 nm (Case III), the height along the pattern, the
// standard of every section with the LSO call, and the groove point by point (glideslope,
// lineup, AoA, ramp and wires) with the groove entry (NATOPS: wings level on final) and how
// many seconds before the touchdown it was. The distance shown is selectable, 10 nm to 1 nm.
import { useId, useState } from "react";
import { FORD_ANGLE, FORD_HULL, FORD_ISLAND, FORD_SIDE_HULL, FORD_SIDE_TOP, FORD_WHITE, FORD_YELLOW } from "./ford-shape";
import { acName, passPoints } from "@/lib/flight-log";
import type { Grade, Pass } from "@/lib/tacstats";
import { lsoTranslate, grooveMark, aoaDev, mslPass, regrade, tols, DECK_FT } from "@/lib/tacstats";
import { windows } from "@/lib/landing";
import { caseIPattern, toShip } from "@/lib/ship-frame";
import { GRADE_STYLE, GRADES, gradeLabel, shortPilot } from "@/lib/greenie";
import { withDefaults, range, num, win, type Params } from "@/lib/stats-params";
import { GSquare } from "./Greenie";
import { LsoCalls } from "./LsoCode";

const NM = 1852, FT = 3.28084;
type Sec = "X" | "IM" | "IC" | "AR";
const SECS: Sec[] = ["X", "IM", "IC", "AR"];
const SEC_D: Record<Sec, number> = { X: 0.75 * NM, IM: 0.5 * NM, IC: 0.25 * NM, AR: 60 };
const C = { ok: "#6fd897", warn: "#e3b53b", bad: "#ec1b30", grid: "#33353b", mute: "#8b8d94", line: "#fff", std: "#1d8f4a" };

/** The wind at the groove (Tommy 19/12): a compass turned so that the BRC points up; the arrow crosses it the way the wind
 *  blows. Beside it the true bearing it comes from, its speed and its head/tail and cross components on the ship's course. */
export function WindRose({ brc, from, kt, en, top = "BRC" }: { brc: number; from?: number; kt?: number; en: boolean; top?: string }) {
  // Tommy 19/12: same size in every case; no wind in the Tacview = a red cross over the compass; under 3 kt = calm, no arrow.
  const none = from === undefined || kt === undefined, calm = !none && kt! < 3, f = from ?? 0, k = kt ?? 0;
  const R = 32, c = 42, rel = (((f - brc) % 360) + 360) % 360, rad = (d: number) => ((d - brc) * Math.PI) / 180;
  const at = (d: number, r: number) => [c + r * Math.sin(rad(d)), c - r * Math.cos(rad(d))];
  const [ax, ay] = at(f, R - 4), [bx, by] = at(f + 180, R - 4), to = rad(f + 180);
  const head = Math.round(k * Math.cos((rel * Math.PI) / 180)), cross = Math.round(k * Math.sin((rel * Math.PI) / 180));
  const hd = (a: number) => `l${(-6 * Math.sin(to + a)).toFixed(1)},${(6 * Math.cos(to + a)).toFixed(1)}`;
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
    <svg viewBox="0 0 84 84" width={84} height={84} aria-hidden="true">
      <circle cx={c} cy={c} r={R} fill="none" stroke="#4a4c53" />
      {Array.from({ length: 36 }, (_, k) => k * 10).map((d) => { const [x1, y1] = at(d, R), [x2, y2] = at(d, d % 90 ? R - 3 : R - 6); return <line key={d} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#6b6d74" />; })}
      {[["N", 0], ["E", 90], ["S", 180], ["W", 270]].map(([l, d]) => { const [x, y] = at(d as number, R - 12); return <text key={l} x={x} y={y + 3.5} textAnchor="middle" fill="#8b8d94" fontSize="9">{l}</text>; })}
      <text x={c} y={6} textAnchor="middle" fill="#cacaca" fontSize="8">{top}</text>
      <line x1={c} y1={c - R} x2={c} y2={c + R} stroke="#cacaca" strokeOpacity={0.7} strokeDasharray="3 3" />
      <path d={`M${c},${c - 7} l3,10 l-3,-2 l-3,2 z`} fill="#cacaca" />
      {!none && !calm && <><line x1={ax} y1={ay} x2={bx} y2={by} stroke="#6fd897" strokeWidth={2} />
        <path d={`M${bx},${by} ${hd(-0.5)} M${bx},${by} ${hd(0.5)}`} stroke="#6fd897" strokeWidth={2} fill="none" /></>}
      {none && <path d={`M${c - 24},${c - 24} L${c + 24},${c + 24} M${c + 24},${c - 24} L${c - 24},${c + 24}`} stroke="#ec1b30" strokeWidth={3} strokeLinecap="round" />}
    </svg>
    {none ? <span>{en ? "Not available" : "Non disponibile"}</span>
      : calm ? <span>{en ? "Calm" : "Calmo"}</span>
      : <span>{String(f).padStart(3, "0")}° · {k} kt
      <br /><span className="meta">{head >= 0 ? (en ? "headwind" : "vento in prua") : (en ? "tailwind" : "vento in coda")} {Math.abs(head)} kt</span>
      <br /><span className="meta">{en ? "crosswind" : "traverso"} {Math.abs(cross)} kt{cross ? ` ${cross > 0 ? (en ? "from the right" : "da destra") : (en ? "from the left" : "da sinistra")}` : ""}</span></span>}
  </span>;
}

/** A Ford-class carrier seen from above, monochrome: hull, island, deck markings and wires.
 * Shapes are in the landing frame (x to the right of the final course, y along it, ramp at 0,0),
 * traced from Tommy's top view (see ford-shape.ts); turned about the ramp if the angled deck differs. */
export function Ship({ to, angled, wires, wire }: { to: (x: number, y: number) => [number, number]; angled: number; wires: number[]; wire?: number }) {
  const r = ((angled - FORD_ANGLE) * Math.PI) / 180, cs = Math.cos(r), sn = Math.sin(r);
  const pt = ([x, y]: [number, number]) => to(x * cs + y * sn, -x * sn + y * cs).join(",");
  const L = (x: number, y: number) => to(x, y).join(",");
  const half = 9;
  return (
    <g aria-hidden>
      <polygon points={FORD_HULL.map(pt).join(" ")} fill="#5a5e67" strokeLinejoin="round" />
      {FORD_WHITE.map((w, i) => <polygon key={i} points={w.map(pt).join(" ")} fill="#e8e8e8" />)}
      {FORD_YELLOW.map((w, i) => <polygon key={i} points={w.map(pt).join(" ")} fill="#e0b33a" />)}
      {wires.map((w, i) => <polyline key={i} points={`${L(-half, w)} ${L(half, w)}`} stroke={wire === i + 1 ? C.ok : "#e8e8e8"} strokeWidth={wire === i + 1 ? 1.6 : 0.8} />)}
      <polygon points={FORD_ISLAND.map(pt).join(" ")} fill="#b9bdc5" />
    </g>
  );
}

/** The same carrier seen from the side, stern (ramp) at (x0, y0) on the flight deck, k pixels a metre.
 * far: the island faded, as it stands on the starboard edge, behind the landing area. */
export function ShipSide({ x0, y0, k, far }: { x0: number; y0: number; k: number; far?: boolean }) {
  const pt = ([x, y]: [number, number]) => `${x0 + x * k},${y0 - y * k}`;
  return (
    <g aria-hidden>
      <polygon points={FORD_SIDE_HULL.map(pt).join(" ")} fill="#5a5e67" />
      {FORD_SIDE_TOP.map((p, i) => <polygon key={i} points={p.map(pt).join(" ")} fill="#b9bdc5" fillOpacity={far ? 0.3 : 1} />)}
      <line x1={x0} x2={x0 + 326 * k} y1={y0} y2={y0} stroke="#e8e8e8" strokeWidth={0.8} />
    </g>
  );
}

/** The calls of one section in an LSO comment: [code, level 1 = a little (x), 2 = a lot x, 3 = very much _x_]. */
function calls(comment: string | undefined, sec: Sec): [string, number][] {
  return (comment ?? "").split(" ").flatMap((p) => { const m = /^(\(|_)?(HI|LO|LUL|LUR|F|SLO)(?:\)|_)?(X|IM|IC|AR)$/.exec(p); return m && m[3] === sec ? [[m[2], m[1] === "(" ? 1 : m[1] === "_" ? 3 : 2] as [string, number]] : []; });
}
const callText = (c: [string, number][], sec: Sec) => c.map(([k, l]) => (l === 1 ? `(${k})` : l === 2 ? k : `_${k}_`) + sec).join(" ");

export function PassDebrief({ pass: passIn, params, mission, event, who, lang, canEdit, onClose, onSave }: { pass: Pass; params?: Params; /** The mission it was flown in (Tommy 19/12) and its event id: the title links to it. */ mission?: string; event?: string; /** The pilot's 527th name (the title shows only that, Tommy 19/12). */ who?: string; lang: string; canEdit?: boolean; onClose: () => void; onSave?: (u: Partial<Pass>) => Promise<void> }) {
  const en = lang === "en";
  // Heights in ft AMSL, as the altimeter and the Tacview (Tommy 19/12); the glideslope is measured from the deck (DK).
  const P = withDefaults(params);
  const pass = regrade(mslPass(passIn), P), DK = DECK_FT;
  const T = tols(P);
  const [edit, setEdit] = useState<Partial<Pass> | null>(null);
  const [busy, setBusy] = useState(false);
  const glide = num(P, "glide"), [w1, w4] = range(P, "wires"), gsTol = range(P, "gsTol"), luTol = range(P, "luTol"), aw = windows(pass.ac, P).aoa ?? [num(P, "aoa") - 0.7, num(P, "aoa") + 0.7] as [number, number], aoa = Math.round(((aw[0] + aw[1]) / 2) * 10) / 10, [gLo, gHi] = range(P, "groove");
  const touch = (w1 + w4) / 2;
  const L = en
    ? { title: "Carrier landing detail", trap: "trap", bolter: "bolter", wo: "wave-off", wire: "wire", pts: "points", grade: "Grade", autoT: "calculated from the Tacview", dcsT: "from the DCS LSO", lsoT: "confirmed by the LSO", by: "by", pattern: "Pattern", flight: "Mission", acShip: "Aircraft · ship", groove: "Groove", confirm: "✓ Confirm grade", edit: "✎ Correct", save: "Save", cancel: "Cancel", close: "Close", comment: "LSO comment", shitHot: "Shit hot break", night: "night", day: "day", legend: "In brackets = a little; plain = a lot; underlined = very much.", top: "Pattern · seen from above", topD: "green = standard Case I pattern (with its tolerance band; the turn from the 180 allows for 25 kt of wind over the deck and gives the standard groove) · white = your flight · ship enlarged ×3", alt: "Height along the pattern", altD: "height (ft) · seconds to touchdown, from 5 s before the break · green boxes = standard height at each point", c3: "Case III · from the marshal to the deck, seen from the side", c3D: "green = standard Case III: marshal, commence at 4,000 ft/min, platform at 5,000 ft, 2,000 ft/min, dirty-up at 10 nm, glideslope from 3 nm · white = your flight", c3top: "Case III · seen from above", stdT: "Standard by section", sec: "Section", std: "Standard", you: "Your flight", call: "LSO call", res: "Section", stdNote: "Standards from the P-1211 / NATOPS, tuned by our LSO in Standard and parameters.", gT: "The groove, point by point", gD: "glideslope, lineup, attitude, ramp and wires", dist: "Distance", gs: "Glideslope · side view", lu: "Lineup · seen from above", aoaT: "Attitude (AoA)", ramp: "Ramp and wires", entry: "groove entry", before: "before the touchdown", ideal: "ideal", noAoa: "This Tacview has no AoA (DCS doesn't always write it).", rampIdeal: "ideal over the ramp", hook: "over the ramp", left: "left", right: "right", noData: "No data at this distance.", circuit: "PATTERN", grooveH: "GROOVE", case3: "CASE III" }
    : { title: "Dettaglio dell'appontaggio", trap: "appontato", bolter: "bolter", wo: "wave-off", wire: "cavo", pts: "punti", grade: "Voto", autoT: "calcolato dal Tacview", dcsT: "dall'LSO di DCS", lsoT: "confermato dall'LSO", by: "di", pattern: "Circuito", flight: "Missione", acShip: "Velivolo · nave", groove: "Groove", confirm: "✓ Conferma voto", edit: "✎ Correggi", save: "Salva", cancel: "Annulla", close: "Chiudi", comment: "Commento LSO", shitHot: "Shit hot break", night: "notte", day: "giorno", legend: "Tra parentesi = un po'; senza = molto; sottolineato = moltissimo.", top: "Circuito · vista dall'alto", topD: "verde = circuito standard Case I con la fascia di tolleranza; la virata dal 180 considera 25 kt di vento sul ponte e dà il groove standard · bianco = il tuo volo · nave ingrandita ×3", alt: "Quota lungo il circuito", altD: "quota (ft) · secondi all'appontaggio, da 5 s prima della break · riquadri verdi = quota standard di ogni punto", c3: "Case III · dal marshal all'appontaggio, vista di lato", c3D: "verde = Case III standard: marshal, commence a 4.000 ft/min, platform a 5.000 ft, 2.000 ft/min, dirty-up a 10 nm, glideslope da 3 nm · bianco = il tuo volo", c3top: "Case III · vista dall'alto", stdT: "Standard per sezione", sec: "Sezione", std: "Standard", you: "Il tuo volo", call: "Chiamata LSO", res: "Sezione", stdNote: "Standard dal P-1211 / NATOPS, tarati dal nostro LSO in Standard e parametri.", gT: "Il groove, punto per punto", gD: "glideslope, allineamento, angolo d'attacco, rampa e cavi", dist: "Distanza", gs: "Glideslope · vista di lato", lu: "Allineamento · vista dall'alto", aoaT: "Angolo d'attacco (AoA)", ramp: "Rampa e cavi", entry: "inizio groove", before: "prima dell'appontaggio", ideal: "ideale", noAoa: "Questo Tacview non ha l'AoA (DCS non sempre lo scrive).", rampIdeal: "ideale sopra la rampa", hook: "sopra la rampa", left: "sinistra", right: "destra", noData: "Nessun dato a questa distanza.", circuit: "CIRCUITO", grooveH: "GROOVE", case3: "CASE III" };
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
      plat: holding ? find((p) => p[1] <= num(P, "platform") + 150) : undefined, dirty: find((p) => -p[0] <= num(P, "dirtyNm") * NM && -p[0] > (num(P, "dirtyNm") - 1) * NM), icp: find((p) => -p[0] <= num(P, "intercept") * NM && -p[0] > (num(P, "intercept") - 0.6) * NM) };
  })();
  if (pass.case === 1) {
    const b = num(P, "break"), d = num(P, "downwind"), [n1, n2] = win(P, "ninety", 50), [aLo, aHi] = range(P, "abeam"), [fLo, fHi] = range(P, "fortyfive");
    const iK = num(P, "initialKt"), bK = num(P, "breakKt");
    const mx = (...l: (number | null)[]) => (l.every((x) => x === null) ? null : Math.max(...l.map((x) => x ?? 0)));
    circ.push({ k: "Initial", std: `${b} ft · ${iK} kt · ${en ? "3 nm astern" : "3 nm dietro la nave"}`, v: pass.initKt !== undefined ? `${pass.initZ} ft · ${pass.initKt} kt` : undefined,
      lvl: pass.initKt === undefined || pass.shitHot ? null : mx(lvl(pass.initZ, b - 50, b + 50, 100), lvl(pass.initKt, iK - 25, iK + 25, 25)) });
    circ.push({ k: "Break", std: `${b} ft · ${bK} kt · ${en ? "over or past the ship" : "sopra o oltre la nave"}`, v: pat.break !== undefined ? `${pat.break} ft${pass.brkKt !== undefined ? ` · ${pass.brkKt} kt` : ""}` : undefined,
      lvl: pass.shitHot ? null : mx(lvl(pat.break, b - 50, b + 50, 100), lvl(pass.brkKt, bK - 25, bK + 25, 25)) });
    if (pass.brkKt !== undefined) {
      const sk = num(P, "shBreak"), sg = num(P, "shG"), need = (pass.brkKt * sg) / 100, sh = pass.brkKt >= sk && (pass.brkG ?? 0) >= need;
      circ.push({ k: "Shit hot break", std: en ? `≥ ${sk} kt · G ≥ ${sg}% of the speed · then in standard from the 90` : `≥ ${sk} kt · G ≥ ${String(sg).replace(".", ",")}% della velocità · poi in standard dal 90°`,
        v: `${pass.brkKt} kt · ${(pass.brkG ?? 0).toFixed(1).replace(".", en ? "." : ",")} G${pass.shitHot ? " · ✓" : sh ? (en ? " · rest of the pattern out" : " · resto fuori") : ""}`, lvl: null });
    }
    circ.push({ k: en ? "Downwind" : "Sottovento", std: `${d} ft · ${en ? "gear and flaps down" : "carrello e flap giù"}`, v: pat.downwind !== undefined ? `${pat.downwind} ft` : undefined, lvl: pass.shitHot ? null : lvl(pat.downwind, d - 50, d + 50, 100) });
    circ.push({ k: "Abeam", std: `${aLo}–${aHi} nm ${en ? "from the ship" : "dalla nave"}`, v: pat.abeam !== undefined ? `${pat.abeam} nm` : undefined, call: !pass.shitHot && pat.abeam !== undefined && (pat.abeam > aHi || pat.abeam < aLo) ? (pat.abeam > aHi ? "(WIDE)AB" : "(NRW)AB") : undefined, lvl: pass.shitHot ? null : lvl(pat.abeam, aLo, aHi, 0.25) });
    circ.push({ k: "90°", std: `${n1}–${n2} ft`, v: pat.ninety !== undefined ? `${pat.ninety} ft` : undefined, lvl: lvl(pat.ninety, n1, n2, 100) });
    circ.push({ k: "45°", std: `${fLo}–${fHi} ft`, v: pat.fortyfive !== undefined ? `${pat.fortyfive} ft` : undefined, lvl: lvl(pat.fortyfive, fLo, fHi, 75) });
  } else {
    const A = ph?.holding ? Math.round(ph.zHold / 1000) : undefined;
    const dAt = (i: number | undefined) => (i === undefined ? undefined : -app3[i][0] / NM);
    const hd = ph?.hold !== undefined ? Math.max(...app3.slice(0, (ph.com ?? 0) + 1).map(([y]) => -y)) / NM : undefined;
    circ.push({ k: "Marshal", std: en ? "angels A, A+15 nm behind the ship" : "angels A, a A+15 nm dietro la nave", v: A !== undefined ? `angels ${A} · ${dAt(ph?.com)?.toFixed(1)} nm` : undefined, lvl: A !== undefined && dAt(ph?.com) !== undefined ? lvl(dAt(ph?.com), A + 14, A + 16, 2) : null });
    circ.push({ k: "Commence", std: en ? "from the marshal fix · 250 kt · 4,000 ft/min" : "dal fix del marshal · 250 kt · 4.000 ft/min", v: ph?.com !== undefined ? `${dAt(ph.com)!.toFixed(1)} nm${hd ? "" : ""}` : undefined, lvl: null });
    circ.push({ k: "Platform", std: `${num(P, "platform")} ft · ${en ? "then 2,000 ft/min" : "poi 2.000 ft/min"}`, v: ph?.plat !== undefined ? `${dAt(ph.plat)!.toFixed(1)} nm` : undefined, lvl: null });
    circ.push({ k: "Dirty-up", std: `${num(P, "dirtyNm")} nm · ${num(P, "dirty")} ft`, v: ph?.dirty !== undefined ? `${app3[ph.dirty][1]} ft` : undefined, lvl: ph?.dirty !== undefined ? lvl(app3[ph.dirty][1], num(P, "dirty") - 100, num(P, "dirty") + 100, 200) : null });
    circ.push({ k: en ? "Glideslope intercept" : "Intercetto glideslope", std: `${num(P, "intercept")} nm · ${num(P, "dirty")} ft`, v: ph?.icp !== undefined ? `${app3[ph.icp][1]} ft` : undefined, lvl: ph?.icp !== undefined ? lvl(app3[ph.icp][1], num(P, "dirty") - 100, num(P, "dirty") + 100, 250) : null });
  }
  const grooveRows: Row[] = [];
  grooveRows.push({ k: L.groove, std: `${gLo}–${gHi} s ${en ? "from wings level on final" : "da ali livellate in finale"}`, v: pass.groove !== undefined ? `${pass.groove} s${pass.gin ? ` · ${(pass.gin / NM).toFixed(2)} nm` : ""}` : undefined, call: grooveMark(pass.groove, pass.case) || undefined, lvl: lvl(pass.groove, gLo, gHi, 3) });
  for (const k of SECS) {
    const v = pass.pts[k], c = calls(pass.comment, k);
    const you = v ? (k === "AR" ? `${(v.h ?? 0) > 0 ? "+" : ""}${v.h ?? 0} ft · ${Math.abs(v.s ?? 0)} m ${(v.s ?? 0) < 0 ? L.left : L.right}` : `${(glide + v.gs).toFixed(1)}° · ${v.lu > 0 ? "+" : ""}${v.lu.toFixed(1)}°`) + (v.aoa !== undefined ? ` · ${v.aoa}°` : "") : undefined;
    grooveRows.push({ k: SN[k], std: `${glide}° · ${en ? "on centreline" : "sull'asse"} · AoA ${aw[0].toLocaleString(en ? "en" : "it")}–${aw[1].toLocaleString(en ? "en" : "it")}°`, v: you, call: c.length ? callText(c, k) : undefined, lvl: v ? Math.min(2, Math.max(0, ...c.map(([, l]) => l))) : null });
  }
  grooveRows.push({ k: en ? "Ramp" : "Rampa", std: `${en ? "hook" : "gancio"} ≈ 14 ft ${L.hook}`, v: pass.ramp !== undefined ? `${pass.ramp} ft` : undefined, lvl: lvl(pass.ramp, 10, 20, 5) });
  grooveRows.push({ k: en ? "IW · wires" : "IW · cavi", std: en ? "wire 3 (of 4) · no bolter" : "cavo 3 (su 4) · niente bolter", v: pass.wire ? `${L.wire} ${pass.wire}` : pass.result === "trap" ? "—" : res, lvl: pass.result !== "trap" ? 2 : pass.wire === 3 ? 0 : pass.wire === 2 || pass.wire === 4 ? 1 : pass.wire === 1 ? 2 : null });
  const badge = (l: number | null) => (l === null ? <span className="meta">—</span> : <span className={`pdsec l${l}`}>{l === 0 ? "✓" : l === 1 ? "(…)" : "✗"}</span>);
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
  // Case III (Tommy 9/12): 1 to 20 nm, plus "Marshal": as far as the nearest point of the marshal stack, the whole approach.
  const mDist = pass.case === 3 && ph?.holding && ph.com !== undefined ? -Math.max(...app3.slice(0, ph.com + 1).map(([y]) => y)) / NM : 0;
  const OPTS: [number, string][] = [...(pass.case === 3 ? [20, 15, 10, 5, 3, 1] : [10, 5, 3, 2, 1]).filter((d) => d <= Math.ceil(maxAvail * 1.05) || d === 1).map((d): [number, string] => [d, `${d} nm`]),
    ...(mDist > 1 ? [[Math.ceil(mDist * 10) / 10, "Marshal"] as [number, string]] : [])].sort((a, b) => b[0] - a[0]);
  const [range0, setRange] = useState<number>(1);
  const [gsMode, setGsMode] = useState<"exp" | "real">("exp");
  const dmax = range0 * NM;
  const shown = finalSeg.filter(([y]) => -y <= dmax);
  const px = (y: number) => 40 + ((dmax + y) / dmax) * (W - 110);
  const cid = useId().replace(/:/g, "");
  const clip = (H: number) => <defs><clipPath id={`${cid}${H}`}><rect x={40} y={8} width={W - 40} height={H - 30} /></clipPath></defs>;   // ramp on the right, as the v3
  // Distance marks: the LSO groove sections (X, IM, IC, AR: the same in Case I and Case III); in Case III also the
  // approach fixes further out (dirty-up at 10 nm, glideslope intercept at 3 nm) and the ball call at ¾ nm (at X).
  const FIX3: [number, string][] = pass.case === 3 ? [[num(P, "dirtyNm") * NM, `Dirty-up ${num(P, "dirtyNm")} nm`], [num(P, "intercept") * NM, `Glideslope intercept ${num(P, "intercept")} nm`]] : [];
  const marks = (H: number) => <>{SECS.map((k) => SEC_D[k] <= dmax && <g key={k}><line x1={px(-SEC_D[k])} x2={px(-SEC_D[k])} y1={14} y2={H - 18} stroke={C.grid} strokeDasharray="3 4" />{(k === "X" || px(-SEC_D.AR) - px(-SEC_D.X) > 120) && <text x={px(-SEC_D[k]) - 6} y={H - 4} fill={C.mute} fontSize="12" >{k}{k === "X" && px(-SEC_D.AR) - px(-SEC_D.X) <= 120 ? "–AR" : ""}{k === "X" && pass.case === 3 ? " · ball call" : ""}</text>}</g>)}
    {FIX3.map(([d, n]) => d <= dmax * 1.001 && <g key={n}><line x1={px(-d)} x2={px(-d)} y1={14} y2={H - 18} stroke="#8b8d94" strokeDasharray="6 4" />{(() => { const left = px(-SEC_D.X) - px(-d) < 170 && px(-d) - px(-dmax) > 130; return <text x={px(-d) + (left ? -4 : 4)} y={H - 4} textAnchor={left ? "end" : "start"} fill="#cacaca" fontSize="12">{n}</text>; })()}</g>)}</>;
  const gin = pass.gin && pass.gin <= dmax ? pass.gin : undefined;
  const entryLabel = `${L.entry} · T-${pass.groove ?? "?"} s`;
  const entryCol = pass.groove !== undefined && pass.groove >= gLo && pass.groove <= gHi ? C.ok : C.warn;
  // Glideslope: height above (+) or below (−) the ideal glideslope, with the tolerance fans.
  const devFt = ([y, z]: [number, number, number]) => z - DK - (Math.tan((glide * Math.PI) / 180) * (touch - y) * FT);
  const H1 = 230;
  const fanG = (deg: number, d: number) => Math.tan((deg * Math.PI) / 180) * d * FT;
  // Drawn as the real height above the deck: the glideslope and its tolerances climb from the touchdown point (Tommy 8/12).
  // The fan as the IFLOLS shows it: 12 cells over 1.7° (P-1211), the two lowest red; the outer lines are the lens limits.
  const CELL = 1.7 / 12;
  const IFLOLS: [number, string, string][] = Array.from({ length: 13 }, (_, i) => { const t = (i - 6) * CELL; return [t, t === 0 ? C.ok : i <= 2 ? C.bad : C.warn, t === 0 ? "6 5" : "3 4"]; });
  const slopeFt = (deg: number, y: number) => Math.tan((deg * Math.PI) / 180) * (touch - y) * FT;
  // Two modes (Tommy 9/12): "real" draws the true angles, height over distance; "expanded" opens the fan GK times,
  // so every IFLOLS cell keeps its place and the flight is drawn in the same cell it was in on the lens, only wider.
  // Tommy 9/12 (from the test page): the 3.5° line is drawn at 15° on screen in both modes; the fan opens ×1.5 in
  // Realistica and ×3 in Espansa, the same above and below. The chart height follows the top cell.
  const exp = gsMode === "exp";
  const GKu = exp ? 3 : 1.5, GKd = GKu;
  const ex = (t: number) => (t < 0 ? GKd * t : GKu * t);
  const dispZ = ([y, z]: [number, number, number]) => { const d = Math.max(1, touch - y); const th = Math.max(-1.2, Math.min(3, (Math.atan((z - DK) / FT / d) * 180) / Math.PI - glide)); return Math.max(0, slopeFt(glide + ex(th), y)); };
  // Only what is in front of the ramp (within ~25° of the final course): the downwind leg abeam the ship is not on the lens.
  const gsLine = finalSeg.filter(([y, , x]) => Math.abs(x) < 0.45 * Math.max(1, touch - y));
  const pxFt = ((px(touch) - px(-dmax)) * Math.tan((15 * Math.PI) / 180)) / slopeFt(glide, -dmax);
  const gzMax = slopeFt(glide + ex(0.85), -dmax) * 1.06;
  const HG = Math.round(46 + gzMax * pxFt);
  const gz = (v: number) => HG - 28 - v * pxFt;
  // Cursor along the trajectory (Tommy 9/12, variant B): dot on the line and a box beside it with height, distance,
  // AoA and speed; white = in standard, amber = a little out, red = a lot (same limits as the LSO grading).
  const [hov, setHov] = useState<number | null>(null);
  const tail = (a?: [number, number][]) => { if (!a?.length) return []; let i = a.length - 1; while (i > 0 && a[i - 1][0] <= a[i][0]) i--; return a.slice(i); };
  const aoaT = tail(pass.aoaS), spdT = tail(pass.spdS);
  const nearV = (a: [number, number][], y: number) => (a.length ? a.reduce((b, x) => (Math.abs(x[0] - y) < Math.abs(b[0] - y) ? x : b), a[0])[1] : undefined);
  const hovPts = gsLine.filter(([y]) => -y <= dmax && y <= touch);
  const onHov = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), sx = ((e.clientX - r.left) / r.width) * W;
    if (!hovPts.length || sx < px(-dmax) - 4 || sx > px(touch) + 4) { setHov(null); return; }
    let bi = 0; hovPts.forEach(([y], i) => { if (Math.abs(px(y) - sx) < Math.abs(px(hovPts[bi][0]) - sx)) bi = i; }); setHov(bi);
  };
  const dec = (v: number, d: number) => (en ? v.toFixed(d) : v.toFixed(d).replace(".", ","));
  const hp = hov !== null ? hovPts[hov] : undefined;
  const hovBox = (() => {
    if (!hp) return null;
    const [y, z] = hp, d = Math.max(1, touch - y), dev = (Math.atan((z - DK) / FT / d) * 180) / Math.PI - glide;
    const lv = (x: number, a: number, b: number) => (Math.abs(x) <= a ? 0 : Math.abs(x) <= b ? 1 : 2);
    const al = nearV(aoaT, y), kt = nearV(spdT, y);
    const col = (l: number) => (l === 2 ? C.bad : l === 1 ? C.warn : "#fff");
    const rows: [string, string, number][] = [
      [en ? "Altitude" : "Quota", `${Math.round(z)} ft`, lv(dev, gsTol[0], gsTol[1])],
      [en ? "Distance" : "Distanza", `${dec(Math.max(0, -y) / NM, 2)} nm`, 0],
      ...(al !== undefined ? [[en ? "Angle of attack" : "Angolo d'attacco", `${pass.aoaEst ? "≈" : ""}${dec(al, 1)}°`, aoaDev(al, aw, T)] as [string, string, number]] : []),
      ...(kt !== undefined ? [[en ? "Speed" : "Velocità", `${kt} kt`, 0] as [string, string, number]] : []),
    ];
    const cx = (px(y) / W) * 100, cy = (gz(dispZ(hp)) / HG) * 100, right = cx < 70;
    return <div style={{ position: "absolute", left: right ? `calc(${cx}% + 14px)` : undefined, right: right ? undefined : `calc(${100 - cx}% + 14px)`, top: `max(24px, calc(${cy}% - 92px))`, pointerEvents: "none", background: "#121317ee", border: "1px solid #8a8d96", borderRadius: 2, padding: "6px 10px", fontSize: 14, lineHeight: 1.45, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
      {rows.map(([k, v, l]) => <div key={k}><span style={{ color: C.mute }}>{k}</span> <b style={{ color: col(l), fontWeight: 600 }}>{v}</b></div>)}
    </div>;
  })();
  const fan = (f: (d: number) => number, yf: (v: number) => number, col: string, dash: string, key: string) => <g key={key}>{[1, -1].map((s) => <line key={s} x1={px(0)} y1={yf(0)} x2={px(-dmax)} y2={yf(s * f(dmax))} stroke={col} strokeDasharray={dash} />)}</g>;
  const entryY = (yf: (v: number) => number, val: (p: [number, number, number]) => number) => { if (!gin) return null; const p = finalSeg.reduce((a, x) => (Math.abs(x[0] + gin) < Math.abs(a[0] + gin) ? x : a), finalSeg[0]); return p ? <g><circle cx={px(-gin)} cy={yf(val(p))} r={5} fill={entryCol} /><text x={px(-gin)} y={yf(val(p)) - 10} fill={entryCol} fontSize="13" textAnchor="middle" fontWeight={600}>{entryLabel}</text></g> : null; };
  // Lineup.
  // The fan fills the box: the turn before the groove no longer squeezes it (it is clipped at the edge).
  // The fan of the Long Range Laser Lineup System (DCS Supercarrier guide): steady amber within 0.5° of the centreline;
  // red to the left, green to the right: steady to 0.75°, slow flashing to 4°, fast flashing to 6°.
  const lat = (deg: number) => Math.tan((deg * Math.PI) / 180) * dmax;
  const LRLS: [number, number, string, number][] = [[-0.5, 0.5, C.warn, 0.22], [0.5, 0.75, C.ok, 0.22], [0.75, 4, C.ok, 0.1], [4, 6, C.ok, 0.04], [-0.75, -0.5, C.bad, 0.22], [-4, -0.75, C.bad, 0.1], [-6, -4, C.bad, 0.04]];
  const luMax = lat(gsMode === "exp" ? 3.2 : 6.3);   // expanded: the same zoom ×2 as the glideslope
  const ly = (v: number) => H1 / 2 + (v / luMax) * (H1 / 2 - 20);
  // Ramp and wires: the last 160 m and the deck.
  const RW = W, RH = 200, rx = (y: number) => 60 + ((y + 160) / 280) * (RW - 90), ry = (z: number) => RH - 30 - (z / 60) * (RH - 50);
  const near = pass.prof.filter(([y]) => y >= -160);
  // The ship is drawn small and in proportion (SK pixels a metre both ways), so past the ramp the deck, wires and touchdown use its scale.
  const SK = Math.min(1.1, (RW - rx(0) - 8) / 333), rxd = (y: number) => (y <= 0 ? rx(y) : rx(0) + y * SK);
  const wires = [0, 1, 2, 3].map((i) => w1 + ((w4 - w1) / 3) * i);
  // Pattern from above (Case I): the standard racetrack, scaled on the abeam standard.
  // Drawn on the ship's course (BRC), not on the final course (Tommy 16/12): the track is turned about the ramp
  // by the angled deck it was measured with; the groove and the deck stay on the final course.
  const tr = pass.track;
  const ang = pass.ang ?? num(P, "angled"), toS = (p: [number, number]) => toShip(p, ang);
  const trS = tr.map(toS);
  const ab = ((range(P, "abeam")[0] + range(P, "abeam")[1]) / 2) * NM;
  const gS = (range(P, "groove")[0] + range(P, "groove")[1]) / 2;
  const stdPath = caseIPattern(ab, 0.6 * NM, gS, ang, -3 * NM);
  // The green band is the abeam window of Standard e parametri (Tommy 19/12): the pattern flown at the inner and at the
  // outer abeam distance, to scale, not a line of fixed width.
  const [abLo, abHi] = range(P, "abeam");
  const inner = caseIPattern(abLo * NM, 0.6 * NM, gS, ang, -3 * NM), outer = caseIPattern(abHi * NM, 0.6 * NM, gS, ang, -3 * NM);
  // Rotated 90° (Tommy 8/12): the ship's course points right, port side up; the whole width, same scale both ways.
  const TW = 1000, TH = 380, PAD = 30;
  // Framed on the green standard only (Tommy 17/12): what the flight does outside it is cut at the edges.
  const grn = outer.filter(([, y]) => y >= -1.6 * NM), MG = 350;
  const yLo = Math.min(...grn.map(([, y]) => y)) - MG, yHi = Math.max(...grn.map(([, y]) => y), 0.9 * NM) + MG;
  const xLo = Math.min(...grn.map(([x]) => x)) - MG, xHi = Math.max(...grn.map(([x]) => x)) + MG;
  const inTop = ([x, y]: [number, number]) => y >= yLo && y <= yHi && x >= xLo && x <= xHi;
  const tk = Math.min((TW - 2 * PAD - 120) / (yHi - yLo), (TH - 2 * PAD) / (xHi - xLo));
  const ox = PAD + 60 + ((TW - 2 * PAD - 120) - (yHi - yLo) * tk) / 2, oy = PAD + ((TH - 2 * PAD) - (xHi - xLo) * tk) / 2;
  const sx = (y: number) => ox + (y - yLo) * tk, sy = (x: number) => oy + (x - xLo) * tk;
  const PT: [keyof NonNullable<Pass["pidx"]>, string][] = [["break", "Break"], ["downwind", en ? "Downwind" : "Sottovento"], ["abeam", "Abeam"], ["ninety", "90°"], ["fortyfive", "45°"], ["groove", "X"]];
  const ptVal = (k: string) => (k === "abeam" ? (pat.abeam !== undefined ? `${pat.abeam} nm` : "") : k === "groove" ? "" : pat[k as "break"] !== undefined ? `${pat[k as "break"]} ft` : "");
  // Height along the pattern.
  // Height along the pattern (Tommy 8/12): x = seconds to touchdown, from ~5 s before the break (or 1 nm before the ship).
  const DT = 2;   // the track has one point every 2 s
  const brkI = pass.pidx?.break;
  const a0 = brkI !== undefined ? Math.max(0, brkI - 3) : Math.max(0, tr.findIndex(([, y]) => y >= -NM));
  const talt = (pass.talt ?? []).slice(a0);
  const AH = 260, aW = 1000;
  const aMax = Math.max(900, ...talt) * 1.05;
  const aN = Math.max(1, talt.length - 1), tEnd = aN * DT;
  const ax = (i: number) => 50 + ((i - a0) / aN) * (aW - 80), ay = (z: number) => AH - 34 - (z / aMax) * (AH - 54);
  const tTicks: number[] = [];
  for (let t = tEnd; t >= 0; t -= 10) tTicks.push(t);
  const stdAlt: Partial<Record<string, [number, number]>> = { break: [num(P, "break") - 50, num(P, "break") + 50], downwind: [num(P, "downwind") - 50, num(P, "downwind") + 50], abeam: [num(P, "downwind") - 50, num(P, "downwind") + 50], ninety: win(P, "ninety", 50), fortyfive: range(P, "fortyfive") };
  // Case III: the approach from the side.
  const cW = 900, cH = 270;
  const far = app3;
  const fMax = Math.max(10.5 * NM, ...far.map(([y]) => -y)) * 1.03, fx = (y: number) => 40 + ((fMax + y) / fMax) * (cW - 110);
  const fzMax = Math.max(1500, ...far.map(([, z]) => z)) * 1.12, fy = (z: number) => cH - 30 - (z / fzMax) * (cH - 50);
  const fk = (fx(0) - fx(-fMax)) / fMax, fpy = (x: number) => cH / 2 + x * fk;   // from above: same scale both ways
  let f3 = far.length - 1; while (f3 > 0 && far[f3 - 1][0] <= far[f3][0]) f3--;
  const fEntryI = pass.gin && far.length ? far.reduce((bi, x, i) => (i >= f3 && Math.abs(x[0] + pass.gin!) < Math.abs(far[bi][0] + pass.gin!) ? i : bi), f3) : undefined;
  const platD = num(P, "dirtyNm") + (num(P, "platform") - num(P, "dirty")) / 480;
  const stdC3: [number, number][] = ph?.holding
    ? [[-fMax, ph.zHold], [-(platD + (ph.zHold - num(P, "platform")) / 960) * NM, ph.zHold], [-platD * NM, num(P, "platform")], [-num(P, "dirtyNm") * NM, num(P, "dirty")], [-num(P, "intercept") * NM, num(P, "dirty")], [0, 12 + DK]]
    : [[-fMax, num(P, "dirty")], [-num(P, "dirtyNm") * NM, num(P, "dirty")], [-num(P, "intercept") * NM, num(P, "dirty")], [0, 12 + DK]];
  const PH3: [number | undefined, string, string][] = [
    [ph?.hold, `Marshal · angels ${ph ? Math.round(ph.zHold / 1000) : ""}`, "#e8e8e8"], [ph?.com, "Commence", "#e8e8e8"], [ph?.plat, `Platform ${num(P, "platform")} ft`, "#e8e8e8"],
    [ph?.dirty, `Dirty-up ${num(P, "dirtyNm")} nm`, "#e8e8e8"], [ph?.icp, `Glideslope intercept ${num(P, "intercept")} nm`, "#e8e8e8"], [fEntryI, entryLabel, entryCol]];
  const LB: [number, number, "start" | "middle" | "end"][] = [[0, -12, "middle"], [0, 20, "middle"], [10, -8, "start"], [0, 20, "middle"], [0, -12, "middle"], [0, 20, "end"]];
  const lab3 = (j: number, x: number, y: number, n: string, col: string) => <text x={x + LB[j][0]} y={y + LB[j][1]} fill={col} fontSize="12" textAnchor={LB[j][2]} fontWeight={col === "#e8e8e8" ? 400 : 600} paintOrder="stroke" stroke="#1b1c20" strokeWidth={3}>{n}</text>;
  const ticks3 = [5, 10, 15, 20, 25, 30, 35, 40].filter((d) => d * NM <= fMax);

  // Detail boxes (Tommy 19/12): like the cursor on the glideslope, also on the pattern from above, the height along
  // the pattern, the lineup and the AoA. White = in standard, amber = a little out, red = a lot.
  type TipRow = [string, string, number];
  const lv3 = (v: number, [a, b]: [number, number], c: number) => { const m = Math.abs(v); return m < a ? 0 : m < b ? 1 : m < c ? 2 : 3; };
  const tipCol = (l: number) => (l >= 2 ? C.bad : l === 1 ? C.warn : "#fff");
  const tipBox = (rows: TipRow[], cx: number, cy: number) => { const right = cx < 70; return <div style={{ position: "absolute", left: right ? `calc(${cx}% + 14px)` : undefined, right: right ? undefined : `calc(${100 - cx}% + 14px)`, top: `max(24px, calc(${cy}% - 70px))`, pointerEvents: "none", background: "#121317ee", border: "1px solid #8a8d96", borderRadius: 2, padding: "6px 10px", fontSize: 14, lineHeight: 1.45, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", zIndex: 2 }}>
    {rows.map(([k, v, l]) => <div key={k}><span style={{ color: C.mute }}>{k}</span> <b style={{ color: tipCol(l), fontWeight: 600 }}>{v}</b></div>)}
  </div>; };
  const svgX = (e: React.PointerEvent<SVGSVGElement>, w: number, h: number) => { const r = e.currentTarget.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * w, ((e.clientY - r.top) / r.height) * h]; };
  const aoaRow = (al: number | null | undefined): TipRow[] => (al === undefined || al === null || !isFinite(al) ? [] : [[en ? "Angle of attack" : "Angolo d'attacco", `${pass.aoaEst ? "≈" : ""}${dec(al, 1)}°`, aoaDev(al, aw, T)]]);
  // The pattern: one point every 2 s, with altitude, speed and AoA.
  const trRows = (i: number): TipRow[] => {
    const z = pass.talt?.[i], kt = pass.tkt?.[i], [x, y] = tr[i] ?? [0, 0];
    return [
      ...(z !== undefined ? [[en ? "Altitude" : "Quota", `${z} ft`, 0] as TipRow] : []),
      [en ? "Distance from the ship" : "Distanza dalla nave", `${dec(Math.hypot(x, y) / NM, 2)} nm`, 0],
      ...(kt !== undefined ? [[en ? "Speed" : "Velocità", `${kt} kt`, 0] as TipRow] : []),
      ...aoaRow(pass.taoa?.[i]),
      [en ? "To touchdown" : "All'appontaggio", `${(tr.length - 1 - i) * DT} s`, 0],
    ];
  };
  const [hTop, setHTop] = useState<number | null>(null), [hAlt, setHAlt] = useState<number | null>(null), [hLu, setHLu] = useState<number | null>(null), [hAoa, setHAoa] = useState<number | null>(null);
  const onTop = (e: React.PointerEvent<SVGSVGElement>) => {
    const [mx, my] = svgX(e, TW, TH); let bi = -1, bd = 30 * 30;
    trS.forEach(([x, y], i) => { if (!inTop([x, y])) return; const d = (sx(y) - mx) ** 2 + (sy(x) - my) ** 2; if (d < bd) { bd = d; bi = i; } });
    setHTop(bi < 0 ? null : bi);
  };
  const onAlt = (e: React.PointerEvent<SVGSVGElement>) => { const [mx] = svgX(e, aW, AH); if (!talt.length || mx < ax(a0) - 6 || mx > ax(a0 + talt.length - 1) + 6) { setHAlt(null); return; } setHAlt(Math.max(0, Math.min(talt.length - 1, Math.round(((mx - 50) / (aW - 80)) * aN)))); };
  const luPts = finalSeg.filter(([y]) => -y <= dmax && y <= 0);
  const onLu = (e: React.PointerEvent<SVGSVGElement>) => { const [mx] = svgX(e, W, H1); if (!luPts.length || mx < px(-dmax) - 4 || mx > px(0) + 4) { setHLu(null); return; } let bi = 0; luPts.forEach(([y], i) => { if (Math.abs(px(y) - mx) < Math.abs(px(luPts[bi][0]) - mx)) bi = i; }); setHLu(bi); };
  const aoaPts = aoaT.filter(([y]) => -y <= dmax && y <= 0);
  const onAoa = (e: React.PointerEvent<SVGSVGElement>) => { const [mx] = svgX(e, W, 170); if (!aoaPts.length || mx < px(-dmax) - 4 || mx > px(0) + 4) { setHAoa(null); return; } let bi = 0; aoaPts.forEach(([y], i) => { if (Math.abs(px(y) - mx) < Math.abs(px(aoaPts[bi][0]) - mx)) bi = i; }); setHAoa(bi); };
  const luRows = (p: [number, number, number]): TipRow[] => {
    const [y, , x] = p, lu = (Math.atan2(x, Math.max(1, touch - y)) * 180) / Math.PI;
    return [
      [en ? "Lineup" : "Allineamento", `${lu > 0 ? "+" : ""}${dec(lu, 1)}°`, lv3(lu, T.lu, T.lu3)],
      [en ? "Off the centreline" : "Fuori asse", `${Math.abs(Math.round(x))} m ${x < 0 ? L.left : L.right}`, 0],
      [en ? "Distance" : "Distanza", `${dec(Math.max(0, -y) / NM, 2)} nm`, 0],
      ...aoaRow(nearV(aoaT, y)),
      ...(nearV(spdT, y) !== undefined ? [[en ? "Speed" : "Velocità", `${nearV(spdT, y)} kt`, 0] as TipRow] : []),
    ];
  };

  return (
    <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="opmodal-box wide pdeb">
        {/* Same header as the landing detail (Tommy 19/12): big grade, title · pilot, source; mission (a link), aircraft, ship, day/night, date. */}
        <div className="phead"><GSquare big p={pass} />
          <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}><h2 className="disp dtitle" style={{ margin: 0 }}>{L.title}{pass.pilot ? ` · ${who ?? shortPilot(pass.pilot)}` : ""}<span className={`gsrc${pass.auto ? "" : " lso"}`} style={{ marginLeft: 10, verticalAlign: "middle" }}>{pass.auto ? (pass.src ? L.dcsT : L.autoT) : `${L.lsoT}${pass.by ? ` · ${pass.by}` : ""}`}</span></h2>
            <div className="meta">{mission ? <>{event ? <a className="mlink" href={`/${lang}/operazioni/${encodeURIComponent(event)}`}>{mission}</a> : mission} · </> : ""}{acName(pass.ac)} · {pass.ship} · {pass.night ? L.night : L.day} · {date}</div></div></div>
        <div className="dgrid">
          <div className="dcard">
            <div className="lso">{pass.grade === "_OK_" ? <u>OK</u> : gradeLabel(pass.grade)} · {GRADE_STYLE[pass.grade][en ? "en" : "it"].toLowerCase()} <small className="meta">· {(() => { const v = passPoints(pass); return v === null ? st.pts : String(v).replace(".", en ? "." : ","); })()} {L.pts}{pass.wire ? ` · ${L.wire} ${pass.wire}` : ` · ${res}`}</small></div>
            {pass.comment && <div className="lsoc">{pass.comment}</div>}
            {bullets.length > 0 && <ul>{bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
            <p className="meta" style={{ fontSize: 12.5, margin: "6px 0 0" }}>{L.legend}</p>
          </div>
          <div className="dcard">
            <table className="kv"><tbody>
              <tr><td>{L.grade}</td><td><span className={`gsrc${pass.auto ? "" : " lso"}`}>{pass.auto ? (pass.src ? L.dcsT : L.autoT) : L.lsoT}</span>{!pass.auto && pass.by ? <span className="meta"> · {L.by} {pass.by}</span> : null}</td></tr>
              <tr><td>{L.pattern}</td><td>Case {pass.case === 1 ? "I" : "III"} · {pass.night ? L.night : L.day}{pass.shitHot ? ` · ${L.shitHot}` : ""}</td></tr>
              <tr><td>{L.acShip}</td><td>{acName(pass.ac)} · {pass.ship}</td></tr>
              {pass.brc !== undefined && <tr><td>{en ? "BRC · ship speed" : "BRC · velocità nave"}</td><td>{String(pass.brc).padStart(3, "0")}° · {pass.shipKt} kt</td></tr>}
              {pass.brc !== undefined && <tr><td>{en ? "Wind over the deck" : "Vento sul ponte"}</td><td>{pass.wFrom !== undefined && pass.wKt !== undefined && pass.shipKt !== undefined
                ? (() => { const w = ((pass.wFrom + 180) * Math.PI) / 180, b = (pass.brc * Math.PI) / 180; return `${Math.round(Math.hypot(pass.wKt * Math.sin(w) - pass.shipKt * Math.sin(b), pass.wKt * Math.cos(w) - pass.shipKt * Math.cos(b)))} kt`; })()
                : <span className="meta">{en ? "Not available" : "Non disponibile"}</span>}</td></tr>}
              {pass.brc !== undefined && pass.wFrom !== undefined && pass.wKt !== undefined && <tr><td>{en ? "Wind" : "Vento"}</td><td><WindRose brc={pass.brc} from={pass.wFrom} kt={pass.wKt} en={en} /></td></tr>}
              <tr><td>{L.groove}</td><td className={pass.groove !== undefined && (pass.groove < gLo || pass.groove > gHi) ? "ev-warn" : ""}>{pass.groove !== undefined ? `${pass.groove} s` : "—"}{grooveMark(pass.groove, pass.case) ? ` · ${grooveMark(pass.groove, pass.case)}` : ""} <span className="meta">({gLo}–{gHi} s)</span></td></tr>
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

        {!pass.track.length ? <p className="meta">{en ? "Only the DCS stats for this pass: the charts need the Tacview." : "Per questo passaggio ci sono solo le stats DCS: per i grafici serve il Tacview."}</p> : <>
        {/* Pattern (Case I) or approach (Case III). */}
        <div className="dgrid">
          {pass.case === 1 ? (
            <div className="chart" style={{ gridColumn: "1/-1" }}><span className="t">{L.top.toUpperCase()}</span>
              <svg viewBox={`0 0 ${TW} ${TH}`} width="100%" role="img" aria-label={L.top} style={{ touchAction: "pan-y", cursor: "crosshair" }} onPointerMove={onTop} onPointerDown={onTop} onPointerLeave={() => setHTop(null)}>
                <line x1={sx(yLo)} y1={sy(0)} x2={sx(0.9 * NM)} y2={sy(0)} stroke="#4a4c53" strokeDasharray="4 4" />
                <polygon points={[...outer, ...[...inner].reverse()].filter(([, y]) => y >= yLo).map(([x, y]) => `${sx(y)},${sy(x)}`).join(" ")} fill={C.std} fillOpacity={0.35} stroke={C.std} strokeOpacity={0.8} strokeLinejoin="round" />
                <polyline points={stdPath.filter(([, y]) => y >= yLo).map(([x, y]) => `${sx(y)},${sy(x)}`).join(" ")} fill="none" stroke={C.ok} strokeDasharray="5 5" />
                {/* The 180 (Tommy 19/12): where the approach turn starts, for a groove in the middle of the standard. */}
                <line x1={sx(outer.y180)} y1={sy(-abHi * NM - 120)} x2={sx(inner.y180)} y2={sy(-abLo * NM + 120)} stroke={C.ok} strokeWidth={2} />
                <text x={sx(outer.y180)} y={sy(-abHi * NM - 120) - 6} textAnchor="middle" fill={C.ok} fontSize="12" paintOrder="stroke" stroke="#1b1c20" strokeWidth={3}>{en ? "180 · start the turn" : "180 · inizio virata"}</text>
                <Ship to={(x, y) => { const [a, b] = toS([x, y]); return [sx(0) + (sx(b) - sx(0)) * 3, sy(0) + (sy(a) - sy(0)) * 3]; }} angled={ang} wires={wires} wire={pass.wire} />
                <defs><clipPath id={`${cid}top`}><rect x={0} y={0} width={TW} height={TH} /></clipPath></defs>
                <polyline clipPath={`url(#${cid}top)`} points={trS.map(([x, y]) => `${sx(y)},${sy(x)}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2.2} />
                {PT.map(([k, n]) => { const i = pass.pidx?.[k]; if (i === undefined || !trS[i] || !inTop(trS[i])) return null; const [x, y] = trS[i]; const up = x < 0 || k === "fortyfive", left = k === "fortyfive"; return <g key={k}><circle cx={sx(y)} cy={sy(x)} r={4.5} fill={C.line} /><text x={sx(y) + (left ? -8 : 0)} y={sy(x) + (up ? -11 : 21)} textAnchor={left ? "end" : "middle"} fill="#e8e8e8" fontSize="13" paintOrder="stroke" stroke="#1b1c20" strokeWidth={3}>{n}{ptVal(k) ? ` · ${ptVal(k)}` : ""}</text></g>; })}
                <text x={sx(0.9 * NM) + 6} y={sy(0) + 4} fill={C.mute} fontSize="12">{en ? "ship's course" : "rotta della nave"} →</text>
                {hTop !== null && trS[hTop] && <circle pointerEvents="none" cx={sx(trS[hTop][1])} cy={sy(trS[hTop][0])} r={5} fill="#fff" stroke="#16171b" strokeWidth={2} />}
              </svg>
              {hTop !== null && trS[hTop] && tipBox(trRows(hTop), (sx(trS[hTop][1]) / TW) * 100, (sy(trS[hTop][0]) / TH) * 100)}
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
                <ShipSide x0={fx(0)} y0={fy(0)} k={64 / 333} />
                {PH3.map(([i, n, col], j) => i !== undefined && far[i] && <g key={n}><circle cx={fx(far[i][0])} cy={fy(far[i][1])} r={4.5} fill={col} />{lab3(j, fx(far[i][0]), fy(far[i][1]), n, col)}</g>)}
              </svg>
              <p className="cap">{L.c3D}</p>
            </div>
          )}
          {pass.case === 1 ? (
            <div className="chart" style={{ gridColumn: "1/-1" }}><span className="t">{L.alt.toUpperCase()}</span>
              <svg viewBox={`0 0 ${aW} ${AH}`} width="100%" role="img" aria-label={L.alt} style={{ touchAction: "pan-y", cursor: "crosshair" }} onPointerMove={onAlt} onPointerDown={onAlt} onPointerLeave={() => setHAlt(null)}>
                {[0, 300, 600, 900].map((z) => <g key={z}><line x1={50} x2={aW - 30} y1={ay(z)} y2={ay(z)} stroke={C.grid} /><text x={8} y={ay(z) + 4} fill={C.mute} fontSize="12">{z}</text></g>)}
                {tTicks.map((t) => <text key={t} x={ax(a0 + t / DT)} y={AH - 8} fill={C.mute} fontSize="11.5" textAnchor="middle">{t === tEnd ? "0" : `${t - tEnd} s`}</text>)}
                {(() => { let last = -1e9, row = 0; return PT.map(([k, n]) => { const i = pass.pidx?.[k]; if (i === undefined || i < a0) return null; const sa = stdAlt[k]; row = ax(i) - last < 70 ? 1 - row : 0; last = ax(i); const ly = row ? 36 : 22; return <g key={k}>{sa && <rect x={ax(i) - 10} y={ay(sa[1])} width={20} height={Math.max(4, ay(sa[0]) - ay(sa[1]))} fill={C.std} fillOpacity={0.3} stroke={C.ok} strokeDasharray="2 2" />}<line x1={ax(i)} x2={ax(i)} y1={14} y2={AH - 30} stroke={C.grid} strokeDasharray="2 4" /><text x={ax(i) + 4} y={ly} fill="#e8e8e8" fontSize="12">{n}</text></g>; }); })()}
                <polyline points={talt.map((z, j) => `${ax(a0 + j)},${ay(z)}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2} />
                {hAlt !== null && <g pointerEvents="none"><line x1={ax(a0 + hAlt)} x2={ax(a0 + hAlt)} y1={14} y2={AH - 30} stroke="#cacaca" /><circle cx={ax(a0 + hAlt)} cy={ay(talt[hAlt])} r={5} fill="#fff" stroke="#16171b" strokeWidth={2} /></g>}
              </svg>
              {hAlt !== null && tipBox(trRows(a0 + hAlt), (ax(a0 + hAlt) / aW) * 100, (ay(talt[hAlt]) / AH) * 100)}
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
          <span className="schips" style={{ marginLeft: "auto" }}><span className="meta" style={{ marginRight: 6 }}>{L.dist}</span>{OPTS.map(([d, t]) => <button key={t} type="button" className={range0 === d ? "on" : ""} onClick={() => setRange(d)}>{t}</button>)}</span>
        </div>
        <div className="chart"><span className="t">{L.gs.toUpperCase()}</span><span className="schips" style={{ position: "absolute", right: 12, top: 8 }}>{(["exp", "real"] as const).map((m) => <button key={m} type="button" className={gsMode === m ? "on" : ""} onClick={() => setGsMode(m)}>{m === "exp" ? (en ? "Expanded" : "Espansa") : (en ? "Real" : "Realistica")}</button>)}</span>
          <svg viewBox={`0 0 ${W} ${HG}`} width="100%" role="img" aria-label={L.gs} style={{ touchAction: "pan-y", cursor: "crosshair" }} onPointerMove={onHov} onPointerDown={onHov} onPointerLeave={() => setHov(null)}>
            {marks(HG)}
            {IFLOLS.map(([t, col, dash]) => <line key={t} x1={px(touch)} y1={gz(0)} x2={px(-dmax)} y2={gz(slopeFt(glide + ex(t), -dmax))} stroke={col} strokeDasharray={dash} strokeWidth={t === 0 ? 1.4 : 0.9} strokeOpacity={t === 0 || Math.abs(t) > 0.84 ? 1 : 0.7} />)}
            {clip(HG)}{shown.length > 1 ? <polyline clipPath={`url(#${cid}${HG})`} points={gsLine.map((p) => `${px(p[0])},${gz(dispZ(p))}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2.2} /> : <text x={W / 2} y={HG / 2} fill={C.mute} textAnchor="middle">{L.noData}</text>}
            {entryY(gz, dispZ)}
            <ShipSide x0={px(0)} y0={gz(0)} k={64 / 333} />
            {hp && <g pointerEvents="none"><line x1={px(hp[0])} x2={px(hp[0])} y1={14} y2={HG - 18} stroke="#cacaca" /><circle cx={px(hp[0])} cy={gz(dispZ(hp))} r={5} fill="#fff" stroke="#16171b" strokeWidth={2} /></g>}
          </svg>
          {hovBox}
          <p className="cap" style={{ margin: "2px 8px 4px" }}><span style={{ color: C.ok }}>— {glide}°</span><span style={{ marginLeft: 14, color: C.warn }}>{en ? "- - amber cells" : "- - celle ambra"}</span><span style={{ marginLeft: 14, color: C.bad }}>{en ? "- - red cells (low)" : "- - celle rosse (basso)"}</span><span style={{ marginLeft: 14, color: C.mute }}>{en ? `12 IFLOLS cells, limits ±0.85°${`, fan ×${GKu}`}` : `12 celle IFLOLS, limiti ±0,85°${`, raggiera ×${String(GKu).replace(".", ",")}`}`}</span></p>
        </div>
        <div className="chart"><span className="t">{L.lu.toUpperCase()}</span><span className="schips" style={{ position: "absolute", right: 12, top: 8 }}>{(["exp", "real"] as const).map((m) => <button key={m} type="button" className={gsMode === m ? "on" : ""} onClick={() => setGsMode(m)}>{m === "exp" ? (en ? "Expanded" : "Espansa") : (en ? "Real" : "Realistica")}</button>)}</span>
          <svg viewBox={`0 0 ${W} ${H1}`} width="100%" role="img" aria-label={L.lu} style={{ touchAction: "pan-y", cursor: "crosshair" }} onPointerMove={onLu} onPointerDown={onLu} onPointerLeave={() => setHLu(null)}>
            {marks(H1)}
            <text x={px(-dmax) + 4} y={30} fill={C.mute} fontSize="11">{L.left}</text><text x={px(-dmax) + 4} y={H1 - 26} fill={C.mute} fontSize="11">{L.right}</text>
            {LRLS.map(([a0, a1, col, op], i) => <polygon key={`l${i}`} clipPath={`url(#${cid}${H1 + 1})`} points={`${px(0)},${ly(0)} ${px(-dmax)},${ly(lat(a0))} ${px(-dmax)},${ly(lat(a1))}`} fill={col} fillOpacity={op} />)}
            {[0.5, 0.75, 4, 6].flatMap((a) => [a, -a]).map((a) => <line key={a} clipPath={`url(#${cid}${H1 + 1})`} x1={px(0)} y1={ly(0)} x2={px(-dmax)} y2={ly(lat(a))} stroke={Math.abs(a) === 0.5 ? C.warn : a > 0 ? C.ok : C.bad} strokeDasharray={Math.abs(a) <= 0.75 ? undefined : Math.abs(a) === 4 ? "8 5" : "2 3"} strokeWidth={0.9} strokeOpacity={0.8} />)}
            <line x1={px(-dmax)} x2={px(0)} y1={ly(0)} y2={ly(0)} stroke={C.warn} strokeDasharray="6 5" strokeOpacity={0.6} />
            {clip(H1 + 1)}{shown.length > 1 && <polyline clipPath={`url(#${cid}${H1 + 1})`} points={finalSeg.map(([y, , x]) => `${px(y)},${ly(Math.max(-luMax * 3, Math.min(luMax * 3, x)))}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2.2} />}
            {entryY(ly, (p) => p[2])}
            <Ship to={(x, y) => [px(0) + y * 0.2, ly(0) + x * 0.2]} angled={num(P, "angled")} wires={wires} wire={pass.wire} />
            {hLu !== null && luPts[hLu] && <g pointerEvents="none"><line x1={px(luPts[hLu][0])} x2={px(luPts[hLu][0])} y1={14} y2={H1 - 18} stroke="#cacaca" /><circle cx={px(luPts[hLu][0])} cy={ly(Math.max(-luMax * 3, Math.min(luMax * 3, luPts[hLu][2])))} r={5} fill="#fff" stroke="#16171b" strokeWidth={2} /></g>}
          </svg>
          {hLu !== null && luPts[hLu] && tipBox(luRows(luPts[hLu]), (px(luPts[hLu][0]) / W) * 100, (ly(Math.max(-luMax, Math.min(luMax, luPts[hLu][2]))) / H1) * 100)}
          <p className="cap" style={{ margin: "2px 8px 4px" }}>{en ? "LRLS laser: amber steady ±0.5° · red (left) / green (right) steady to 0.75°, slow flashing to 4°, fast flashing to 6° · solid line = steady, long dashes = slow flashing, dots = fast flashing" : "Laser LRLS: ambra fisso ±0,5° · rosso (sinistra) / verde (destra) fisso fino a 0,75°, lampeggio lento fino a 4°, veloce fino a 6° · riga continua = fisso, trattini lunghi = lampeggio lento, puntini = lampeggio veloce"}</p>
        </div>
        <div className="chart"><span className="t">{L.aoaT.toUpperCase()}</span>
          {SECS.some((k) => pass.pts[k]?.aoa !== undefined) || pass.aoaS?.length ? (
            <svg viewBox={`0 0 ${W} 170`} width="100%" role="img" aria-label={L.aoaT} style={{ touchAction: "pan-y", cursor: "crosshair" }} onPointerMove={onAoa} onPointerDown={onAoa} onPointerLeave={() => setHAoa(null)}>
              {(() => { const ay2 = (v: number) => 150 - ((v - 5.5) / 5) * 130; const xs = (k: Sec) => px(-Math.min(SEC_D[k], dmax)); return <>
                <rect x={px(-dmax)} y={ay2(aw[1])} width={px(0) - px(-dmax)} height={ay2(aw[0]) - ay2(aw[1])} fill={C.std} fillOpacity={0.22} />
                {/* Limits of the calls from Standard e parametri: amber = (F)/(SLO) from here, red = F/SLO from here (Tommy 19/12). */}
                {[[aw[0] - T.ao[0], C.warn], [aw[1] + T.ao[0], C.warn], [aw[0] - T.ao[1], C.bad], [aw[1] + T.ao[1], C.bad]].map(([v, col]) => <g key={`${v}`}><line x1={px(-dmax)} x2={px(0)} y1={ay2(v as number)} y2={ay2(v as number)} stroke={col as string} strokeOpacity={0.8} strokeDasharray={col === C.warn ? "4 4" : undefined} /><text x={col === C.warn ? px(0) + 6 : 6} y={ay2(v as number) + 4} fill={C.mute} fontSize="11">{(v as number).toFixed(1)}°</text></g>)}
                <line x1={px(-dmax)} x2={px(0)} y1={ay2(aoa)} y2={ay2(aoa)} stroke={C.ok} strokeDasharray="6 5" /><text x={6} y={ay2(aoa) + 4} fill={C.ok} fontSize="11">{aoa}°</text>
                {clip(170)}
                {aoaT.length ? <polyline clipPath={`url(#${cid}170)`} points={aoaT.map(([y, v]) => `${px(y)},${ay2(Math.max(3, Math.min(12, v)))}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2} />
                  : <polyline points={SECS.filter((k) => pass.pts[k]?.aoa !== undefined).map((k) => `${xs(k)},${ay2(pass.pts[k]!.aoa!)}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2} />}
                {SECS.map((k) => pass.pts[k]?.aoa !== undefined && <g key={k}><circle cx={xs(k)} cy={ay2(pass.pts[k]!.aoa!)} r={4} fill={tipCol(aoaDev(pass.pts[k]!.aoa!, aw, T)) === "#fff" ? C.ok : tipCol(aoaDev(pass.pts[k]!.aoa!, aw, T))} /><text x={xs(k)} y={166} fill={C.mute} fontSize="12" textAnchor="middle">{k} · {pass.pts[k]!.aoa}°</text></g>)}
                {hAoa !== null && aoaPts[hAoa] && <g pointerEvents="none"><line x1={px(aoaPts[hAoa][0])} x2={px(aoaPts[hAoa][0])} y1={8} y2={150} stroke="#cacaca" /><circle cx={px(aoaPts[hAoa][0])} cy={ay2(Math.max(3, Math.min(12, aoaPts[hAoa][1])))} r={5} fill="#fff" stroke="#16171b" strokeWidth={2} /></g>}
              </>; })()}
            </svg>
          ) : <p className="meta" style={{ padding: "26px 12px 12px", margin: 0 }}>{L.noAoa}</p>}
          {hAoa !== null && aoaPts[hAoa] && (() => { const [y, v] = aoaPts[hAoa]; const kt = nearV(spdT, y); return tipBox([...aoaRow(v), [en ? "Distance" : "Distanza", `${dec(Math.max(0, -y) / NM, 2)} nm`, 0], ...(kt !== undefined ? [[en ? "Speed" : "Velocità", `${kt} kt`, 0] as TipRow] : [])], (px(y) / W) * 100, ((150 - ((Math.max(3, Math.min(12, v)) - 5.5) / 5) * 130) / 170) * 100); })()}
        </div>
        <div className="chart"><span className="t">{L.ramp.toUpperCase()}</span>
          <svg viewBox={`0 0 ${RW} ${RH}`} width="100%" role="img" aria-label={L.ramp}>
            {[0, 20, 40, 60].map((z) => <text key={z} x={6} y={ry(z) + 4} fill={C.mute} fontSize="11">{z} ft</text>)}
            <svg x={0} y={0} width={RW} height={RH} overflow="hidden"><ShipSide x0={rx(0)} y0={ry(0)} k={SK} far /></svg>
            {wires.map((w, i) => <g key={i}><line x1={rxd(w)} x2={rxd(w)} y1={ry(0) - 7} y2={ry(0) + 3} stroke={pass.wire === i + 1 ? C.ok : "#cacaca"} strokeWidth={pass.wire === i + 1 ? 3 : 1.5} /><text x={rxd(w)} y={ry(0) - 11} fill={pass.wire === i + 1 ? C.ok : C.mute} fontSize="11" textAnchor="middle">{i + 1}</text></g>)}
            <polyline points={`${rx(-160)},${ry(Math.tan((glide * Math.PI) / 180) * (touch + 160) * FT)} ${rx(0)},${ry(Math.tan((glide * Math.PI) / 180) * touch * FT)} ${rxd(touch)},${ry(0)}`} fill="none" stroke={C.ok} strokeDasharray="6 5" />
            {near.length > 1 && <polyline points={[...near.map(([y, z]) => `${rxd(y)},${ry(Math.max(0, z - DK))}`), ...(pass.wire ? [`${rxd(wires[pass.wire - 1])},${ry(0)}`] : [])].join(" ")} fill="none" stroke={C.line} strokeWidth={2.2} />}
            <line x1={rx(0)} x2={rx(0)} y1={ry(0)} y2={ry(60)} stroke={C.grid} strokeDasharray="3 3" />
            {pass.ramp !== undefined && <><circle cx={rx(0)} cy={ry(pass.ramp)} r={4.5} fill={pass.ramp >= 10 && pass.ramp <= 20 ? C.ok : C.warn} /><text x={rx(0) - 8} y={24} textAnchor="end" fill={pass.ramp >= 10 && pass.ramp <= 20 ? C.ok : C.warn} fontSize="13" fontWeight={600}>{pass.ramp} ft {L.hook} ({L.rampIdeal} ≈ 14 ft)</text></>}
            <text x={rx(0) - 4} y={RH - 6} fill={C.mute} fontSize="11" textAnchor="end">AR</text>
          </svg>
        </div>
        {/* At the contact with the deck (Tommy 19/12): for information only, not part of the grade; at the bottom, not a primary item. */}
        {pass.tdc && <div className="skp lkp gtdc">
          <div><b>{pass.tdc.fpm}</b><span>{en ? "ft/min at the contact" : "ft/min al contatto"}</span><small>{en ? "relative to the deck" : "rispetto al ponte"}</small></div>
          <div><b>{pass.tdc.g > 1.001 ? dec(pass.tdc.g, 2) : "—"}</b><span>{en ? "G at the contact (estimated)" : "G al contatto (stimati)"}</span></div>
          <div><b>{pass.tdc.pitch !== undefined ? `${dec(pass.tdc.pitch, 1)}°` : "—"}</b><span>{en ? "pitch" : "assetto"}</span></div>
          <div><b>{pass.tdc.kt} kt</b><span>{en ? "speed over the deck" : "velocità sul ponte"}</span><small>{en ? "relative to the ship" : "rispetto alla nave"}</small></div>
        </div>}
        <div className="wrow" style={{ display: "flex", marginTop: 12 }}><button type="button" className="btn s o" onClick={onClose}>{L.close}</button></div>
        </>}
      </div>
    </div>
  );
}
