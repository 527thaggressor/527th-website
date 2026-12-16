"use client";
// Trends of the circuit (Tommy 12/12/2026, preview landing-board-mia-v1/3–5): the visual circuit before a
// runway landing (La mia Landing Board), the Case I pattern and the Case III approach (La mia Greenie).
// Every one of the last 20 on the same picture, each checkpoint against the standard and the squadron,
// the height along it and the recurring faults. Naval terms in the Greenie (Tommy 12/12).
import type { LogLanding, LogPass } from "@/lib/flight-log";
import { GRADE_STYLE } from "@/lib/greenie";
import { circuitStd } from "@/lib/circuit";
import { CIRCUIT_ITEMS, type CircuitStd } from "@/lib/circuit-std";
import { num, range, win, type Params } from "@/lib/stats-params";
import { useId } from "react";
import { ROUND_COLOR } from "./Landing";
import { useZoom } from "./useZoom";

type L = "it" | "en";
type W = [number, number];
const NM = 1852;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const nf = (v: number, lang: L, d = 0) => v.toLocaleString(lang === "en" ? "en-GB" : "it-IT", { maximumFractionDigits: d, minimumFractionDigits: d });
const avgOf = (xs: number[]) => (xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : null);

type Bar = { k: string; name: string; my: number[]; sq: number[]; w: W; unit: string; d?: number };
/** mk: the checkpoints on the track (along, across, "name · height"). */
type Track = { pts: [number, number][]; col: string; last?: boolean; mk?: [number, number, string][] };
type Band = { x0: number; x1: number; w: W };
const inW = (b: Bar, xs: number[]) => xs.filter((v) => v >= b.w[0] && v <= b.w[1]).length;

const T = {
  it: { std: "% in standard · barretta bianca = squadriglia · a destra la tua media sullo standard", on: "su", noF: "Nessun difetto ricorrente.", out: "fuori in {r}% {of} (squadriglia {s}%)", hi: "spesso sopra lo standard", lo: "spesso sotto lo standard", both: "a volte sotto e a volte sopra lo standard", tip: "Consiglio", allPts: "tutti i checkpoint di tutti", lastW: "bianco = l'ultimo", sq: "squadriglia" },
  en: { std: "% in standard · white tick = squadron · on the right your average against the standard", on: "of", noF: "No recurring faults.", out: "out in {r}% {of} (squadron {s}%)", hi: "often above the standard", lo: "often below the standard", both: "sometimes below and sometimes above the standard", tip: "Advice", allPts: "every checkpoint of every", lastW: "white = the latest", sq: "squadron" },
};

function Bars({ bars, lang }: { bars: Bar[]; lang: L }) {
  return <>{bars.filter((b) => b.my.length).map((b) => {
    const v = pct(inW(b, b.my), b.my.length), sv = pct(inW(b, b.sq), b.sq.length), m = avgOf(b.my)!;
    return <div key={b.k} className="sbar ctb"><span>{b.name}</span><span className="bar"><i style={{ width: `${v}%`, background: v >= 80 ? "#1d8f4a" : v >= 50 ? "#c99a1c" : "#b3202f" }} /><em style={{ left: `${sv}%` }} /></span><b>{v}%</b><small className="meta">/ {sv}%</small>
      <small className="meta ctv"><span className={m < b.w[0] || m > b.w[1] ? "ev-warn" : "ev-ok"}>{nf(m, lang, b.d)}</span> {T[lang].on} {nf(b.w[0], lang, b.d)}–{nf(b.w[1], lang, b.d)} {b.unit}</small></div>;
  })}</>;
}

/** All of them from above, the same scale, the standard dashed; zoom and pan (Tommy 12/12). The checkpoints
 *  are dots on every track, with their name and height on the latest. */
function TopAll({ tracks, std, std2, ground, legend, lang, W = 640, H = 300 }: { tracks: Track[]; std: [number, number][]; /** The standard on the other side too, when circuits were flown on both. */ std2?: [number, number][]; ground: (X: (a: number) => number, Y: (c: number) => number, sc: number) => React.ReactNode; legend: string; lang: L; W?: number; H?: number }) {
  const Z = useZoom(W, H), cid = useId().replace(/:/g, "");
  const all = [...tracks.flatMap((t) => t.pts), ...std, ...(std2 ?? [])];
  const a0 = Math.min(...all.map((p) => p[0])) - 200, a1 = Math.max(...all.map((p) => p[0])) + 200, c0 = Math.min(...all.map((p) => p[1]), 0) - 250, c1 = Math.max(...all.map((p) => p[1])) + 250;
  const sc = Math.min((W - 20) / (a1 - a0), (H - 30) / (c1 - c0));
  const X = (a: number) => Z.zx(10 + (a - a0) * sc), Y = (c: number) => Z.zy(H - 22 - (c - c0) * sc);
  const pl = (ps: [number, number][]) => ps.map(([a, c]) => `${X(a).toFixed(1)},${Y(c).toFixed(1)}`).join(" ");
  const sorted = [...tracks].sort((a, b) => Number(!!a.last) - Number(!!b.last));
  return <div className="zwrap">{Z.controls(lang === "en")}
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={legend} {...Z.bind}>
      <defs><clipPath id={cid}><rect x={0} y={0} width={W} height={H} /></clipPath></defs>
      <rect x={0} y={0} width={W} height={H} fill="#22271f" />
      <g clipPath={`url(#${cid})`}>
        {ground(X, Y, sc * Z.k)}
        <polyline points={pl(std)} fill="none" stroke="#6fd897" strokeDasharray="6 5" strokeWidth={1.6} />
        {std2 && <polyline points={pl(std2)} fill="none" stroke="#6fd897" strokeDasharray="6 5" strokeWidth={1.6} />}
        {sorted.map((t, i) => <polyline key={i} points={pl(t.pts)} fill="none" stroke={t.last ? "#fff" : t.col} strokeWidth={t.last ? 2.2 : 1.3} opacity={t.last ? 1 : 0.65} />)}
        {sorted.map((t, i) => (t.mk ?? []).map(([a, c, n], j) => <g key={`${i}-${j}`}><circle cx={X(a)} cy={Y(c)} r={t.last ? 4 : 2.6} fill={t.last ? "#fff" : t.col} stroke="#111" strokeWidth={0.6} />
          {t.last && <text x={X(a) + 7} y={Y(c) - 7} fill="#fff" fontSize={11} stroke="#22271f" strokeWidth={3} paintOrder="stroke">{n}</text>}</g>))}
      </g>
      <text x={W - 8} y={H - 7} fill="#9a9ea6" fontSize={10.5} textAnchor="end" stroke="#22271f" strokeWidth={3} paintOrder="stroke">{legend}</text>
    </svg></div>;
}

/** Height along it: every one on the same axis, the standard as green bands (and a dashed profile). */
/** corr: a band that follows the standard (x, lowest, highest), like the stretches flown at a set rate. */
function HAll({ series, bands, xs, x0, x1, std, corr, W = 1140, H = 210 }: { series: { pts: [number, number][]; last?: boolean }[]; bands: Band[]; xs: [number, string][]; x0: number; x1: number; std?: [number, number][]; corr?: [number, number, number][][]; W?: number; H?: number }) {
  const hMax = Math.ceil((Math.max(0, ...series.flatMap((s) => s.pts.filter((p) => p[0] >= x0 && p[0] <= x1).map((p) => p[1])), ...bands.map((b) => b.w[1])) + 100) / 250) * 250;
  const step = hMax > 4000 ? 2000 : 500, pl = 54, pb = 24;
  const tx = (x: number) => pl + ((x - x0) / (x1 - x0)) * (W - pl - 16), hy = (h: number) => H - pb - (Math.max(0, Math.min(h, hMax)) / hMax) * (H - pb - 12);
  return <svg viewBox={`0 0 ${W} ${H}`} width="100%">
    {(corr ?? []).map((c, i) => <polygon key={`c${i}`} points={[...c.map(([x, lo]) => `${tx(Math.max(x0, Math.min(x1, x))).toFixed(1)},${hy(lo).toFixed(1)}`), ...[...c].reverse().map(([x, , hi]) => `${tx(Math.max(x0, Math.min(x1, x))).toFixed(1)},${hy(hi).toFixed(1)}`)].join(" ")} fill="#1d8f4a" opacity={0.2} />)}
    {bands.map((b, i) => <rect key={i} x={tx(b.x0)} y={hy(b.w[1])} width={Math.max(2, tx(b.x1) - tx(b.x0))} height={hy(b.w[0]) - hy(b.w[1])} fill="#1d8f4a" opacity={0.25} />)}
    {Array.from({ length: Math.floor(hMax / step) + 1 }, (_, k) => k * step).map((h) => <g key={h}><line x1={pl} x2={W - 16} y1={hy(h)} y2={hy(h)} stroke="#2c2f36" /><text x={pl - 6} y={hy(h) + 4} fill="#9a9ea6" fontSize={10} textAnchor="end">{h} ft</text></g>)}
    {xs.map(([x, t], i) => <g key={t}><line x1={tx(x)} x2={tx(x)} y1={12} y2={H - pb} stroke="#5b6170" strokeDasharray="3 4" /><text x={tx(x) + (i === xs.length - 1 ? -4 : 4)} y={H - 8} fill="#9a9ea6" fontSize={10.5} textAnchor={i === xs.length - 1 ? "end" : "start"}>{t}</text></g>)}
    {std && <polyline points={std.map(([x, h]) => `${tx(x).toFixed(1)},${hy(h).toFixed(1)}`).join(" ")} fill="none" stroke="#6fd897" strokeDasharray="6 5" strokeWidth={1.6} />}
    {[...series].sort((a, b) => Number(!!a.last) - Number(!!b.last)).map((s, i) => <polyline key={i} points={s.pts.filter((p) => p[0] >= x0 && p[0] <= x1).map(([x, h]) => `${tx(x).toFixed(1)},${hy(h).toFixed(1)}`).join(" ")} fill="none" stroke={s.last ? "#fff" : "#ec1b30"} strokeWidth={s.last ? 2.2 : 1.2} opacity={s.last ? 1 : 0.55} />)}
  </svg>;
}

function Faults({ bars, title, of, tips, lang }: { bars: Bar[]; title: string; of: string; tips: Record<string, { it: string; en: string }>; lang: L }) {
  const S = T[lang];
  const f = bars.filter((b) => b.my.length >= 3).map((b) => {
    const lo = b.my.filter((v) => v < b.w[0]).length, hi = b.my.filter((v) => v > b.w[1]).length;
    return { b, r: 1 - inW(b, b.my) / b.my.length, s: b.sq.length ? 1 - inW(b, b.sq) / b.sq.length : 0, dir: lo && hi ? S.both : hi ? S.hi : S.lo };
  }).filter((x) => x.r >= 0.3 && x.r > x.s).sort((a, b) => b.r - a.r).slice(0, 3);
  return <div className="faults ctf"><h4>{title}</h4>
    {f.length ? <ul>{f.map((x) => <li key={x.b.k}><b>{x.b.name}</b> {x.dir}: {S.out.replace("{r}", String(Math.round(x.r * 100))).replace("{of}", of).replace("{s}", String(Math.round(x.s * 100)))}. {tips[x.b.k] && <span className="meta">{S.tip}: {tips[x.b.k][lang]}</span>}</li>)}</ul> : <p className="meta">{S.noF}</p>}</div>;
}

function Section({ title, sub, kpi, topT, top, barsT, bars, hT, height, hcap, faults, lang }: { title: string; sub: string; kpi: [string, string, string][]; topT: string; top: React.ReactNode; barsT: string; bars: Bar[]; hT: string; height: React.ReactNode; hcap: string; faults: React.ReactNode; lang: L }) {
  return <div className="swrap pad ctr"><h3>{title}</h3><p className="cap" style={{ marginTop: 0 }}>{sub}</p>
    <div className="skp">{kpi.map(([b, s, m]) => <div key={s}><b>{b}</b><span>{s}</span><small>{m}</small></div>)}</div>
    <div className="ctg">
      <div><h4>{topT}</h4>{top}</div>
      <div><h4>{barsT}</h4><p className="cap" style={{ marginTop: 0 }}>{T[lang].std}</p><Bars bars={bars} lang={lang} /></div>
    </div>
    <h4>{hT}</h4>{height}<p className="cap">{hcap}</p>
    {faults}
  </div>;
}

const kpiPct = (bars: Bar[]) => `${pct(bars.reduce((a, b) => a + inW(b, b.my), 0), bars.reduce((a, b) => a + b.my.length, 0))}%`;
/** fc: where the final turn ends across the ship's course; on a carrier the groove is on the angled deck, to starboard of it (Tommy 16/12). */
const racetrack = (start: number, brk: number, out: number, turn: number, fin: number, sq = 1, fc = 0) => {
  const r = out / 2, r2 = (out - fc) / 2, sp: [number, number][] = [];
  for (let a = start; a <= brk; a += 100) sp.push([a, 0]);
  for (let k = 0; k <= 18; k++) { const th = (Math.PI * k) / 18; sp.push([brk + r * Math.sin(th), r - r * Math.cos(th)]); }
  for (let a = brk; a >= turn; a -= 100) sp.push([a, out]);
  for (let k = 0; k <= 18; k++) { const th = (Math.PI * k) / 18; sp.push([turn - r2 * sq * Math.sin(th), fc + r2 + r2 * Math.cos(th)]); }
  for (let a = turn; a <= fin; a += 100) sp.push([a, fc * (fin - a) / (fin - turn)]);
  return sp;
};

// ---------------------------------------------------------------------------
// The visual circuit before a runway landing.

const CT_TIPS: Record<string, { it: string; en: string }> = {
  init: { it: "Arriva all'initial già alla quota giusta e tienila fino alla break.", en: "Reach the initial at the right height and hold it to the break." },
  spd: { it: "Stabilizza la velocità dell'initial già qualche miglio prima.", en: "Settle the initial speed a few miles out." },
  bspd: { it: "Tieni la velocità della break dello standard: troppo veloce allunga il sottovento.", en: "Hold the standard break speed: too fast stretches the downwind." },
  brk: { it: "Rompi sopra la prima metà della pista: più avanti allunga tutto il circuito.", en: "Break over the first half of the runway: later stretches the whole circuit." },
  dw: { it: "Livella in sottovento alla quota giusta subito dopo la break: niente scalini.", en: "Level off on downwind at the right height right after the break: no steps." },
  abeam: { it: "Regola il bank della break: più bank = sottovento più stretto.", en: "Adjust the break bank: more bank = a tighter downwind." },
  perch: { it: "Inizia la virata base quando la soglia è a 45° dietro di te.", en: "Start the base turn with the threshold 45° behind you." },
  p90: { it: "Al 90° devi essere già sulla quota giusta: inizia la discesa al traverso.", en: "Be at the right height at the 90: start down at the abeam." },
  roll: { it: "La fine virata in finale deve cadere nella finestra: anticipa o ritarda di poco la virata base.", en: "Roll out on final inside the window: start the base turn a little earlier or later." },
  rollH: { it: "A fine virata devi essere già sul sentiero: scendi in modo continuo dal perch.", en: "Be on the glidepath when you roll out: descend steadily from the perch." },
  fin: { it: "Finale corto: inizia prima la virata base o allarga un po' il sottovento.", en: "Short final: start the base turn earlier or widen the downwind a little." },
};

export function CircuitTrend({ all, mine, params, lang }: { all: LogLanding[]; mine: LogLanding[]; params: Params; lang: L }) {
  const en = lang === "en";
  const my = mine.filter((r) => r.ci).slice(-20), sq = all.filter((r) => r.ci), last = my[my.length - 1];
  if (!my.length) return null;
  const S = circuitStd(last.ci!.f, params) as CircuitStd & Record<string, W>;
  const items = CIRCUIT_ITEMS.filter((x) => S[x.k]);
  const names: Record<string, [string, string]> = { brk: ["Punto della break", "Break point"], perch: ["Perch (gradi)", "Perch (degrees)"], roll: ["Fine virata in finale", "Rolled out on final"] };
  // Against the standard of the latest circuit (USAF overhead, or FCLP): the circuits on the other one are left out.
  const vals = (xs: LogLanding[], k: string) => xs.filter((r) => r.ci!.f === last.ci!.f).map((r) => r.ci!.v[k]).filter((v): v is number => v !== undefined);
  const bars: Bar[] = items.map((x) => ({ k: x.k, name: names[x.k]?.[en ? 1 : 0] ?? (en ? x.en : x.it), unit: x.k === "brk" ? (en ? "runway" : "pista") : x.unit, d: x.unit === "nm" || x.k === "brk" ? 2 : 0, w: S[x.k]!, my: vals(my, x.k), sq: vals(sq, x.k) }));
  const len = 2500, ab = ((S.abeam[0] + S.abeam[1]) / 2) * NM, b = len * ((S.brk[0] + S.brk[1]) / 2), rollA = -((S.roll[0] + S.roll[1]) / 2) * NM;
  // Left-hand circuits above the runway, right-hand ones below (Tommy 16/12/2026); the standard on each side flown.
  const sideOf = (r: LogLanding) => Math.sign(r.ci!.pts.reduce((m, q) => (Math.abs(q[1]) > Math.abs(m) ? q[1] : m), 0)) || 1;
  const sides = new Set(my.map(sideOf)), sp0 = racetrack(-3 * NM, b, ab, rollA, 0), flip = (ps: [number, number][]) => ps.map(([a, c]) => [a, -c] as [number, number]);
  const sp = sideOf(last) > 0 ? sp0 : flip(sp0), sp2 = sides.size > 1 ? flip(sp) : undefined;
  const MKN: Record<string, string> = { brk: "break", abeam: en ? "abeam" : "traverso", perch: "perch", roll: en ? "rolled out" : "in finale" };
  const near = (r: LogLanding, t: number) => r.ci!.pts.reduce((b, q) => (Math.abs(q[3] - t) < Math.abs(b[3] - t) ? q : b));
  const tracks: Track[] = my.map((r) => ({ pts: r.ci!.pts.map(([a, c]) => [a, c] as [number, number]), col: ROUND_COLOR[r.cg ?? 3]?.[0] ?? "#888", last: r === last,
    mk: Object.entries(r.ci!.mk).map(([k, t]) => { const q = near(r, t); return [q[0], q[1], `${MKN[k] ?? k} · ${q[2]} ft`] as [number, number, string]; }) }));
  const avgT = (k: string) => avgOf(my.map((r) => r.ci!.mk[k]).filter((x): x is number => x !== undefined));
  const tB = avgT("brk"), tA = avgT("abeam") ?? -60, tP = avgT("perch") ?? -40, tR = avgT("roll") ?? -20;
  const x0 = Math.min(...my.map((r) => r.ci!.mk.brk ?? r.ci!.mk.abeam ?? -90)) - 8;
  const bands: Band[] = [...(tB !== null ? [{ x0, x1: tB, w: S.init }] : []), { x0: tA - 12, x1: tP, w: S.dw }, { x0: tR - 3, x1: tR + 3, w: S.rollH }];
  const xs: [number, string][] = [...(tB !== null ? [[tB, "break"] as [number, string]] : []), [tA, en ? "abeam" : "traverso"], [tP, "perch"], [tR, en ? "on final" : "in finale"], [0, en ? "contact" : "contatto"]];
  const cgs = my.map((r) => r.cg ?? 0), sqg = sq.map((r) => r.cg ?? 0);
  return <Section lang={lang} title={en ? "Visual circuit" : "Circuito a vista"}
    sub={en ? "The last 20 circuits before a landing, all brought to the same runway, against the USAF overhead standard (the Navy field break only when ticked as carrier training)." : "Gli ultimi 20 circuiti prima di un atterraggio, tutti riportati alla stessa pista, confrontati con lo standard Overhead USAF (FCLP solo se segnato training portaerei)."}
    kpi={[[`${my.length} ${en ? "of" : "su"} ${mine.filter((x) => !x.ga).length}`, en ? "Landings with a circuit" : "Atterraggi con circuito", `${my.filter((r) => r.ci!.nb).length} ${en ? "without a break" : "senza break"}`],
      [nf(avgOf(cgs)!, lang, 2), en ? "Circuit grade average" : "Media voto circuito", `${T[lang].sq} ${sqg.length ? nf(avgOf(sqg)!, lang, 2) : "—"}`],
      [kpiPct(bars), en ? "Points in standard" : "Punti in standard", en ? "every point of every circuit" : "tutti i punti di tutti i circuiti"],
      [`${pct(my.filter((r) => r.cg === 5).length, my.length)}%`, en ? "Circuits graded 5" : "Circuiti da 5", en ? "no point out" : "nessun punto fuori"]]}
    topT={en ? "Every circuit from above" : "Tutti i circuiti dall'alto"}
    top={<TopAll lang={lang} tracks={tracks} std={sp} std2={sp2} legend={en ? "green dashes = standard · white = the latest · colour = circuit grade" : "tratteggio verde = standard · bianco = l'ultimo · colore = voto del circuito"}
      ground={(X, Y, sc) => <g><rect x={X(0)} y={Y(25)} width={len * sc} height={Math.max(4, 50 * sc)} fill="#3b3d44" stroke="#fff" strokeWidth={0.6} /><text x={X(0)} y={Y(25) - 6} fill="#cacaca" fontSize={10}>{en ? "runway (all brought to the same threshold)" : "pista (tutte riportate alla stessa soglia)"}</text></g>} />}
    barsT={en ? "Circuit points in standard" : "Punti del circuito in standard"} bars={bars}
    hT={en ? "Height along the circuit" : "Quota lungo il circuito"}
    height={<HAll series={my.map((r) => ({ pts: r.ci!.pts.map(([, , h, t]) => [t, h] as [number, number]), last: r === last }))} bands={bands} xs={xs} x0={x0} x1={2}
      corr={[[[tP, S.dw[0], S.dw[1]], [tR, S.rollH[0], S.rollH[1]], [0, 0, 30]]]} />}
    hcap={en ? "Across: seconds to the contact (all lined up on the contact) · green bands = standard (initial, downwind, rolled out) · light green = the descent from the perch to the contact · white = the latest · red = the others." : "In orizzontale i secondi al contatto (tutti allineati sul contatto) · bande verdi = standard (initial, sottovento, fine virata) · verde chiaro = la discesa dal perch al contatto · bianco = l'ultimo · rosso = gli altri."}
    faults={<Faults bars={bars} lang={lang} tips={CT_TIPS} title={en ? "Recurring faults in the circuit" : "Difetti ricorrenti del circuito"} of={en ? "of the circuits" : "dei circuiti"} />} />;
}

// ---------------------------------------------------------------------------
// Greenie: the Case I pattern.

const PK = ["break", "downwind", "abeam", "ninety", "fortyfive", "groove"] as const;
const PLAB: Record<string, string> = { break: "break", downwind: "downwind", abeam: "abeam", ninety: "the 90", fortyfive: "the 45", groove: "groove" };
const P_TIPS: Record<string, { it: string; en: string }> = {
  initZ: { it: "Arriva all'initial già a 800 ft e tienili fino alla break.", en: "Be at 800 ft at the initial and hold it to the break." },
  initKt: { it: "Stabilizza l'airspeed dell'initial già a 3 nm.", en: "Settle the initial airspeed by 3 nm." },
  brkKt: { it: "Tieni l'airspeed della break dello standard: troppo veloce allunga il downwind.", en: "Hold the standard break airspeed: too fast stretches the downwind." },
  break: { it: "La break si fa livellati a 800 ft, non salendo.", en: "Break level at 800 ft, not climbing." },
  downwind: { it: "Scendi a 600 ft subito dopo la break e stabilizza in downwind: niente scalini.", en: "Descend to 600 ft right after the break and settle on downwind: no steps." },
  abeam: { it: "Regola il bank della break: più bank = downwind più stretto. Controlla l'abeam distance.", en: "Adjust the break bank: more bank = a tighter downwind. Check the abeam distance." },
  ninety: { it: "Inizia la discesa all'abeam con un rateo costante: al 90 devi essere già sulla quota giusta.", en: "Start down at the abeam at a steady rate: be at the right height at the 90." },
  fortyfive: { it: "Dal 90 continua a scendere con la stessa pendenza: il 45 arriva da solo se il 90 era giusto.", en: "Keep the same descent from the 90: the 45 follows if the 90 was right." },
  groove: { it: "Groove corto = virata finale troppo stretta o overshoot; lungo = downwind largo. Allarga o stringi di poco l'abeam.", en: "Short groove = final turn too tight or an overshoot; long = wide downwind. Adjust the abeam a little." },
};

export function PatternTrend({ mine: mineAll, all, params, lang }: { mine: LogPass[]; all: LogPass[]; params: Params; lang: L }) {
  const en = lang === "en", P = params;
  const mine = mineAll.filter((x) => x.case === 1 && x.trk?.length).slice(-20), sq = all.filter((x) => x.case === 1);
  if (!mine.length) return null;
  const last = mine[mine.length - 1];
  const std: Record<string, W> = { initZ: [num(P, "break") - 50, num(P, "break") + 50], initKt: win(P, "initialKt", 25), brkKt: win(P, "breakKt", 25), break: [num(P, "break") - 50, num(P, "break") + 50], downwind: [num(P, "downwind") - 50, num(P, "downwind") + 50], abeam: range(P, "abeam"), ninety: win(P, "ninety", 50), fortyfive: range(P, "fortyfive"), groove: range(P, "groove") };
  const get = (r: LogPass, k: string) => (k === "initZ" ? r.initZ : k === "initKt" ? r.initKt : k === "brkKt" ? r.brkKt : k === "groove" ? r.groove : r.pat?.[k as "break"]);
  // With the shit hot break the break and the downwind don't count (Tommy 9/12).
  const vals = (xs: LogPass[], k: string) => xs.filter((r) => !(r.shitHot && ["brkKt", "break", "downwind", "abeam"].includes(k))).map((r) => get(r, k)).filter((v): v is number => v !== undefined);
  const def: [string, string, string, number?][] = [["initZ", "Initial · altitude", "ft"], ["initKt", "Initial · airspeed", "kt"], ["brkKt", "Break · airspeed", "kt"], ["break", "Break · altitude", "ft"], ["downwind", "Downwind · altitude", "ft"], ["abeam", "Abeam distance", "nm", 2], ["ninety", "The 90 · altitude", "ft"], ["fortyfive", "The 45 · altitude", "ft"], ["groove", "Groove time", "s", 1]];
  const bars: Bar[] = def.map(([k, name, unit, d]) => ({ k, name, unit, d, w: std[k], my: vals(mine, k), sq: vals(sq, k) }));
  const tracks: Track[] = mine.map((r) => ({ pts: r.trk!.map(([a, c]) => [a, c] as [number, number]), col: GRADE_STYLE[r.grade]?.bg ?? "#888", last: r === last,
    mk: PK.filter((k) => r.pk?.[k] !== undefined && r.trk![r.pk[k]!]).map((k) => { const q = r.trk![r.pk![k]!]; return [q[0], q[1], `${PLAB[k]} · ${q[2]} ft`] as [number, number, string]; }) }));
  const ab = ((std.abeam[0] + std.abeam[1]) / 2) * NM;
  const sp = racetrack(-3 * NM, 600, ab, -1150, 0, 0.8, -1150 * Math.sin((num(P, "angled") * Math.PI) / 180));   // groove on the final course
  // Height: each leg over the same width.
  const seg = (r: LogPass) => { const out: [number, number][] = []; PK.slice(0, -1).forEach((k, j) => { const i0 = r.pk?.[k], i1 = r.pk?.[PK[j + 1]]; if (i0 === undefined || i1 === undefined) return; for (let i = i0; i <= Math.min(i1, r.trk!.length - 1); i++) out.push([j + (i - i0) / Math.max(1, i1 - i0), r.trk![i][2]]); }); return out; };
  const bands: Band[] = [{ x0: -0.08, x1: 0.08, w: std.break }, { x0: 0.85, x1: 2.1, w: std.downwind }, { x0: 2.92, x1: 3.08, w: std.ninety }, { x0: 3.92, x1: 4.08, w: std.fortyfive }];
  const g = mine.filter((r) => r.groove !== undefined);
  return <Section lang={lang} title="Case I pattern"
    sub={en ? "The last 20 Case I patterns around the ship, from the break to the groove, against the standard (JATF OM R04 and P-1211, in Standards and parameters)." : "Gli ultimi 20 Case I pattern intorno alla nave, dalla break al groove, confrontati con lo standard (JATF OM R04 e P-1211, in Standard e parametri)."}
    kpi={[[`${mine.length}`, "Case I pattern", `${mine.filter((r) => r.shitHot).length} shit hot break`], [kpiPct(bars), en ? "Checkpoints in standard" : "Checkpoint in standard", `${T[lang].allPts} ${en ? "the patterns" : "i pattern"}`],
      [g.length ? `${nf(avgOf(g.map((r) => r.groove!))!, lang, 1)} s` : "—", en ? "Average groove time" : "Groove time medio", `standard ${nf(std.groove[0], lang)}–${nf(std.groove[1], lang)} s`],
      [last.pat?.abeam !== undefined ? `${nf(last.pat.abeam, lang, 2)} nm` : "—", en ? "Latest abeam" : "Ultimo abeam", `standard ${nf(std.abeam[0], lang, 1)}–${nf(std.abeam[1], lang, 1)} nm`]]}
    topT={en ? "Pattern from above (ground track)" : "Pattern dall'alto (ground track)"}
    top={<TopAll lang={lang} tracks={tracks} std={sp} legend={en ? "green dashes = standard pattern · white = the latest · colour = LSO grade" : "tratteggio verde = pattern standard · bianco = l'ultimo · colore = voto LSO"}
      ground={(X, Y, sc) => <g><rect x={X(-30)} y={Y(20)} width={333 * sc} height={Math.max(4, 40 * sc)} fill="#5b6170" stroke="#fff" strokeWidth={0.6} /><text x={X(-30)} y={Y(20) - 6} fill="#cacaca" fontSize={10}>CVN</text></g>} />}
    barsT={en ? "Pattern checkpoints in standard" : "Checkpoint del pattern in standard"} bars={bars}
    hT="Pattern altitudes" height={<HAll series={mine.map((r) => ({ pts: seg(r), last: r === last }))} bands={bands} xs={PK.map((k, j) => [j, PLAB[k]] as [number, string])} x0={-0.15} x1={5.05}
      corr={[[[0, std.break[0], std.break[1]], [1, std.downwind[0], std.downwind[1]]], [[2, std.downwind[0], std.downwind[1]], [3, std.ninety[0], std.ninety[1]], [4, std.fortyfive[0], std.fortyfive[1]]]]} />}
    hcap={en ? "Each leg of the pattern has the same width, from the break to the groove · green bands = standard at each checkpoint, light green = between them · white = the latest · red = the others. With a shit hot break, break and downwind don't count." : "Ogni leg del pattern ha la stessa larghezza, dalla break al groove · bande verdi = standard a ogni checkpoint, verde chiaro = tra un checkpoint e l'altro · bianco = l'ultimo · rosso = gli altri. Con lo shit hot break, break e downwind non contano."}
    faults={<Faults bars={bars} lang={lang} tips={P_TIPS} title={en ? "Recurring faults in the pattern" : "Difetti ricorrenti nel pattern"} of={en ? "of the patterns" : "dei pattern"} />} />;
}

// ---------------------------------------------------------------------------
// Greenie: the Case III approach, from the commence to the groove.

const C3_TIPS: Record<string, { it: string; en: string }> = {
  marshal: { it: "Tieni il fix del marshal a angels + 15 nm: il commence parte da lì all'orario EAT.", en: "Hold the marshal fix at angels + 15 nm: the commence starts there at your EAT." },
  com: { it: "Dal commence 250 kt e 4.000 ft/min fino al platform: imposta subito il rateo e tienilo col VSI.", en: "From the commence 250 kt and 4,000 ft/min to the platform: set the rate at once and hold it on the VSI." },
  below: { it: "Al platform riduci a 2.000 ft/min fino a 1.200 ft: livella in anticipo per non scendere sotto.", en: "At the platform reduce to 2,000 ft/min down to 1,200 ft: lead the level-off." },
  d8: { it: "A 1.200 ft livellato prima del dirty-up: carrello e flap fuori e trimma on speed senza perdere quota.", en: "Level at 1,200 ft before the dirty-up: gear and flaps down, trim on speed without losing height." },
  i3: { it: "Tieni 1.200 ft livellato fino all'intercetto: scendi solo quando intercetti il glideslope.", en: "Hold 1,200 ft to the intercept: start down only on the glideslope." },
  l8: { it: "Correggi il final bearing presto, sui 10 nm: dopo il dirty-up servono solo piccole correzioni.", en: "Fix the final bearing early, around 10 nm: after the dirty-up only small corrections." },
  l3: { it: "All'intercetto devi essere già sull'asse del ponte angolato: segui il needle dell'ICLS/ACLS.", en: "Be on the angled-deck centreline at the intercept: follow the ICLS/ACLS needle." },
};

export function Case3Trend({ mine: mineAll, all, params, lang }: { mine: LogPass[]; all: LogPass[]; params: Params; lang: L }) {
  const en = lang === "en", P = { platform: num(params, "platform"), dirty: num(params, "dirty"), dirtyNm: num(params, "dirtyNm"), intercept: num(params, "intercept") };
  const mine = mineAll.filter((x) => x.case === 3 && x.c3?.length).slice(-20), sq = all.filter((x) => x.case === 3 && x.c3?.length);
  if (!mine.length) return null;
  const last = mine[mine.length - 1];
  const at = (r: LogPass, nm: number) => r.c3!.find((q) => q[0] <= nm);
  const chk = (r: LogPass) => {
    const a = r.c3!, c = a[0], A = Math.round(c[1] / 1000);
    const plat = a.findIndex((q) => q[1] <= P.platform + 50), dd = a.findIndex((q) => q[1] <= P.dirty + 100);
    const rate = (i0: number, i1: number) => (i1 > i0 && a[i0][0] > a[i1][0] ? ((a[i0][1] - a[i1][1]) / (a[i0][0] - a[i1][0])) * (250 / 60) : undefined);
    const p8 = at(r, P.dirtyNm), p3 = at(r, P.intercept);
    return { marshal: c[0] - (A + 15), plat: plat >= 0 ? a[plat][0] - (c[0] - (A * 1000 - P.platform) / 960) : undefined, com: plat > 0 ? rate(0, plat) : undefined, below: plat >= 0 && dd > plat ? rate(plat, dd) : undefined, d8: p8?.[1], i3: p3?.[1], l8: p8 ? Math.abs(p8[2]) : undefined, l3: p3 ? Math.abs(p3[2]) : undefined } as Record<string, number | undefined>;
  };
  const C = new Map([...new Set([...mine, ...sq])].map((r) => [r, chk(r)]));
  const def: [string, string, string, W, number?][] = [["marshal", "Marshal · distance", en ? "nm off" : "nm di scarto", [-1, 1], 1], ["plat", "Platform · distance", en ? "nm off" : "nm di scarto", [-1, 1], 1], ["com", "Commence · descent rate", "ft/min", [3500, 4500]], ["below", "Below platform · descent rate", "ft/min", [1700, 2300]],
    ["d8", "Dirty-up · altitude", "ft", [P.dirty - 100, P.dirty + 100]], ["i3", "Glideslope intercept · altitude", "ft", [P.dirty - 100, P.dirty + 100]], ["l8", `Lineup at ${nf(P.dirtyNm, lang)} nm`, "m", [0, 150]], ["l3", `Lineup at ${nf(P.intercept, lang)} nm`, "m", [0, 50]]];
  const vals = (xs: LogPass[], k: string) => xs.map((r) => C.get(r)![k]).filter((v): v is number => v !== undefined);
  const bars: Bar[] = def.map(([k, name, unit, w, d]) => ({ k, name, unit, w, d, my: vals(mine, k), sq: vals(sq, k) }));
  // The standard profile from the latest marshal: commence at angels + 15 nm, 4,000 ft/min (250 kt) to the
  // platform, 2,000 ft/min to 1,200 ft, level through the dirty-up to the intercept, then the glideslope.
  const A = Math.round(last.c3![0][1] / 1000), cm = A + 15, pD = cm - (A * 1000 - P.platform) / 960, lv = pD - (P.platform - P.dirty) / 480;
  const gsFt = (d: number) => P.dirty * (d / P.intercept);
  const stdP: [number, number][] = [[-cm, A * 1000], [-pD, P.platform], [-lv, P.dirty], [-P.intercept, P.dirty], [0, 40]];
  const corr: [number, number, number][][] = [
    [[-cm, A * 1000 - 400, A * 1000 + 400], [-pD, P.platform - 400, P.platform + 400]],
    [[-pD, P.platform - 300, P.platform + 300], [-lv, P.dirty - 300, P.dirty + 300]],
    [[-lv, P.dirty - 100, P.dirty + 100], [-P.intercept, P.dirty - 100, P.dirty + 100]],
    Array.from({ length: 13 }, (_, i) => { const d = P.intercept * (1 - i / 12); return [-d, gsFt(d) - 20 - 30 * d, gsFt(d) + 20 + 30 * d] as [number, number, number]; }),
  ];
  const x0 = -Math.min(32, Math.max(cm, ...mine.map((r) => r.c3![0][0])) + 1);
  const top = <FinalBearing mine={mine} last={last} x0={x0} P={P} lang={lang} />;
  const l3 = vals(mine, "l3");
  return <Section lang={lang} title="Case III approach"
    sub={en ? "The last 20 Case III, from the commence to the groove, against the standard (P-1211 and JATF OM R04 §3.7, in Standards and parameters). The groove and the ball call are in the LSO sections above." : "Gli ultimi 20 Case III, dal commence al groove, confrontati con lo standard (P-1211 e JATF OM R04 §3.7, in Standard e parametri). Il groove e la ball call sono nelle sezioni LSO sopra."}
    kpi={[[`${mine.length}`, "Case III approach", `${mine.filter((r) => r.result === "trap").length} trap`], [kpiPct(bars), en ? "Checkpoints in standard" : "Checkpoint in standard", `${T[lang].allPts} ${en ? "the approaches" : "gli approach"}`],
      [l3.length ? `${Math.round(avgOf(l3)!)} m` : "—", en ? `Average lineup at ${nf(P.intercept, lang)} nm` : `Lineup medio a ${nf(P.intercept, lang)} nm`, en ? "standard within 50 m" : "standard entro 50 m"],
      [`${Math.round(last.c3![0][0])} nm`, en ? "Latest commence" : "Ultimo commence", `angels ${Math.round(last.c3![0][1] / 1000)}`]]}
    topT={en ? "Final bearing from above (lineup ×10)" : "Final bearing dall'alto (lineup ×10)"} top={top}
    barsT={en ? "Approach checkpoints in standard" : "Checkpoint dell'approach in standard"} bars={bars}
    hT="Approach profile" height={<HAll series={mine.map((r) => ({ pts: r.c3!.map((q) => [-q[0], q[1]] as [number, number]), last: r === last }))} std={stdP}
      corr={corr} bands={[{ x0: -cm - 1, x1: -cm + 1, w: [A * 1000 - 500, A * 1000 + 500] }, { x0: -pD - 1, x1: -pD + 1, w: [P.platform - 200, P.platform + 200] }, { x0: -P.dirtyNm - 0.3, x1: -P.dirtyNm + 0.3, w: [P.dirty - 100, P.dirty + 100] }, { x0: -P.intercept - 0.3, x1: -P.intercept + 0.3, w: [P.dirty - 100, P.dirty + 100] }]}
      xs={[[-cm, `marshal · angels ${A}`], [-pD, "platform"], [-P.dirtyNm, "dirty-up"], [-P.intercept, "glideslope intercept"], [0, "CVN"]]} x0={x0} x1={0.2} />}
    hcap={en ? "Across: nm from the ship · green dashes = standard profile from the latest marshal (commence 4,000 ft/min, platform 5,000 ft, 2,000 ft/min, 1,200 ft to the intercept, glideslope) · light green = its window, darker boxes = marshal, platform, dirty-up and intercept · white = the latest." : "In orizzontale le nm dalla nave · tratteggio verde = profilo standard dall'ultimo marshal (commence 4.000 ft/min, platform 5.000 ft, 2.000 ft/min, 1.200 ft fino all'intercetto, glideslope) · verde chiaro = la sua finestra, riquadri più scuri = marshal, platform, dirty-up e intercetto · bianco = l'ultimo."}
    faults={<Faults bars={bars} lang={lang} tips={C3_TIPS} title={en ? "Recurring faults in the approach" : "Difetti ricorrenti nell'approach"} of={en ? "of the approaches" : "degli approach"} />} />;
}

/** Case III final bearing from above, the lineup ×10, with zoom (Tommy 12/12). */
function FinalBearing({ mine, last, x0, P, lang }: { mine: LogPass[]; last: LogPass; x0: number; P: { dirtyNm: number; intercept: number }; lang: L }) {
  const LW = 560, LH = 230, Z = useZoom(LW, LH), cid = useId().replace(/:/g, "");
  const lx = (nm: number) => Z.zx(30 + ((nm - x0) / (0 - x0)) * (LW - 44)), ly = (m: number) => Z.zy(LH / 2 - (m / 400) * (LH / 2 - 20));
  const ticks = [-25, -20, -15, -10, -P.dirtyNm, -P.intercept, -1].filter((v, i, xs) => v > x0 && xs.indexOf(v) === i);
  return <div className="zwrap">{Z.controls(lang === "en")}
    <svg viewBox={`0 0 ${LW} ${LH}`} width="100%" role="img" aria-label="Final bearing" {...Z.bind}><defs><clipPath id={cid}><rect width={LW} height={LH} /></clipPath></defs><rect width={LW} height={LH} fill="#22271f" />
      <g clipPath={`url(#${cid})`}>
        <path d={`M${lx(x0)},${ly(150)} L${lx(-P.intercept)},${ly(50)} L${lx(0)},${ly(12)} L${lx(0)},${ly(-12)} L${lx(-P.intercept)},${ly(-50)} L${lx(x0)},${ly(-150)} Z`} fill="#1d8f4a" opacity={0.22} />
        <line x1={lx(x0)} x2={lx(0)} y1={ly(0)} y2={ly(0)} stroke="#6fd897" strokeDasharray="6 5" />
        {ticks.map((v) => <g key={v}><line x1={lx(v)} x2={lx(v)} y1={0} y2={LH - 18} stroke="#5b6170" strokeDasharray="3 4" /><text x={lx(v)} y={LH - 5} fill="#9a9ea6" fontSize={10} textAnchor="middle">{nf(-v, lang)} nm</text></g>)}
        {[...mine].sort((a, b) => Number(a === last) - Number(b === last)).map((r, i) => <polyline key={i} points={r.c3!.filter((q) => q[0] <= -x0).map((q) => `${lx(-q[0]).toFixed(1)},${ly(Math.max(-400, Math.min(400, q[2]))).toFixed(1)}`).join(" ")} fill="none" stroke={r === last ? "#fff" : GRADE_STYLE[r.grade]?.bg ?? "#888"} strokeWidth={r === last ? 2.2 : 1.3} opacity={r === last ? 1 : 0.65} />)}
        {mine.map((r, i) => [P.dirtyNm, P.intercept].map((d) => { const q = r.c3!.find((x) => x[0] <= d); return q ? <circle key={`${i}-${d}`} cx={lx(-q[0])} cy={ly(Math.max(-400, Math.min(400, q[2])))} r={r === last ? 4 : 2.6} fill={r === last ? "#fff" : GRADE_STYLE[r.grade]?.bg ?? "#888"} stroke="#111" strokeWidth={0.6} /> : null; }))}
      </g>
      <text x={8} y={ly(380)} fill="#9a9ea6" fontSize={10}>400 m</text><text x={8} y={ly(-380)} fill="#9a9ea6" fontSize={10}>400 m</text>
      <text x={LW - 8} y={ly(0) - 6} fill="#9a9ea6" fontSize={10.5} textAnchor="end">CVN →</text></svg></div>;
}
