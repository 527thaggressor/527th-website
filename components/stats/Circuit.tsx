"use client";
// Visual circuit after the overhead break (Tommy 9/12/2026, design preview): read from the
// approach path of the landing (metres along/right of the runway axis from the touchdown,
// feet, knots), graded 5 → 1 like the landing on the standard of the aircraft's family:
// USAF overhead pattern (most aircraft) or the Navy field pattern (FCLP, carrier aircraft).
import { useState } from "react";
import type { RunwayLanding, ApproachPt } from "@/lib/landing";

const FT = 3.28084, NM = 1852, KT = 0.514444;
const rad = (d: number) => (d * Math.PI) / 180, deg = (r: number) => (r * 180) / Math.PI;
const q = (n: number) => Math.round(n * 10) / 10;
type L = "it" | "en";

export type Family = "usaf" | "navy";
type Win = [number, number];
export const CIRCUIT_STD: Record<Family, { name: Record<L, string>; src: string; init: Win; spd: Win; brk: Win; dw: Win; abeam: Win; perch?: Win; p90?: Win; roll: Win; rollH: Win; fin: Win }> = {
  usaf: { name: { it: "Overhead USAF", en: "USAF overhead" }, src: "AFMAN 11-2F-16 v3 / guide F-16 (codex UOAF, 87th)",
    init: [1400, 1600], spd: [280, 320], brk: [0, 0.5], dw: [1400, 1600], abeam: [0.75, 1.25], perch: [40, 50], roll: [0.5, 1.2], rollH: [250, 450], fin: [15, 40] },
  navy: { name: { it: "Field break Marina (FCLP)", en: "Navy field break (FCLP)" }, src: "CNATRA P-1238 / P-1211 (FCLP)",
    init: [700, 900], spd: [250, 300], brk: [0, 0.5], dw: [550, 650], abeam: [0.9, 1.1], p90: [400, 500], roll: [0.4, 0.8], rollH: [325, 375], fin: [15, 18] },
};
export const familyOf = (ac: string): Family => /F\/A-18|Hornet|F-14|Tomcat|AV-8|Harrier|A-4|Skyhawk|Su-33|T-45/i.test(ac) ? "navy" : "usaf";

type Pt = { t: number; a: number; c: number; h: number; kt: number; hdg: number };
/** The path with time (s, from the first point) and heading (deg, 0 = landing direction). */
function timed(path: ApproachPt[], along0: number): Pt[] {
  const out: Pt[] = []; let t = 0;
  for (let i = 0; i < path.length; i++) {
    const p = path[i], prev = path[i - 1];
    if (prev) { const ds = Math.hypot(p[0] - prev[0], p[1] - prev[1]); t += ds / Math.max(30, ((p[3] + prev[3]) / 2) * KT); }
    const nx = path[Math.min(path.length - 1, i + 1)], pv = path[Math.max(0, i - 1)];
    out.push({ t, a: p[0] + along0, c: p[1], h: p[2], kt: p[3], hdg: (deg(Math.atan2(nx[1] - pv[1], nx[0] - pv[0])) + 360) % 360 });
  }
  return out;
}

export type Circuit = { fam: Family; brk: Pt; dw: { h: number; c: number; kt: number }; abeam: Pt; perch: Pt & { ang: number }; p90: Pt; roll: Pt; td: Pt; pts: Pt[];
  items: { k: string; it: string; en: string; v: number; win: Win; unit: string; level: 0 | 1 | 2 }[]; grade: number };

/** The circuit, or undefined when the landing didn't come from an overhead break. Along = from the threshold. */
export function readCircuit(land: RunwayLanding, ac: string): Circuit | undefined {
  const rw = land.rw; if (!rw || !land.path?.length) return undefined;
  const pts = timed(land.path, rw.along);
  const bi = pts.findIndex((p, i) => i > 0 && p.h > 500 && Math.abs(((p.hdg + 180) % 360) - 180) > 20 && pts[i - 1].a > -2500 && Math.abs(pts[i - 1].c) < 500);
  if (bi < 0) return undefined;
  const dwPts = pts.slice(bi).filter((p) => Math.abs(((p.hdg - 180 + 540) % 360) - 180) < 12);
  if (dwPts.length < 3) return undefined;
  const fam = familyOf(ac), S = CIRCUIT_STD[fam];
  const brk = pts[bi - 1];
  const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const dw = { h: avg(dwPts.map((p) => p.h)), c: avg(dwPts.map((p) => Math.abs(p.c))), kt: avg(dwPts.map((p) => p.kt)) };
  const lastDw = dwPts[dwPts.length - 1];
  const after = pts.slice(pts.indexOf(lastDw));
  const abeam = dwPts.reduce((b, p) => (Math.abs(p.a) < Math.abs(b.a) ? p : b), dwPts[0]);
  const perch = { ...lastDw, ang: deg(Math.atan2(Math.abs(lastDw.c), Math.max(1, -lastDw.a))) };
  const p90 = after.reduce((b, p) => (Math.abs(Math.abs(((p.hdg + 180) % 360) - 180) - 90) < Math.abs(Math.abs(((b.hdg + 180) % 360) - 180) - 90) ? p : b), after[0]);
  const roll = after.find((p) => Math.abs(((p.hdg + 180) % 360) - 180) < 8 && Math.abs(p.c) < 60) ?? after[after.length - 1];
  const td = pts[pts.length - 1];
  const lev = (v: number, w: Win, tol: number): 0 | 1 | 2 => { const out = v < w[0] ? w[0] - v : v > w[1] ? v - w[1] : 0; return out === 0 ? 0 : out <= tol ? 1 : 2; };
  const items: Circuit["items"] = [];
  const add = (k: string, it: string, en: string, v: number, win: Win, unit: string, tol: number) => items.push({ k, it, en, v, win, unit, level: lev(v, win, tol) });
  add("init", "Quota all'initial", "Height at the initial", Math.round(brk.h), S.init, "ft", 150);
  add("spd", "Velocità all'initial", "Speed at the initial", Math.round(brk.kt), S.spd, "kt", 20);
  add("brk", "Punto della break (frazione di pista)", "Break point (fraction of the runway)", q(Math.max(0, brk.a) / rw.len), S.brk, "", 0.25);
  add("dw", "Quota in sottovento", "Downwind height", Math.round(dw.h), S.dw, "ft", 150);
  add("abeam", "Distanza al traverso", "Abeam distance", Math.round((dw.c / NM) * 100) / 100, S.abeam, "nm", 0.25);
  if (S.perch) add("perch", "Perch: soglia a … gradi dietro", "Perch: threshold … degrees behind", Math.round(perch.ang), S.perch, "°", 10);
  if (S.p90) add("p90", "Quota alla 90°", "Height at the 90°", Math.round(p90.h), S.p90, "ft", 75);
  add("roll", "Fine virata in finale (distanza)", "Rolled out on final (distance)", Math.round((-roll.a / NM) * 100) / 100, S.roll, "nm", 0.3);
  add("rollH", "Quota a fine virata", "Height rolled out", Math.round(roll.h), S.rollH, "ft", 100);
  add("fin", fam === "navy" ? "Groove (secondi in finale)" : "Finale ad ali livellate (s)", fam === "navy" ? "Groove (seconds on final)" : "Wings-level final (s)", Math.round(td.t - roll.t), S.fin, "s", 5);
  const grade = Math.max(1, Math.round(5 - items.reduce((s, x) => s + (x.level === 0 ? 0 : x.level === 1 ? 0.5 : 1.5), 0)));
  return { fam, brk, dw, abeam, perch, p90, roll, td, pts, items, grade };
}

const COL = ["#6fd897", "#f3b223", "#ff6b78"];
const RC: Record<number, [string, string]> = { 5: ["#0f6b37", "#fff"], 4: ["#1d8f4a", "#fff"], 3: ["#c99a1c", "#1a1a1a"], 2: ["#7a4b2a", "#fff"], 1: ["#b3202e", "#fff"] };

export function CircuitView({ land, ac, lang }: { land: RunwayLanding; ac: string; lang: L }) {
  const [famSel, setFam] = useState<Family | null>(null);
  const c0 = readCircuit(land, ac);
  if (!c0) return null;
  const c = famSel && famSel !== c0.fam ? readCircuit(land, famSel === "navy" ? "F/A-18C" : "F-16C")! : c0;
  const S = CIRCUIT_STD[c.fam], rw = land.rw!;
  const it = lang === "it";
  // top-down: along (x) and cross (y), same scale
  const W = 1140, H = 300, minA = Math.min(...c.pts.map((p) => p.a), -S.roll[1] * NM - 300), maxA = Math.max(rw.len, ...c.pts.map((p) => p.a)) + 300;
  const maxC = Math.max(S.abeam[1] * NM, ...c.pts.map((p) => Math.abs(p.c))) + 300;
  const side = Math.sign(c.dw.c === 0 ? -1 : c.pts.find((p) => Math.abs(p.c) > 800)?.c ?? -1);
  const sc = Math.min((W - 60) / (maxA - minA), (H - 50) / (maxC + 300));
  const X = (a: number) => q(30 + (a - minA) * sc), Y = (v: number) => q(H - 40 - (v + 300) * sc);   // v: metres out to the circuit side
  const std = (() => { // the standard racetrack, dashed
    const r = ((S.abeam[0] + S.abeam[1]) / 2) * NM / 2, b = rw.len * 0.25, rollA = -((S.roll[0] + S.roll[1]) / 2) * NM;
    const pts: string[] = [];
    for (let a = -5 * NM / 2; a <= b; a += 100) pts.push(`${X(a)},${Y(0)}`);
    for (let k = 0; k <= 18; k++) { const th = Math.PI * (k / 18); pts.push(`${X(b + r * Math.sin(th))},${Y((r - r * Math.cos(th)))}`); }
    for (let a = b; a >= rollA; a -= 100) pts.push(`${X(a)},${Y(2 * r)}`);
    for (let k = 0; k <= 18; k++) { const th = Math.PI * (k / 18); pts.push(`${X(rollA - r * Math.sin(th))},${Y(r + r * Math.cos(th))}`); }
    for (let a = rollA; a <= 0; a += 100) pts.push(`${X(a)},${Y(0)}`);
    return pts.join(" ");
  })();
  const marks: [Pt, string][] = [[c.brk, "break"], [c.abeam, it ? "traverso" : "abeam"], [c.perch, "perch"], [c.p90, "90°"], [c.roll, it ? "in finale" : "rolled out"]];
  // height along the circuit, by time from 5 s before the break
  const t0 = c.brk.t - 5, t1 = c.td.t, HW = 1140, HH = 220, pl = 54, pb = 24;
  const hMax = Math.ceil((Math.max(...c.pts.filter((p) => p.t >= t0).map((p) => p.h), S.init[1]) + 100) / 250) * 250;
  const tx = (t: number) => q(pl + ((t - t0) / (t1 - t0)) * (HW - pl - 16)), hy = (h: number) => q(HH - pb - (h / hMax) * (HH - pb - 12));
  const seg = (ta: number, tb: number, w: Win, k: string) => <rect key={k} x={tx(ta)} y={hy(w[1])} width={Math.max(0, tx(tb) - tx(ta))} height={hy(w[0]) - hy(w[1])} fill="#1d8f4a" opacity={0.22} />;
  const [rb, rf] = RC[c.grade];
  return (
    <div className="pn full"><span className="t">{it ? "Circuito a vista" : "Visual circuit"} · {S.name[lang]}</span>
      <span className="chips">{(["usaf", "navy"] as Family[]).map((f) => <button key={f} type="button" className={c.fam === f ? "on" : ""} onClick={() => setFam(f)}>{CIRCUIT_STD[f].name[lang]}</button>)}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "30px 2px 4px" }}>
        <span style={{ width: 40, height: 40, borderRadius: "50%", background: rb, color: rf, display: "grid", placeItems: "center", font: "700 20px var(--display)" }}>{c.grade}</span>
        <span className="meta">{it ? `Voto del circuito ${c.grade}, a parte da quello dell'atterraggio. Standard ${S.name.it}: si cambia in Standard e parametri.` : `Circuit grade ${c.grade}, apart from the landing's. Standard: ${S.name.en}, editable in Standards and parameters.`}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%">
        <rect x={0} y={0} width={W} height={H} fill="#22271f" />
        <rect x={X(0)} y={Y(25)} width={rw.len * sc} height={Math.max(4, 50 * sc)} fill="#3b3d44" stroke="#fff" strokeWidth={0.6} />
        <polyline points={std} fill="none" stroke="#6fd897" strokeDasharray="6 5" strokeWidth={1.4} opacity={0.8} />
        <polyline points={c.pts.map((p) => `${X(p.a)},${Y(p.c * side)}`).join(" ")} fill="none" stroke="#ec1b30" strokeWidth={2.2} />
        {marks.map(([p, n]) => <g key={n}><circle cx={X(p.a)} cy={Y(p.c * side)} r={4} fill="#fff" /><text x={X(p.a) + 7} y={Y(p.c * side) - 7} fill="#fff" fontSize={11.5}>{n} · {Math.round(p.h)} ft · {Math.round(p.kt)} kt</text></g>)}
        <text x={W - 10} y={H - 10} fill="#9a9ea6" fontSize={10.5} textAnchor="end">{it ? "tratteggio verde = circuito standard · rosso = il tuo" : "green dashes = standard circuit · red = yours"}</text>
      </svg>
      <span className="t" style={{ position: "static", display: "block", margin: "14px 0 4px" }}>{it ? "Quota lungo il circuito" : "Height along the circuit"}</span>
      <svg viewBox={`0 0 ${HW} ${HH}`} width="100%">
        {seg(t0, c.brk.t + 2, S.init, "i")}{seg(c.abeam.t - 15, c.perch.t, S.dw, "d")}
        {S.p90 && seg(c.p90.t - 3, c.p90.t + 3, S.p90, "9")}{seg(c.roll.t - 3, c.roll.t + 3, S.rollH, "r")}
        {Array.from({ length: hMax / 250 + 1 }, (_, k) => k * 250).filter((h) => h % 500 === 0).map((h) => <g key={h}><line x1={pl} x2={HW - 16} y1={hy(h)} y2={hy(h)} stroke="#2c2f36" /><text x={pl - 6} y={hy(h) + 4} fill="#9a9ea6" fontSize={10} textAnchor="end">{h} ft</text></g>)}
        {marks.map(([p, n]) => <g key={n}><line x1={tx(p.t)} x2={tx(p.t)} y1={12} y2={HH - pb} stroke="#5b6170" strokeDasharray="3 4" /><text x={tx(p.t) + 4} y={22} fill="#9a9ea6" fontSize={10.5}>{n}</text></g>)}
        <polyline points={c.pts.filter((p) => p.t >= t0).map((p) => `${tx(p.t)},${hy(p.h)}`).join(" ")} fill="none" stroke="#ec1b30" strokeWidth={2.2} />
        {Array.from({ length: Math.floor((t1 - t0) / 15) + 1 }, (_, k) => k * 15).map((s) => <text key={s} x={tx(t0 + s)} y={HH - 6} fill="#9a9ea6" fontSize={10} textAnchor="middle">{s} s</text>)}
      </svg>
      <table className="stbl" style={{ marginTop: 10 }}><thead><tr><th>{it ? "Voce" : "Item"}</th><th>Standard</th><th>{it ? "Tuo" : "Yours"}</th><th>{it ? "Punti" : "Points"}</th></tr></thead>
        <tbody>{c.items.map((x) => <tr key={x.k}><td>{it ? x.it : x.en}</td><td>{x.win[0].toLocaleString(lang)}–{x.win[1].toLocaleString(lang)} {x.unit}</td><td style={{ color: COL[x.level] }}>{x.v.toLocaleString(lang)} {x.unit}</td><td style={{ color: COL[x.level] }}>{x.level === 0 ? "—" : x.level === 1 ? "−0,5" : "−1,5"}</td></tr>)}</tbody></table>
      <p className="meta cap">{it ? `Fonte: ${S.src}. Velivoli imbarcati (Hornet, Tomcat, Harrier, A-4) con lo standard Marina, gli altri con l'overhead USAF.` : `Source: ${S.src}. Carrier aircraft (Hornet, Tomcat, Harrier, A-4) on the Navy standard, the others on the USAF overhead.`}</p>
    </div>
  );
}
