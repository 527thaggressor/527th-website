"use client";
// The charts of the landing detail, with the values Tommy set on the "Taratura viste
// atterraggio" and "Taratura pista ICAO" previews (9/12/2026): each has Reale and Espansa
// (same picture for everyone, chosen by us), the runway its ICAO marks by length class.
import { useState } from "react";
import { approachRef, finalLeg, tdzOf, zonesOf, zoneAt, type RunwayLanding, type OnRunway } from "@/lib/landing";
import { range, type Params } from "@/lib/stats-params";
import { marksOf, tdzPairs, thrStripes } from "@/lib/runway-marks";

type L = "it" | "en";
type Mode = "real" | "exp";
const FT = 3.28084, NM = 1852;
const rad = (d: number) => (d * Math.PI) / 180;
const q = (n: number) => Math.round(n * 10) / 10;
const C = { ok: "#6fd897", warn: "#c99a1c", bad: "#b3202e", red: "#ec1b30", mute: "#9a9ea6", grid: "#2c2f36", ax: "#5b6170", grey: "#55575f" };
export const f1 = (v: number, lang: L, d = 1) => v.toLocaleString(lang === "en" ? "en-GB" : "it-IT", { maximumFractionDigits: d, minimumFractionDigits: 0 });
const f2 = (n: number, lang: L) => f1(Math.round(n * 100) / 100, lang, 2);

// Tommy's settings (db of the previews, 9/12 10:10 and 10:54).
const VIEW = {
  prof: { G: 3, dot: 0.35, nd: 2, real: { a: 20, E: 1.5 }, exp: { a: 20, E: 2.5 } },
  lat: { open: 4.8, st: 300, real: 1, exp: 2 },
  vis: { lines: [15, 30, 50, 100, 150], green: 15, amber: 45, span: 155, real: 1, exp: 2 },
  pitch: { real: 1, exp: 2 }, drift: { real: 1, exp: 4.5 }, aoa: { pad: 2, real: 2, exp: 4, flare: 50 },
  rwy: { sy: 2 },
};

const V = {
  it: {
    real: "Reale", exp: "Espansa", dotW: "dot", onGlide: "in glideslope", centre: "asse pista", sx: "sx", dx: "dx", rw: "pista", visual: "A vista",
    profR: "Reale: angoli veri ×1,5; a destra le quote della glideslope (esatte sulla linea verde), sul volo la quota vera dell'aereo a ogni nm.", profX: "Espansa: scostamenti dalla glideslope ×2,5 per vedere i dettagli; niente piedi.",
    profD: "Glideslope 3°, 1 dot = 0,35° come l'indicatore ILS.",
    latD: "I dot partono a raggiera dalla stazione, come sullo strumento: ILS 1,25° per dot, VOR e TACAN 5° per dot (approssimati).", latV: "A vista: linee a 15, 30, 50, 100 e 150 m dall'asse pista.", latNo: "Senza la pista si vede solo lo scostamento dall'asse della corsa a terra.",
    hgt: "Quota", dist: "Distanza", aoa: "Angolo d'attacco", spd: "Velocità", vs: "Rateo di discesa",
    aoaD: "La banda è la finestra dell'AoA in avvicinamento del velivolo: si vota da 1 nm fino a 50 ft. Dalla linea tratteggiata comincia la flare: lì l'AoA sale apposta e non conta.", flare: "inizio flare · 50 ft", winB: "finestra",
    nose: "muso", track: "traiettoria", horizon: "orizzonte", desc: "discesa", ideal: "AoA ideale", idealNose: "muso ideale", speedTd: "velocità al contatto", rateTd: "rateo al contatto", pitch: "assetto", angX: "angoli ×", drift: "deriva", left: "a sx", right: "a dx",
    driftD: "Verde: in finestra, ambra: un po' fuori (limiti del voto).",
    off: "fuori pista", short2: "molto corto", short1: "un po' corto", ok: "ottimale", long1: "un po' lungo", long2: "molto lungo", L: "oltre TDZ · L",
    thr: "soglia", aimC: "centro aiming point", tdzE: "fine TDZ", contact: "contatto", fromThr: "dalla soglia", fromAim: "dal centro dell'aiming point", whole: "pista intera", zoom: "riquadro = zoom (larghezza ×2)",
  },
  en: {
    real: "Real", exp: "Expanded", dotW: "dot", onGlide: "on glideslope", centre: "centreline", sx: "L", dx: "R", rw: "runway", visual: "Visual",
    profR: "Real: true angles ×1.5; on the right the glideslope's heights (exact on the green line), on the flight the aircraft's true height at each nm.", profX: "Expanded: deviations from the glideslope ×2.5 to see the detail; no feet.",
    profD: "3° glideslope, 1 dot = 0.35° as the ILS indicator.",
    latD: "The dots come out of the station, as on the instrument: ILS 1.25° per dot, VOR and TACAN 5° per dot (approximate).", latV: "Visual: lines at 15, 30, 50, 100 and 150 m from the centreline.", latNo: "Without the runway only the offset from the rollout axis shows.",
    hgt: "Height", dist: "Distance", aoa: "Angle of attack", spd: "Speed", vs: "Sink rate",
    aoaD: "The band is the aircraft's approach AoA window: graded from 1 nm down to 50 ft. From the dashed line the flare starts: the AoA rises on purpose there and doesn't count.", flare: "flare start · 50 ft", winB: "window",
    nose: "nose", track: "track", horizon: "horizon", desc: "descent", ideal: "ideal AoA", idealNose: "ideal nose", speedTd: "speed at the contact", rateTd: "rate at the contact", pitch: "pitch", angX: "angles ×", drift: "drift", left: "left", right: "right",
    driftD: "Green: in the window, amber: a little out (the grading limits).",
    off: "off the runway", short2: "well short", short1: "a little short", ok: "optimal", long1: "a little long", long2: "well long", L: "past the TDZ · L",
    thr: "threshold", aimC: "aiming point centre", tdzE: "TDZ end", contact: "contact", fromThr: "from the threshold", fromAim: "from the aiming point centre", whole: "whole runway", zoom: "box = zoom (width ×2)",
  },
};

function ModeChips({ m, set, lang, extra }: { m: Mode; set: (m: Mode) => void; lang: L; extra?: React.ReactNode }) {
  const W = V[lang];
  return <div className="chips2">{(["real", "exp"] as Mode[]).map((k) => <button key={k} type="button" className={m === k ? "on" : ""} onClick={() => set(k)}>{k === "real" ? W.real : W.exp}</button>)}{extra && <span style={{ width: 10 }} />}{extra}</div>;
}
const nmChips = (dm: number, set: (n: number) => void, list = [10, 5, 3, 1]) => list.map((n) => <button key={n} type="button" className={dm === n ? "on" : ""} onClick={() => set(n)}>{n} nm</button>);
const RAYS = (nd: number): [number, string, string][] => { const r: [number, string, string][] = [[0, C.ok, "6 4"]]; for (let k = 1; k <= nd; k++) { const c = k === 1 ? C.warn : C.bad; r.push([k, c, "3 4"], [-k, c, "3 4"]); } return r; };
const nmTicks = (dm: number, x: (d: number) => number, H: number, lang: L) => { const st = dm >= 10 ? 2 : dm >= 3 ? 1 : 0.25, out: number[] = []; for (let n = dm; n >= -1e-9; n -= st) out.push(Math.round(n * 100) / 100); return out.map((n) => <text key={n} x={x(n * NM)} y={H - 6} fill={C.mute} fontSize={10} textAnchor="middle">{f2(n, lang)} nm</text>); };

/** Vertical profile. Real: true angles with the fan ×1,5 and the heights; Expanded: ×2,5 without feet.
 *  The 3° line is drawn 20° steep on screen in both. A cursor along the flight (Tommy 9/12, as the Greenie). */
export function ProfileView({ land, win, lang }: { land: RunwayLanding; win?: [number, number]; lang: L }) {
  const W0 = V[lang], P = VIEW.prof;
  const [dm, setDm] = useState(5);
  const [vm, setVm] = useState<Mode>("real");
  const [hov, setHov] = useState<number | null>(null);
  const M = P[vm], E = M.E;
  const ref = approachRef(land);
  const W = 540, pl = 118, pr = 52, pb = 24, pw = W - pl - pr, maxD = dm * NM;
  const gs = (d: number) => Math.tan(rad(P.G)) * d * FT, dev = (d: number, k: number) => gs(d) + (Math.tan(rad(P.G + k * P.dot)) - Math.tan(rad(P.G))) * d * FT * E;
  const greenPx = pw * Math.tan(rad(M.a)), pxFt = greenPx / gs(maxD), top = dev(maxD, P.nd), ph = Math.max(218, Math.ceil(top * pxFt) + 6), H = pb + 28 + ph;
  const x = (d: number) => q(pl + (1 - d / maxD) * pw), y = (ft: number) => q(H - pb - ft * pxFt);
  const raw = finalLeg(land.path ?? []).map((p) => ({ d: ref.gpi - p[0], h: p[2], kt: p[3], vs: p[4], aoa: p[5] })).filter((p) => p.d <= maxD && p.d >= -200);
  const disp = (p: { d: number; h: number }) => gs(p.d) + (p.h - gs(p.d)) * E;
  const st = [100, 200, 250, 500, 1000].find((v) => gs(maxD) / v <= 6) ?? 1000;
  const onHov = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), sx = ((e.clientX - r.left) / r.width) * W;
    if (!raw.length || sx < pl - 4 || sx > W - pr + 4) { setHov(null); return; }
    let bi = 0; raw.forEach((p, i) => { if (Math.abs(x(p.d) - sx) < Math.abs(x(raw[bi].d) - sx)) bi = i; }); setHov(bi);
  };
  const hp = hov !== null ? raw[hov] : undefined;
  const box = (() => {
    if (!hp) return null;
    const devDot = hp.d > 50 ? ((Math.atan2(hp.h / FT, hp.d) * 180) / Math.PI - P.G) / P.dot : 0;
    const lv = (v: number, a: number, b: number) => (Math.abs(v) <= a ? 0 : Math.abs(v) <= b ? 1 : 2);
    const aoaL = hp.aoa !== null && win ? (hp.aoa < win[0] ? win[0] - hp.aoa : hp.aoa > win[1] ? hp.aoa - win[1] : 0) : 0;
    const col = (l: number) => (l === 2 ? "#ff6b78" : l === 1 ? "#f3b223" : "#fff");
    const rows: [string, string, number][] = [[W0.hgt, `${Math.round(hp.h)} ft`, lv(devDot, 1, 2)], [W0.dist, `${f2(Math.max(0, hp.d) / NM, lang)} nm`, 0],
      ...(hp.aoa !== null ? [[W0.aoa, `${f1(hp.aoa, lang)}°`, hp.h <= VIEW.aoa.flare ? 0 : aoaL === 0 ? 0 : aoaL <= 1.5 ? 1 : 2] as [string, string, number]] : []), [W0.spd, `${hp.kt} kt`, 0], [W0.vs, `${Math.abs(hp.vs).toLocaleString(lang === "en" ? "en-GB" : "it-IT")} ft/min`, 0]];
    const cx = (x(hp.d) / W) * 100, right = cx < 70;
    return <div style={{ position: "absolute", left: right ? `calc(${cx}% + 14px)` : undefined, right: right ? undefined : `calc(${100 - cx}% + 14px)`, top: 30, pointerEvents: "none", background: "#121317ee", border: "1px solid #8a8d96", borderRadius: 2, padding: "6px 10px", fontSize: 14, lineHeight: 1.45, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", zIndex: 2 }}>
      {rows.map(([k, v, l]) => <div key={k}><span style={{ color: C.mute }}>{k}</span> <b style={{ color: col(l), fontWeight: 600 }}>{v}</b></div>)}</div>;
  })();
  return (
    <div className="pn"><span className="t">{lang === "en" ? "Vertical profile · glideslope" : "Profilo verticale · glideslope"}</span>
      <ModeChips m={vm} set={setVm} lang={lang} extra={nmChips(dm, setDm)} />
      <div style={{ position: "relative" }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ touchAction: "pan-y", cursor: "crosshair" }} onPointerMove={onHov} onPointerDown={onHov} onPointerLeave={() => setHov(null)}>
          <line x1={pl} x2={W - pr} y1={H - pb} y2={H - pb} stroke={C.ax} strokeWidth={2} />
          {RAYS(P.nd).map(([k, c, da]) => { const yy = y(dev(maxD, k)); return <g key={k}><line x1={x(0)} y1={y(0)} x2={x(maxD)} y2={yy} stroke={c} strokeDasharray={da} strokeWidth={1.2} /><text x={x(maxD) - 5} y={yy + 3.5} fill={c} fontSize={9.5} textAnchor="end">{k === 0 ? W0.onGlide : `${k > 0 ? "+" : "−"}${Math.abs(k)} ${W0.dotW} · ${f2(P.G + k * P.dot, lang)}°`}</text></g>; })}
          {raw.length > 1 && <polyline points={raw.map((p) => `${x(p.d)},${y(disp(p))}`).join(" ")} fill="none" stroke={C.red} strokeWidth={2} />}
          {raw.length > 0 && <circle cx={x(raw[raw.length - 1].d)} cy={y(disp(raw[raw.length - 1]))} r={3} fill="#fff" />}
          {vm === "real" && Array.from({ length: Math.floor(gs(maxD) / st) + 1 }, (_, k) => k * st).map((ft) => <text key={ft} x={W - pr + 6} y={y(ft) + 4} fill={C.ok} fontSize={10}>{ft} ft</text>)}
          {vm === "real" && (() => { const s = dm >= 10 ? 2 : dm >= 3 ? 1 : 0.25, out: React.ReactNode[] = []; for (let n = s; n <= dm + 1e-9; n += s) { const p = raw.reduce<typeof raw[number] | null>((b, z) => (Math.abs(z.d - n * NM) < 250 && (!b || Math.abs(z.d - n * NM) < Math.abs(b.d - n * NM)) ? z : b), null); if (p) out.push(<g key={n}><circle cx={x(p.d)} cy={y(disp(p))} r={2.5} fill="#fff" /><text x={x(p.d)} y={y(disp(p)) - 7} fill="#fff" fontSize={9.5} textAnchor="middle">{Math.round(p.h / 10) * 10} ft</text></g>); } return out; })()}
          {nmTicks(dm, x, H, lang)}
          {hp && <g pointerEvents="none"><line x1={x(hp.d)} x2={x(hp.d)} y1={14} y2={H - pb} stroke="#cacaca" /><circle cx={x(hp.d)} cy={y(disp(hp))} r={5} fill="#fff" stroke="#16171b" strokeWidth={2} /></g>}
        </svg>
        {box}
      </div>
      <p className="meta cap">{W0.profD} {vm === "real" ? W0.profR : W0.profX}</p>
    </div>
  );
}

/** Lateral alignment: ILS/VOR/TACAN dots from the station (drawn 300 m past the threshold, Tommy's
 *  setting), or the visual lines; Real ×1, Expanded ×2. */
export function LateralView({ land, lang }: { land: RunwayLanding; lang: L }) {
  const W0 = V[lang], P = VIEW.lat, S = VIEW.vis;
  const [mode, setMode] = useState<"ils" | "vor" | "tacan" | "vis">("ils");
  const [vm, setVm] = useState<Mode>("real");
  const [dm, setDm] = useState(5);
  const ref = approachRef(land);
  const W = 540, H = 270, pl = 118, pr = 48, maxD = dm * NM, E = mode === "vis" ? S[vm] : P[vm];
  const perDot = mode === "ils" ? 1.25 : 5, stX = P.st;
  const span = (mode === "vis" ? S.span : Math.tan(rad(P.open * perDot)) * (stX + maxD)) / E;
  const x = (d: number) => q(pl + (1 - d / maxD) * (W - pl - pr)), y = (m: number) => q(H / 2 - 8 + (m / span) * (H / 2 - 26));
  const path = finalLeg(land.path ?? []).map((p) => [(ref.thr ?? 0) - p[0], p[1] - ref.offset] as [number, number]).filter(([d, m]) => d <= maxD && d >= 0 && Math.abs(m) < span * 1.1);
  return (
    <div className="pn"><span className="t">{lang === "en" ? "Lateral alignment" : "Allineamento laterale"}</span>
      <span className="chips">{([["ils", "ILS"], ["vor", "VOR"], ["tacan", "TACAN"], ["vis", W0.visual]] as const).map(([k, t]) => <button key={k} type="button" className={mode === k ? "on" : ""} onClick={() => setMode(k)}>{t}</button>)}</span>
      <ModeChips m={vm} set={setVm} lang={lang} extra={nmChips(dm, setDm)} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%">
        <line x1={pl} x2={W - pr} y1={y(0)} y2={y(0)} stroke={C.ok} strokeDasharray="6 4" strokeWidth={1.3} /><text x={pl - 5} y={y(0) + 3.5} fill={C.ok} fontSize={9.5} textAnchor="end">{W0.centre}</text>
        <line x1={x(0) - 4} x2={x(0) + 8} y1={y(0)} y2={y(0)} stroke="#fff" strokeWidth={2} /><text x={x(0) + 12} y={y(0) + 4} fill={C.mute} fontSize={10}>{W0.rw}</text>
        {mode === "vis" && S.lines.filter((m) => m <= span).flatMap((m) => [-1, 1].map((sd) => { const c = m <= S.green ? C.ok : m <= S.amber ? C.warn : C.bad; return <g key={`${m}${sd}`}><line x1={pl} x2={W - pr} y1={y(sd * m)} y2={y(sd * m)} stroke={c} strokeDasharray="3 4" strokeWidth={1.1} /><text x={pl - 5} y={y(sd * m) + 3.5} fill={c} fontSize={9.5} textAnchor="end">{m} m {sd < 0 ? W0.sx : W0.dx}</text></g>; }))}
        {mode !== "vis" && RAYS(2).filter(([k]) => k !== 0).map(([k, c, da]) => { const a = Math.tan(rad(k * perDot)), yy = y(a * (stX + maxD)); return Math.abs(yy - y(0)) > H / 2 + 30 ? null : <g key={k}><line x1={x(0)} y1={y(a * stX)} x2={x(maxD)} y2={yy} stroke={c} strokeDasharray={da} strokeWidth={1.2} /><text x={x(maxD) - 5} y={yy + 3.5} fill={c} fontSize={9.5} textAnchor="end">{`${Math.abs(k)} ${W0.dotW} ${k < 0 ? W0.sx : W0.dx} · ${f2(Math.abs(k) * perDot, lang)}°`}</text></g>; })}
        {path.length > 1 && <polyline points={path.map(([d, m]) => `${x(d)},${y(m)}`).join(" ")} fill="none" stroke={C.red} strokeWidth={2} />}
        {path.length > 0 && <circle cx={x(path[path.length - 1][0])} cy={y(path[path.length - 1][1])} r={3} fill="#fff" />}
        {nmTicks(dm, x, H, lang)}
        <text x={W - pr + 12} y={y(-span * 0.85) + 4} fill={C.mute} fontSize={10}>{W0.sx}</text><text x={W - pr + 12} y={y(span * 0.85) + 4} fill={C.mute} fontSize={10}>{W0.dx}</text>
      </svg>
      <p className="meta cap">{mode === "vis" ? W0.latV : land.rw ? W0.latD : W0.latNo}</p>
    </div>
  );
}

export function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p = (a: number) => [cx + r * Math.cos(rad(a)), cy - r * Math.sin(rad(a))];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${q(x0)},${q(y0)} A${r},${r} 0 0 ${a1 > a0 ? 0 : 1} ${q(x1)},${q(y1)}`;
}

/** Drift at the contact: Real ×1, Expanded ×4,5, with the grading limits as sectors. */
export function DriftView({ drift, P, lang }: { drift: number; P: Params; lang: L }) {
  const W0 = V[lang];
  const [vm, setVm] = useState<Mode>("exp");
  const M = VIEW.drift[vm], [l1, l2] = range(P, "ldDrift");
  const cx = 150, cy = 210;
  const end = (a: number, r: number) => [q(cx + Math.sin(rad(a * M)) * r), q(cy - Math.cos(rad(a * M)) * r)];
  const sector = (a: number) => { const [x0, y0] = end(-a, 170), [x1, y1] = end(a, 170); return `M${cx},${cy} L${x0},${y0} A170,170 0 0 1 ${x1},${y1} Z`; };
  const [nx, ny] = end(drift, 180);
  return (
    <div className="pn"><span className="t">{lang === "en" ? "Drift at the contact" : "Deriva al contatto"}</span>
      <ModeChips m={vm} set={setVm} lang={lang} />
      <svg viewBox="0 0 300 240" width="100%" style={{ maxHeight: 290 }}>
        <rect x={110} y={0} width={80} height={240} fill="#3b3d44" /><line x1={150} x2={150} y1={0} y2={240} stroke="#fff" strokeDasharray="10 8" opacity={0.5} />
        <path d={sector(l2)} fill={C.warn} opacity={0.16} /><path d={sector(l1)} fill={C.ok} opacity={0.16} />
        <line x1={cx} y1={cy} x2={cx} y2={cy - 180} stroke={C.ok} strokeWidth={2} />
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={C.red} strokeWidth={2} />
        <path d={arc(cx, cy, 140, 90, 90 - drift * M)} stroke="#f3b223" fill="none" strokeWidth={2.5} /><circle cx={cx} cy={cy} r={3} fill="#fff" />
        <text x={6} y={40} fill="#f3b223" fontSize={14} fontWeight={600}>{W0.drift} {f1(Math.abs(drift), lang)}° {drift < 0 ? W0.left : W0.right}</text><text x={6} y={56} fill={C.mute} fontSize={10}>{W0.angX}{f1(M, lang)}</text>
        <g fontSize={11} fill={C.mute}><line x1={205} x2={221} y1={196} y2={196} stroke={C.red} strokeWidth={2} /><text x={226} y={200}>{W0.nose}</text><line x1={205} x2={221} y1={214} y2={214} stroke={C.ok} strokeWidth={2} /><text x={226} y={218}>{W0.track}</text></g>
      </svg>
      <p className="meta cap">{W0.driftD}</p>
    </div>
  );
}

/** AoA along the final (graded from 1 nm to 50 ft); Real: the window with 2° each side ×2, Expanded ×4. */
export function AoaTrace({ land, win, lang }: { land: RunwayLanding; win?: [number, number]; lang: L }) {
  const W0 = V[lang], A = VIEW.aoa;
  const [dm, setDm] = useState(2);
  const [vm, setVm] = useState<Mode>("real");
  const W = 1140, H = 200, pl = 50, pr = 20, pt = 14, pb = 24, maxD = dm * NM;
  const pts = finalLeg(land.path ?? []).filter((p) => p[5] !== null && -p[0] <= maxD && p[0] <= 0).map((p) => [-p[0], p[5] as number, p[2]] as [number, number, number]);
  if (pts.length < 3) return <p className="meta" style={{ margin: "6px 2px" }}>—</p>;
  const vals = pts.map((p) => p[1]).concat(win ?? []);
  const lo0 = Math.floor(Math.min(...vals) - A.pad), hi0 = Math.ceil(Math.max(...vals) + A.pad), E = A[vm] / 2;   // "Reale" ×2 is the chart as it was (Tommy's scale)
  const mc = win ? (win[0] + win[1]) / 2 : (lo0 + hi0) / 2, hr = Math.max((hi0 - lo0) / 2 / E, win ? (win[1] - win[0]) / 2 + 0.5 : 1), lo = mc - hr, hi = mc + hr;
  const clip = (a: number) => Math.max(lo, Math.min(hi, a));
  const x = (d: number) => q(pl + (1 - d / maxD) * (W - pl - pr)), y = (a: number) => q(pt + ((hi - clip(a)) / (hi - lo)) * (H - pt - pb));
  const fl = [...pts].reverse().find((p) => p[2] >= A.flare);
  const step = hi - lo > 12 ? 4 : hi - lo > 5 ? 2 : 1;
  const ys: number[] = []; for (let a = Math.ceil(lo / step) * step; a <= hi; a += step) ys.push(a);
  const nmStep = dm >= 3 ? 0.5 : 0.25;
  const ticks: number[] = []; for (let n = dm; n >= -1e-9; n -= nmStep) ticks.push(Math.round(n * 100) / 100);
  return (
    <>
      <ModeChips m={vm} set={setVm} lang={lang} extra={nmChips(dm, setDm, [3, 2, 1])} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%">
        {win && <><rect x={pl} y={y(win[1])} width={W - pl - pr} height={y(win[0]) - y(win[1])} fill="#1d8f4a" opacity={0.22} /><line x1={pl} x2={W - pr} y1={y((win[0] + win[1]) / 2)} y2={y((win[0] + win[1]) / 2)} stroke={C.ok} strokeDasharray="6 4" /><text x={W - pr - 4} y={y(win[1]) - 4} fill={C.ok} fontSize={10.5} textAnchor="end">{W0.winB} {f1(win[0], lang)}–{f1(win[1], lang)}°</text></>}
        {ys.map((a) => <g key={a}><line x1={pl} x2={W - pr} y1={y(a)} y2={y(a)} stroke={C.grid} /><text x={pl - 6} y={y(a) + 4} fill={C.mute} fontSize={10} textAnchor="end">{a}°</text></g>)}
        {fl && <><line x1={x(fl[0])} x2={x(fl[0])} y1={pt} y2={H - pb} stroke={C.mute} strokeDasharray="4 4" /><text x={x(fl[0]) < pl + 140 ? x(fl[0]) + 5 : x(fl[0]) - 5} y={H - pb - 6} fill={C.mute} fontSize={10.5} textAnchor={x(fl[0]) < pl + 140 ? "start" : "end"}>{W0.flare}</text></>}
        <polyline points={pts.map(([d, a]) => `${x(d)},${y(a)}`).join(" ")} fill="none" stroke="#f3b223" strokeWidth={2.2} />
        <circle cx={x(pts[pts.length - 1][0])} cy={y(pts[pts.length - 1][1])} r={3.5} fill="#fff" />
        {ticks.map((n) => <text key={n} x={x(n * NM)} y={H - 6} fill={C.mute} fontSize={10} textAnchor="middle">{f2(n, lang)} nm</text>)}
      </svg>
      <p className="meta cap">{W0.aoaD}</p>
    </>
  );
}

/** Pitch and AoA at the contact: Real ×1, Expanded ×2. */
export function PitchView({ land, ideal, lang }: { land: RunwayLanding; ideal?: number; lang: L }) {
  const W0 = V[lang];
  const [vm, setVm] = useState<Mode>("exp");
  const K = VIEW.pitch[vm];
  const pitch = land.pitch ?? 0, aoa = land.aoa ?? pitch, gam = pitch - aoa;
  const ox = 60, oy = 150, Lr = 250;
  const ray = (a: number, r: number) => [q(ox + r * Math.cos(rad(a * K))), q(oy - r * Math.sin(rad(a * K)))];
  const [px, py] = ray(pitch, Lr), [gx, gy] = ray(gam, Lr);
  const NOSE = "#7cc4ff", PATH = C.ok, AOA = "#f3b223";
  const lab = (a: number, r: number, dy = 0) => { const [x, y] = ray(a, r); return { x: x + 8, y: y + 4 + dy }; };
  return (
    <div className="pn"><span className="t">{lang === "en" ? "Pitch and angle of attack" : "Assetto e angolo d'attacco"}</span>
      <ModeChips m={vm} set={setVm} lang={lang} />
      <svg viewBox="0 0 520 250" width="100%" style={{ maxHeight: 300 }}>
        <line x1={10} x2={510} y1={oy} y2={oy} stroke={C.ax} strokeWidth={1.5} /><text x={12} y={oy + 18} fill={C.mute} fontSize={11}>{W0.horizon}</text><text x={12} y={22} fill={C.mute} fontSize={10}>{W0.angX}{f1(K, lang)}</text>
        {ideal !== undefined && (() => { const [ix, iy] = ray(gam + ideal, Lr - 20); return <>
          <line x1={ox} y1={oy} x2={ix} y2={iy} stroke="#fff" strokeWidth={1.5} strokeDasharray="5 4" />
          <path d={arc(ox, oy, 120, gam * K, (gam + ideal) * K)} stroke="#fff" fill="none" strokeWidth={1.8} strokeDasharray="4 3" />
          <line x1={300} x2={326} y1={18} y2={18} stroke="#fff" strokeWidth={1.5} strokeDasharray="5 4" /><text x={332} y={22} fill="#fff" fontSize={11.5}>{W0.idealNose} · {W0.ideal} {f1(ideal, lang)}°</text></>; })()}
        <line x1={ox} y1={oy} x2={gx} y2={gy} stroke={PATH} strokeWidth={2.2} />
        <line x1={ox} y1={oy} x2={px} y2={py} stroke={NOSE} strokeWidth={2.4} />
        <path d={arc(ox, oy, 180, 0, pitch * K)} stroke={NOSE} fill="none" strokeWidth={2} opacity={0.8} />
        <path d={arc(ox, oy, 225, gam * K, pitch * K)} stroke={AOA} fill="none" strokeWidth={3} />
        <circle cx={ox} cy={oy} r={3.5} fill="#fff" />
        <text x={12} y={240} fill="#fff" fontSize={14} fontWeight={700}>{land.kt ?? "—"} kt</text><text x={12} y={224} fill={C.mute} fontSize={10}>{W0.speedTd}</text>
        <text x={510} y={240} fill="#fff" fontSize={14} fontWeight={700} textAnchor="end">{Math.abs(land.fpm)} ft/min</text><text x={510} y={224} fill={C.mute} fontSize={10} textAnchor="end">{W0.rateTd}</text>
        <text {...lab(pitch, Lr, -4)} fill={NOSE} fontSize={13} fontWeight={600}>{W0.nose} · {W0.pitch} {f1(pitch, lang)}°</text>
        <text {...lab(gam, Lr, 6)} fill={PATH} fontSize={12.5} fontWeight={600}>{W0.track} · {W0.desc} {f1(gam, lang)}°</text>
        {(() => { const [x, y] = ray((gam + pitch) / 2, 232); return <text x={x + 8} y={y + 4} fill={AOA} fontSize={13} fontWeight={700}>AoA {land.aoa !== null && land.aoa !== undefined ? `${f1(aoa, lang)}°` : "—"}</text>; })()}
      </svg>
    </div>
  );
}

/** The runway from above (Tommy 9/12, "Taratura pista ICAO"): the marks of its length class in
 *  their real size (width ×2), the bands of the touchdown point from the aiming point's centre,
 *  the whole runway above with the zoomed part boxed, the approach and the contact. */
/** The runway's paint seen from above (ICAO marks of its class): asphalt, edges, threshold stripes,
 *  number, centreline, aiming point and touchdown zone pairs. X and Y may be zoomed: sizes come from
 *  their differences. Shared by the landing's detail and "Punti di contatto". */
export function RunwayMarks({ len, wid, aim, name, end, Z1, X, Y, fs, opp, dashTo = end }: { len: number; wid: number; aim: number; name: string; end: number; Z1: number; X: (a: number) => number; Y: (c: number) => number; fs: number; /** The opposite end, drawn mirrored over the same asphalt. */ opp?: boolean; dashTo?: number }) {
  const m = marksOf(len), half = wid / 2;
  const R = (a0: number, l: number, c0: number, w: number, f = "#eee") => { const xa = X(a0), xb = X(a0 + l), ya = Y(c0), yb = Y(c0 + w); return <rect key={`${a0}|${c0}`} x={q(Math.min(xa, xb))} y={q(Math.min(ya, yb))} width={q(Math.abs(xb - xa))} height={Math.max(1, q(Math.abs(yb - ya)))} fill={f} />; };
  const n = thrStripes(wid), inner = Math.min(half - 3, 27), sw = inner / (2 * n);
  const dashes: number[] = []; for (let f = 36 + m.thL; f + m.cS <= Math.min(end - 6, dashTo); f += m.cS + m.cG) dashes.push(f);
  return <g>
    {!opp && <><rect x={X(0)} y={Y(-half)} width={q(X(end) - X(0))} height={q(Y(half) - Y(-half))} fill="#3b3d44" />
    {end < Z1 && <line x1={X(end)} x2={X(end)} y1={Y(-half)} y2={Y(half)} stroke="#fff" strokeWidth={1.5} />}
    {R(0, end, -half, 0.9)}{R(0, end, half - 0.9, 0.9)}</>}
    {Array.from({ length: n }, (_, i) => [-1, 1].map((sd) => { const o = sw + i * 2 * sw; return R(6, m.thL, sd < 0 ? -(o + sw) : o, sw); }))}
    <text transform={`translate(${X(m.thL + 18)},${Y(0)}) rotate(${opp ? -90 : 90})`} fill="#eee" fontFamily="var(--display)" fontWeight={700} fontSize={fs} textAnchor="middle" dominantBaseline="central">{name}</text>
    {dashes.map((f) => R(f, m.cS, -0.45, 0.9))}
    {[-1, 1].map((sd) => R(aim - m.aL / 2, m.aL, sd < 0 ? -(m.aS / 2 + m.aW) : m.aS / 2, m.aW, "#fff"))}
    {tdzPairs(len, aim).flatMap((p) => m.pat === "A" ? [-1, 1].map((sd) => R(p.at, m.tL, sd < 0 ? -(m.aS / 2 + 3) : m.aS / 2, 3))
      : Array.from({ length: p.n }, (_, j) => j).flatMap((j) => [-1, 1].map((sd) => { const o = m.aS / 2 + j * 3.3; return R(p.at, m.tL, sd < 0 ? -(o + 1.8) : o, 1.8); })))}
  </g>;
}

/** The touchdown bands along a runway (from, to, colour, name), threshold to past the TDZ. */
export function rwBands(len: number, aim: number, tdz: number, P: Params, Z0: number, Z1: number, lang: L): [number, number, string, string][] {
  const W0 = V[lang], z = zonesOf(len, P);
  const s1 = Math.max(0, aim - z.s), o1 = aim - z.ob, o2 = aim + z.oa, l2 = Math.min(tdz, aim + z.l);
  return [[Z0, 0, C.grey, W0.off], [0, s1, C.bad, W0.short2], [s1, o1, C.warn, W0.short1], [o1, o2, C.ok, W0.ok], [o2, l2, C.warn, W0.long1], [l2, tdz, C.bad, W0.long2], [tdz, Z1, C.grey, W0.L]];
}

export function RunwayView({ land, rw, P, lang }: { land: RunwayLanding; rw: OnRunway; P: Params; lang: L }) {
  const W0 = V[lang], loc = lang === "en" ? "en-GB" : "it-IT";
  const half = rw.wid / 2, tdz = tdzOf(rw, P), z = zonesOf(rw.len, P);
  const W = 1140, Z0 = -120, Z1 = Math.min(rw.len + 40, Math.max(tdz + 250, rw.along + 250, rw.aim + z.l + 150));
  const sx = (W - 40) / (Z1 - Z0), sy = VIEW.rwy.sy * sx;
  const H = Math.max(230, rw.wid * sy + 170), yc = 64 + (H - 64) / 2 - 6;
  const X = (a: number) => q(20 + (a - Z0) * sx), Y = (c: number) => q(yc + c * sy);
  const end = Math.min(rw.len, Z1);
  const by = Y(-half) - 26, seg = rwBands(rw.len, rw.aim, tdz, P, Z0, Z1, lang);
  const pts = finalLeg(land.path ?? []).filter((p) => rw.along + p[0] >= Z0).map((p) => `${X(rw.along + p[0])},${Y(rw.cross + p[1])}`);
  const tdX = X(rw.along), tdY = Y(rw.cross), zone = zoneAt(rw, rw.along, P);
  const OW = W - 60, ox = (a: number) => q(20 + (a / rw.len) * OW), oy = 12;
  const d = rw.along - rw.aim;
  return (
    <svg viewBox={`0 0 ${W} ${q(H)}`} width="100%" role="img" aria-label={W0.rw}>
      <rect x={20} y={oy} width={OW} height={7} fill="#3b3d44" />
      {seg.slice(1, 6).map(([a, b, c], k) => b > a && <rect key={k} x={ox(a)} y={oy} width={Math.max(0, ox(b) - ox(a))} height={7} fill={c} />)}
      <rect x={ox(Math.max(0, Z0))} y={oy - 3} width={ox(Math.min(Z1, rw.len)) - ox(Math.max(0, Z0))} height={13} fill="none" stroke={C.mute} strokeDasharray="3 3" />
      <circle cx={ox(Math.max(0, Math.min(rw.len, rw.along)))} cy={oy + 3.5} r={3.5} fill="#fff" />
      <text x={20 + OW} y={oy + 20} fill={C.mute} fontSize={10} textAnchor="end">{W0.whole} {rw.len.toLocaleString(loc)} × {rw.wid} m · {W0.zoom}</text>
      <RunwayMarks len={rw.len} wid={rw.wid} aim={rw.aim} name={rw.name} end={end} Z1={Z1} X={X} Y={Y} fs={Math.max(9, Math.min(9 * sx * 1.35, 22))} />
      {seg.map(([a, b, c, t], k) => b > a && <g key={k}><rect x={X(a)} y={by} width={q((b - a) * sx)} height={8} fill={c} />{(b - a) * sx > 56 && <text x={(X(a) + X(b)) / 2} y={by - 6} fill={c === C.grey ? C.mute : c} fontSize={10.5} textAnchor="middle">{t}</text>}</g>)}
      {[0, tdz].map((a) => <line key={a} x1={X(a)} x2={X(a)} y1={by - 2} y2={Y(half) + 4} stroke="#fff" strokeWidth={1.2} strokeDasharray="4 4" />)}
      <text x={X(0)} y={Y(half) + 18} fill="#fff" fontSize={10.5} textAnchor="middle">{W0.thr}</text>
      <text x={X(rw.aim)} y={Y(half) + 18} fill="#fff" fontSize={10.5} textAnchor="middle">{W0.aimC} · {rw.aim} m</text>
      {tdz <= Z1 && <text x={X(tdz)} y={Y(half) + 18} fill="#fff" fontSize={10.5} textAnchor="middle">{W0.tdzE} · {tdz} m</text>}
      {pts.length > 1 && <polyline points={pts.join(" ")} fill="none" stroke={C.red} strokeWidth={2} />}
      <circle cx={tdX} cy={tdY} r={5} fill="none" stroke="#fff" strokeWidth={1.8} /><circle cx={tdX} cy={tdY} r={1.6} fill="#fff" />
      <text x={Math.min(W - 20, Math.max(20, tdX))} y={Y(half) + 36} fill="#fff" fontSize={11.5} textAnchor={tdX > W - 360 ? "end" : tdX < 360 ? "start" : "middle"}>{W0.contact} · {rw.along.toLocaleString(loc)} m {W0.fromThr} ({d >= 0 ? "+" : "−"}{Math.abs(d)} m {W0.fromAim}) · {W0[zone]} · {Math.round(Math.abs(rw.cross) * FT)} ft {rw.cross < 0 ? W0.left : W0.right}{land.form && <tspan fill={FORM_C} fontWeight={700}> · {lang === "en" ? "Formation landing with" : "In formazione con"} {land.form.with}</tspan>}</text>
      {[0, 150, 300, 450, 600, 750, 900, 1050, 1200, 1500, 2000, 2500, 3000].filter((a) => a <= Z1).map((a) => <text key={a} x={X(a)} y={H - 6} fill={C.mute} fontSize={10} textAnchor="middle">{a} m</text>)}
    </svg>
  );
}

/** Formation landing (Tommy 19/12). */
const FORM_C = "#5ec8ff";

/** The opposite end's number: heading + 180°, L and R swapped (31L → 13R). */
export function oppName(n: string) {
  const m = /^(\d{1,2})([LRC]?)$/.exec(n.trim()); if (!m) return "";
  const h = ((+m[1] + 18 - 1) % 36) + 1;
  return `${String(h).padStart(2, "0")}${m[2] === "L" ? "R" : m[2] === "R" ? "L" : m[2]}`;
}
