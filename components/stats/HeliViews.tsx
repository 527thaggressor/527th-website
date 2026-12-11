"use client";
// Landing Board · Elicotteri (Tommy 11/12/2026, preview elicotteri-v1/5-dettaglio): the views of
// a helicopter landing. The approach angle (its band = the mean ± the window: what counts is
// keeping it, not the number), the ground speed (amber where it goes up again), the hover
// (height and drift seen from above), the slide at the contact seen from above (green, amber
// and red zones) and roll and pitch magnified ×4.
import { heliApproach, type HeliLanding } from "@/lib/heli";
import { num, range, type Params } from "@/lib/stats-params";
import type { RunwayLanding } from "@/lib/landing";

type L = "it" | "en";
const C = { ok: "#6fd897", warn: "#c99a1c", bad: "#b3202e", red: "#ec1b30", mute: "#9a9ea6", grid: "#2c2f36", ax: "#5b6170", w: "#f3b223" };
const FT = 3.28084, NM = 1852;
const q = (n: number) => Math.round(n * 10) / 10;
const f1 = (v: number, lang: L, d = 1) => v.toLocaleString(lang === "en" ? "en-GB" : "it-IT", { maximumFractionDigits: d, minimumFractionDigits: 0 });
const tan = (a: number) => Math.tan((a * Math.PI) / 180);

export const HT = {
  it: {
    app: "Avvicinamento · angolo", spd: "Velocità al suolo · deve calare sempre", hov: "Hover prima del contatto", slide: "Scivolata al contatto · vista dall'alto", att: "Assetto al contatto · angoli ×4",
    kinds: { shallow: "radente", normal: "normale", steep: "ripido" } as Record<string, string>, rays: ["radente 5°", "normale 10°", "ripido 15°"],
    appD: (k: string, a: string, d: string, lv: string, nm: string) => `Ultimi ${nm} nm. Riconosciuto ${k}: angolo medio ${a}° (radente ~5°, normale 8–12°, ripido ~15°). La banda verde è il tuo angolo ± la finestra: si vota la costanza, non il numero. Scostamento massimo ${d}° → ${lv}.`,
    appNo: "Troppo pochi punti nel finale per giudicare l'angolo.", up: (v: string) => `risale di ${v} kt`,
    spdD: (a: string, b: string) => `In ambra dove la velocità risale: oltre ${a} kt è un po' fuori, oltre ${b} kt molto. Sotto i 15 ft (spostamento in hover verso il punto) non conta.`,
    hovBand: (a: string) => `la tua quota di hover ±${a} ft`, drift: (a: string) => `deriva dall'alto · cerchio ${a} ft`,
    hovD: (h: string, d: string, y: string, r: string, dd: string, yy: string, lv: string) => `Standard dell'hover (ATM esercito USA): quota ±${h} ft, deriva entro ${d} ft, prua ±${y}°. Qui: quota ${r} ft, deriva ${dd} ft, prua ±${yy}° → ${lv}.`,
    noHov: "Nessun hover prima del contatto (atterraggio senza hover): si giudicano la velocità avanti fino al limite del running landing e la prua rispetto alla traiettoria.",
    fwd: "avanti", back: "indietro", sx: "sx", dx: "dx", left: "sx", right: "dx",
    slideD: (lat: string, back: string, fwd: string, run: boolean) => `Media dell'ultimo secondo. Verde = va bene; ambra = un po' fuori (sx/dx ${lat} kt, indietro ${back} kt, avanti ${fwd} kt ${run ? "senza hover" : "da hover"}); rosso oltre. Nella board la freccetta in basso a sx indica la direzione.`,
    roll: "rollio", pitch: "beccheggio", attD: (a: string, y: string) => `Archi verdi = entro ±${a}° (da tarare per velivolo).${y}`, yaw: (v: string, a: string) => ` Prua rispetto alla traiettoria: ${v}° (entro ±${a}°).`,
    lv: ["in finestra", "un po' fuori", "molto fuori"],
  },
  en: {
    app: "Approach · angle", spd: "Ground speed · must keep going down", hov: "Hover before the contact", slide: "Slide at the contact · seen from above", att: "Attitude at the contact · angles ×4",
    kinds: { shallow: "shallow", normal: "normal", steep: "steep" } as Record<string, string>, rays: ["shallow 5°", "normal 10°", "steep 15°"],
    appD: (k: string, a: string, d: string, lv: string, nm: string) => `Last ${nm} nm. Recognised as ${k}: mean angle ${a}° (shallow ~5°, normal 8–12°, steep ~15°). The green band is your angle ± the window: what is graded is keeping it, not the number. Largest deviation ${d}° → ${lv}.`,
    appNo: "Too few points on the final to judge the angle.", up: (v: string) => `up ${v} kt`,
    spdD: (a: string, b: string) => `Amber where the speed goes up again: over ${a} kt is a little out, over ${b} kt a lot. Below 15 ft (hover taxi to the spot) it doesn't count.`,
    hovBand: (a: string) => `your hover height ±${a} ft`, drift: (a: string) => `drift from above · circle ${a} ft`,
    hovD: (h: string, d: string, y: string, r: string, dd: string, yy: string, lv: string) => `Hover standard (US Army ATM): height ±${h} ft, drift within ${d} ft, heading ±${y}°. Here: height ${r} ft, drift ${dd} ft, heading ±${yy}° → ${lv}.`,
    noHov: "No hover before the contact (landing without a hover): forward speed up to the running landing limit and heading against the track are judged.",
    fwd: "forward", back: "backward", sx: "L", dx: "R", left: "left", right: "right",
    slideD: (lat: string, back: string, fwd: string, run: boolean) => `Last second's average. Green = fine; amber = a little out (sideways ${lat} kt, backward ${back} kt, forward ${fwd} kt ${run ? "without a hover" : "from a hover"}); red beyond. In the board the arrow bottom left shows which way.`,
    roll: "roll", pitch: "pitch", attD: (a: string, y: string) => `Green arcs = within ±${a}° (to be tuned by aircraft).${y}`, yaw: (v: string, a: string) => ` Heading against the track: ${v}° (within ±${a}°).`,
    lv: ["in its window", "a little out", "a lot out"],
  },
};
const lvOf = (v: number, [a, b]: [number, number]) => (v <= a ? 0 : v <= b ? 1 : 2);
const rng = (r: [number, number], lang: L) => `${f1(r[0], lang)}–${f1(r[1], lang)}`;

export function HeliApproach({ land, P, lang }: { land: RunwayLanding; P: Params; lang: L }) {
  const T = HT[lang], ap = heliApproach(land.path ?? [], P);
  const W = 540, H = 250, pl = 20, pr = 16, pb = 24, maxD = num(P, "hApp") * NM, maxH = tan(17) * maxD * FT;
  const x = (d: number) => q(pl + (1 - d / maxD) * (W - pl - pr)), y = (h: number) => q(H - pb - (Math.min(h, maxH * 1.05) / maxH) * (H - pb - 14));
  const band = (a: number) => tan(a) * maxD * FT;
  const win = range(P, "hAng");
  const marks = [0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0].filter((n) => n * NM <= maxD + 1);
  return (
    <div className="pn"><span className="t">{T.app}</span>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%">
        {ap.ang !== undefined && <polygon points={`${x(0)},${y(0)} ${x(maxD)},${y(band(ap.ang + win[0]))} ${x(maxD)},${y(band(Math.max(0, ap.ang - win[0])))}`} fill={C.ok} opacity={0.12} />}
        <line x1={pl} x2={W - pr} y1={H - pb} y2={H - pb} stroke={C.ax} strokeWidth={2} />
        {[5, 10, 15].map((a, i) => <g key={a}><line x1={x(0)} y1={y(0)} x2={x(maxD)} y2={y(band(a))} stroke={a === 10 ? C.ok : C.mute} strokeDasharray={a === 10 ? "6 4" : "3 4"} strokeWidth={1.2} /><text x={x(maxD) + 2} y={y(band(a)) - 6} fill={a === 10 ? C.ok : C.mute} fontSize={10}>{T.rays[i]}</text></g>)}
        <polyline points={ap.pts.map((p) => `${x(p[0])},${y(Math.max(0, p[1]))}`).join(" ")} fill="none" stroke={C.red} strokeWidth={2} />
        <circle cx={x(0)} cy={y(0)} r={3} fill="#fff" />
        {marks.map((n) => <text key={n} x={x(n * NM)} y={H - 6} fill={C.mute} fontSize={10} textAnchor="middle">{f1(n, lang)} nm</text>)}
      </svg>
      <p className="meta cap">{ap.ang !== undefined && ap.dev !== undefined ? T.appD(T.kinds[ap.kind!], f1(ap.ang, lang), f1(ap.dev, lang), T.lv[lvOf(ap.dev, win)], f1(num(P, "hApp"), lang)) : T.appNo}</p>
    </div>
  );
}

export function HeliSpeed({ land, P, lang }: { land: RunwayLanding; P: Params; lang: L }) {
  const T = HT[lang], ap = heliApproach(land.path ?? [], P);
  const W = 540, H = 250, pl = 46, pr = 16, pb = 24, maxD = num(P, "hApp") * NM;
  const top = Math.max(20, Math.ceil((Math.max(0, ...ap.pts.map((p) => p[2])) + 5) / 20) * 20);
  const x = (d: number) => q(pl + (1 - d / maxD) * (W - pl - pr)), y = (k: number) => q(H - pb - (k / top) * (H - pb - 14));
  const [a, b] = range(P, "hAcc");
  const re = ap.from >= 0 && ap.acc > a ? ap.pts.slice(ap.from, ap.to + 1) : [];
  const mid = re[Math.floor(re.length / 2)];
  const marks = [0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0].filter((n) => n * NM <= maxD + 1);
  return (
    <div className="pn"><span className="t">{T.spd}</span>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%">
        {Array.from({ length: top / 20 + 1 }, (_, i) => i * 20).map((k) => <g key={k}><line x1={pl} x2={W - pr} y1={y(k)} y2={y(k)} stroke={C.grid} /><text x={pl - 6} y={y(k) + 4} fill={C.mute} fontSize={10} textAnchor="end">{k} kt</text></g>)}
        <polyline points={ap.pts.map((p) => `${x(p[0])},${y(p[2])}`).join(" ")} fill="none" stroke={C.red} strokeWidth={2} />
        {re.length > 1 && <polyline points={re.map((p) => `${x(p[0])},${y(p[2])}`).join(" ")} fill="none" stroke={C.w} strokeWidth={4} opacity={0.8} />}
        {mid && <text x={x(mid[0])} y={y(mid[2]) - 10} fill={C.w} fontSize={10.5} textAnchor="middle">{T.up(f1(ap.acc, lang))}</text>}
        {marks.map((n) => <text key={n} x={x(n * NM)} y={H - 6} fill={C.mute} fontSize={10} textAnchor="middle">{f1(n, lang)} nm</text>)}
      </svg>
      <p className="meta cap">{T.spdD(f1(a, lang), f1(b, lang))}</p>
    </div>
  );
}

export function HeliHover({ h, P, lang }: { h: HeliLanding; P: Params; lang: L }) {
  const T = HT[lang], hv = h.hov;
  if (!hv) return <div className="pn full"><span className="t">{T.hov}</span><p className="meta" style={{ margin: "6px 2px" }}>{T.noHov}</p></div>;
  const [hA] = range(P, "hHovH"), [dA] = range(P, "hHovD"), [yA] = range(P, "hHovY");
  const hs = hv.pts.map((p) => p[1]), mean = hs.reduce((s, v) => s + v, 0) / hs.length;
  const dh = Math.max(...hs.map((v) => Math.abs(v - mean))), dd = Math.max(...hv.pts.map((p) => Math.hypot(p[2], p[3])));
  const lv = Math.max(lvOf(dh, range(P, "hHovH")), lvOf(dd, range(P, "hHovD")), lvOf(hv.hdg, range(P, "hHovY")));
  const W = 780, H = 200, pl = 46, pr = 16, pb = 24, Tm = Math.max(1, hv.s);
  const hTop = Math.max(8, Math.ceil((Math.max(...hs) + 2) / 4) * 4);
  const x = (t: number) => q(pl + (t / Tm) * (W - pl - pr)), y = (v: number) => q(H - pb - (v / hTop) * (H - pb - 14));
  const S = 150, c = S / 2, R = Math.max(dA * 1.5, dd * 1.1), sc = (S / 2 - 12) / R;
  const last = hv.pts[hv.pts.length - 1];
  const step = Tm > 20 ? 5 : Tm > 8 ? 3 : 1;
  return (
    <div className="pn full"><span className="t">{T.hov} · {f1(hv.s, lang)} s</span>
      <div className="hhov">
        <svg viewBox={`0 0 ${W} ${H}`} width="100%">
          <rect x={pl} y={y(mean + hA)} width={W - pl - pr} height={q(y(Math.max(0, mean - hA)) - y(mean + hA))} fill={C.ok} opacity={0.12} />
          {Array.from({ length: hTop / 2 + 1 }, (_, i) => i * 2).filter((v) => hTop <= 12 || v % 4 === 0).map((v) => <g key={v}><line x1={pl} x2={W - pr} y1={y(v)} y2={y(v)} stroke={C.grid} /><text x={pl - 6} y={y(v) + 4} fill={C.mute} fontSize={10} textAnchor="end">{v} ft</text></g>)}
          <polyline points={hv.pts.map((p) => `${x(p[0])},${y(p[1])}`).join(" ")} fill="none" stroke={C.red} strokeWidth={2} />
          {Array.from({ length: Math.floor(Tm / step) + 1 }, (_, i) => i * step).map((t) => <text key={t} x={x(t)} y={H - 6} fill={C.mute} fontSize={10} textAnchor="middle">{t} s</text>)}
          <text x={W - pr} y={y(mean + hA) - 5} fill={C.ok} fontSize={10} textAnchor="end">{T.hovBand(f1(hA, lang))}</text>
        </svg>
        <svg viewBox={`0 0 ${S} ${S + 20}`} width="100%">
          <circle cx={c} cy={c} r={q(dA * sc)} fill={C.ok} opacity={0.12} stroke={C.ok} strokeDasharray="3 3" />
          <line x1={c} x2={c} y1={8} y2={S - 8} stroke={C.grid} /><line x1={8} x2={S - 8} y1={c} y2={c} stroke={C.grid} />
          <polyline points={hv.pts.map((p) => `${q(c + p[2] * sc)},${q(c - p[3] * sc)}`).join(" ")} fill="none" stroke={C.red} strokeWidth={1.6} />
          <circle cx={q(c + last[2] * sc)} cy={q(c - last[3] * sc)} r={3} fill="#fff" />
          <text x={c} y={S + 14} fill={C.mute} fontSize={8} textAnchor="middle">{T.drift(f1(dA, lang))}</text>
        </svg>
      </div>
      <p className="meta cap">{T.hovD(f1(hA, lang), f1(dA, lang), f1(yA, lang), `${f1(Math.min(...hs), lang)}–${f1(Math.max(...hs), lang)}`, f1(dd, lang), f1(hv.hdg, lang), T.lv[lv])}</p>
    </div>
  );
}

export function HeliSlide({ h, P, lang }: { h: HeliLanding; P: Params; lang: L }) {
  const T = HT[lang], run = h.kind === "run";
  const lat = range(P, "hSlLat"), back = range(P, "hSlBack"), fwd = range(P, run ? "hRun" : "hSlFwd");
  const top = Math.max(fwd[1] * 1.2, Math.abs(h.sl[0]) * 1.15, Math.abs(h.sl[1]) * 1.15, lat[1] * 1.4, 6);
  const S = 260, c = S / 2, k = (S / 2 - 22) / top;
  const ell = (l: number, f: number, b: number, col: string, op: number) => {
    const pts: string[] = [];
    for (let a = 0; a <= 360; a += 6) { const r = (a * Math.PI) / 180, vx = Math.sin(r), vy = Math.cos(r); pts.push(`${q(c + vx * l * k)},${q(c - vy * (vy > 0 ? f : b) * k)}`); }
    return <polygon points={pts.join(" ")} fill={col} fillOpacity={op} stroke={col} strokeDasharray="3 3" />;
  };
  const px = c + h.sl[1] * k, py = c - h.sl[0] * k;
  const side = `${f1(Math.abs(h.sl[1]), lang)} kt ${h.sl[1] < 0 ? T.left : T.right}`, along = `${f1(Math.abs(h.sl[0]), lang)} ${h.sl[0] < 0 ? T.back : T.fwd}`;
  return (
    <div className="pn"><span className="t">{T.slide}</span>
      <svg viewBox={`0 0 ${S} ${S}`} width="100%" style={{ maxWidth: 300, display: "block", margin: "0 auto" }}>
        <rect x={8} y={8} width={S - 16} height={S - 16} fill={C.bad} fillOpacity={0.1} />{ell(lat[1], fwd[1], back[1], C.warn, 0.22)}{ell(lat[0], fwd[0], back[0], C.ok, 0.16)}
        <line x1={c} x2={c} y1={8} y2={S - 8} stroke={C.grid} /><line x1={8} x2={S - 8} y1={c} y2={c} stroke={C.grid} />
        <text x={c} y={14} fill={C.mute} fontSize={10} textAnchor="middle">{T.fwd}</text><text x={c} y={S - 4} fill={C.mute} fontSize={10} textAnchor="middle">{T.back}</text>
        <text x={10} y={c - 4} fill={C.mute} fontSize={10}>{T.sx}</text><text x={S - 10} y={c - 4} fill={C.mute} fontSize={10} textAnchor="end">{T.dx}</text>
        <path d={`M${c},${c} L${q(px)},${q(py)}`} stroke="#fff" strokeWidth={2} />
        <circle cx={q(px)} cy={q(py)} r={4} fill="#fff" />
        <text x={c + 6} y={S - 20} fill={C.w} fontSize={11}>{side} · {along}</text>
      </svg>
      <p className="meta cap">{T.slideD(rng(lat, lang), rng(back, lang), rng(fwd, lang), run)}</p>
    </div>
  );
}

export function HeliAttitude({ h, pitch, P, lang }: { h: HeliLanding; pitch: number | null | undefined; P: Params; lang: L }) {
  const T = HT[lang], [aA] = range(P, "hAtt"), X = 4;
  const S = 140, c = S / 2, R = 52, lim = (aA * X * Math.PI) / 180;
  const g = (v: number | null | undefined, lab: string) => {
    const r = ((v ?? 0) * X * Math.PI) / 180;
    return (
      <svg viewBox={`0 0 ${S} ${S}`} width="100%">
        <path d={`M${q(c + R * Math.cos(lim))},${q(c + R * Math.sin(lim))} A${R},${R} 0 0 0 ${q(c + R * Math.cos(lim))},${q(c - R * Math.sin(lim))}`} fill="none" stroke={C.ok} strokeWidth={4} opacity={0.6} />
        <path d={`M${q(c - R * Math.cos(lim))},${q(c + R * Math.sin(lim))} A${R},${R} 0 0 1 ${q(c - R * Math.cos(lim))},${q(c - R * Math.sin(lim))}`} fill="none" stroke={C.ok} strokeWidth={4} opacity={0.6} />
        <line x1={c - R} x2={c + R} y1={c} y2={c} stroke={C.ax} strokeDasharray="4 4" />
        {v !== null && v !== undefined && <line x1={q(c - R * Math.cos(r))} y1={q(c + R * Math.sin(r))} x2={q(c + R * Math.cos(r))} y2={q(c - R * Math.sin(r))} stroke="#7cc4ff" strokeWidth={2.5} />}
        <circle cx={c} cy={c} r={3} fill="#fff" />
        <text x={c} y={S - 8} fill={C.mute} fontSize={11} textAnchor="middle">{lab} {v !== null && v !== undefined ? `${f1(v, lang)}°` : "—"}</text>
      </svg>
    );
  };
  return (
    <div className="pn"><span className="t">{T.att}</span>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, maxWidth: 380, margin: "8px auto 0" }}>{g(h.roll, T.roll)}{g(pitch, T.pitch)}</div>
      <p className="meta cap">{T.attD(f1(aA, lang), h.yaw !== undefined ? T.yaw(f1(Math.abs(h.yaw), lang), f1(range(P, "hYaw")[0], lang)) : "")}</p>
    </div>
  );
}
