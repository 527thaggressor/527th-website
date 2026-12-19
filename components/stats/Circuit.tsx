"use client";
// Visual circuit before a runway landing (Tommy 9/12/2026): recognised and graded in lib/circuit.ts
// (overhead break or "circuit without break"), 5 → 1 apart from the landing, on the USAF overhead
// or, ticked by hand by an editor, on the Navy field break (FCLP, carrier practice).
import { useState } from "react";
import type { RunwayLanding, OnRunway } from "@/lib/landing";
import { num, type Params } from "@/lib/stats-params";
import { readCircuit, circuitStd, type CPt } from "@/lib/circuit";
import { CIRCUIT_NAME, CIRCUIT_ITEMS, type Win } from "@/lib/circuit-std";

const NM = 1852;
const q = (n: number) => Math.round(n * 10) / 10;
type L = "it" | "en";

const COL = ["#6fd897", "#f3b223", "#ff6b78"];
const RC: Record<number, [string, string]> = { 5: ["#0f6b37", "#fff"], 4: ["#4f9a22", "#fff"], 3: ["#c99a1c", "#1a1a1a"], 2: ["#7a4b2a", "#fff"], 1: ["#b3202e", "#fff"] };

type Props = { land: RunwayLanding; rw?: OnRunway; P: Params; editor?: boolean; event?: string; sortie?: string; onFclp?: (v: boolean) => void; lang: L };
export function CircuitView({ land, rw, P, editor, event, sortie, onFclp, lang }: Props) {
  const [busy, setBusy] = useState(false);
  const [hov, setHov] = useState<{ v: "top" | "alt"; i: number } | null>(null);
  const c = readCircuit(land, P, rw);
  if (!c || !rw) return null;
  const S = circuitStd(c.fam, P), N = CIRCUIT_NAME[c.fam];
  const it = lang === "it";
  const setFclp = async (v: boolean) => {
    if (!event || !sortie) return;
    setBusy(true);
    const r = await fetch("/api/zone/stats", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ act: "landing", event, id: sortie, fclp: v }) }).catch(() => null);
    setBusy(false);
    if (r?.ok) onFclp?.(v);
  };
  const first = c.brk ?? c.abeam;
  // top-down: along (x) and cross (y), same scale
  // framed on the circuit only, from 5 s before the initial (Tommy 19/12, as on the carrier): what came before is cut off
  const tv = (c.init ?? first).t - (c.brk ? 5 : 10), vis = c.pts.filter((p) => p.t >= tv);
  const W = 1140, H = 300, minA = Math.min(...vis.map((p) => p.a), -S.roll[1] * NM - 300), maxA = Math.max(rw.len, ...vis.map((p) => p.a)) + 300;
  const maxC = Math.max(S.abeam[1] * NM, ...vis.map((p) => Math.abs(p.c))) + 300;
  // Left-hand circuits above the runway, right-hand ones below it (Tommy 16/12/2026): drawn on their real side.
  // The side comes from the downwind (abeam point), not from the first point far from the axis: that can be the
  // approach before the initial, on the other side (Tommy 19/12, right-hand circuit drawn as left-hand).
  const side = (Math.sign(c.abeam.c) || -1) < 0 ? 1 : -1;
  const sc = Math.min((W - 60) / (maxA - minA), (H - 50) / (maxC + 300));
  const X = (a: number) => q(30 + (a - minA) * sc), Y = (v: number) => q(side > 0 ? H - 40 - (v + 300) * sc : 40 + (300 - v) * sc);   // v: metres to the left of the runway
  const std = (() => { // the standard racetrack, dashed
    const r = ((S.abeam[0] + S.abeam[1]) / 2) * NM / 2, b = rw.len * ((S.brk[0] + S.brk[1]) / 2), rollA = -((S.roll[0] + S.roll[1]) / 2) * NM;
    const pts: string[] = [];
    for (let a = -5 * NM / 2; a <= b; a += 100) pts.push(`${X(a)},${Y(0)}`);
    for (let k = 0; k <= 18; k++) { const th = Math.PI * (k / 18); pts.push(`${X(b + r * Math.sin(th))},${Y(side * (r - r * Math.cos(th)))}`); }
    for (let a = b; a >= rollA; a -= 100) pts.push(`${X(a)},${Y(side * 2 * r)}`);
    for (let k = 0; k <= 18; k++) { const th = Math.PI * (k / 18); pts.push(`${X(rollA - r * Math.sin(th))},${Y(side * (r + r * Math.cos(th)))}`); }
    for (let a = rollA; a <= 0; a += 100) pts.push(`${X(a)},${Y(0)}`);
    return pts.join(" ");
  })();
  const marks: [CPt, string][] = [...(c.init ? [[c.init, "initial"] as [CPt, string]] : []), ...(c.brk ? [[c.brk, "break"] as [CPt, string]] : []), [c.abeam, it ? "traverso" : "abeam"], [c.perch, "perch"], [c.p90, "90°"], [c.roll, it ? "in finale" : "rolled out"]];
  // height along the circuit, by time from 5 s before the break
  const t0 = (c.init ?? first).t - (c.brk ? 5 : 10), t1 = c.td.t, HW = 1140, HH = 220, pl = 54, pb = 24;
  const hMax = Math.ceil((Math.max(...c.pts.filter((p) => p.t >= t0).map((p) => p.h), S.init[1]) + 100) / 250) * 250;
  const tx = (t: number) => q(pl + ((t - t0) / (t1 - t0)) * (HW - pl - 16)), hy = (h: number) => q(HH - pb - (h / hMax) * (HH - pb - 12));
  const seg = (ta: number, tb: number, w: Win | undefined, k: string) => !w ? null : <rect key={k} x={tx(ta)} y={hy(w[1])} width={Math.max(0, tx(tb) - tx(ta))} height={hy(w[0]) - hy(w[1])} fill="#1d8f4a" opacity={0.22} />;
  const [rb, rf] = RC[c.grade];
  // Detail boxes (Tommy 19/12, as on the carrier pattern): height above the touchdown point, speed, distance from the
  // runway and time to the contact, at the point under the pointer.
  const hp = vis.filter((p) => p.t <= c.td.t);
  const near = (f: (p: CPt) => number, v: number) => { let b = 0, bd = Infinity; hp.forEach((p, i) => { const d = Math.abs(f(p) - v); if (d < bd) { bd = d; b = i; } }); return b; };
  const ptr = (e: React.PointerEvent<SVGSVGElement>, w: number, h: number) => { const r = e.currentTarget.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * w, ((e.clientY - r.top) / r.height) * h]; };
  const onTop = (e: React.PointerEvent<SVGSVGElement>) => { const [mx, my] = ptr(e, W, H); let b = 0, bd = Infinity; hp.forEach((p, i) => { const d = Math.hypot(X(p.a) - mx, Y(-p.c) - my); if (d < bd) { bd = d; b = i; } }); setHov(bd < 40 ? { v: "top", i: b } : null); };
  const onAlt = (e: React.PointerEvent<SVGSVGElement>) => { const [mx] = ptr(e, HW, HH); setHov(mx >= pl ? { v: "alt", i: near((p) => tx(p.t), mx) } : null); };
  const tip = (p: CPt, cx: number, cy: number) => { const right = cx < 70, rows: [string, string][] = [
    [it ? "Quota" : "Height", `${Math.round(p.h)} ft`], [it ? "Velocità" : "Speed", `${Math.round(p.kt)} kt`],
    [it ? "Distanza dalla pista" : "Distance from the runway", `${(Math.abs(p.c) / NM).toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} nm`],
    [it ? "Al contatto" : "To the contact", `${Math.max(0, Math.round(c.td.t - p.t))} s`]];
    return <div style={{ position: "absolute", left: right ? `calc(${cx}% + 14px)` : undefined, right: right ? undefined : `calc(${100 - cx}% + 14px)`, top: `max(4px, calc(${cy}% - 50px))`, pointerEvents: "none", background: "#121317ee", border: "1px solid #8a8d96", borderRadius: 2, padding: "6px 10px", fontSize: 14, lineHeight: 1.45, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", zIndex: 2 }}>
      {rows.map(([k, v]) => <div key={k}><span style={{ color: "#8b8d94" }}>{k}</span> <b style={{ color: "#fff", font: "600 14px var(--text)", display: "inline" }}>{v}</b></div>)}</div>; };
  const hpt = hov ? hp[hov.i] : undefined;
  return (
    <div className="pn full"><span className="t">{it ? "Circuito a vista" : "Visual circuit"} · {N[lang]}{c.nobreak ? (it ? " · senza break" : " · without break") : ""}</span>
      {editor && <label className="meta" style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", margin: "26px 2px 0" }}><input type="checkbox" checked={c.fam === "navy"} disabled={busy} onChange={(e) => setFclp(e.target.checked)} />{it ? "Training portaerei (FCLP): voto sul field break della Marina" : "Carrier training (FCLP): graded on the Navy field break"}</label>}
      <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "14px 2px 4px" }}>
        <span style={{ width: 40, height: 40, borderRadius: "50%", background: rb, color: rf, display: "grid", placeItems: "center", font: "700 20px var(--display)" }}>{c.grade}</span>
        <span className="meta">{it ? `Voto del circuito ${c.grade}, a parte da quello dell'atterraggio. Standard ${N.it}: si cambia in Standard e parametri.${c.nobreak ? " Entrato in sottovento senza break: votati solo i punti fatti." : ""}${land.cpos && land.cpos > 1 ? ` Numero ${land.cpos} nell'overhead in formazione: il punto della break non è votato.` : ""}` : `Circuit grade ${c.grade}, apart from the landing's. Standard: ${N.en}, editable in Standards and parameters.${c.nobreak ? " Downwind entered without a break: only the points flown are graded." : ""}${land.cpos && land.cpos > 1 ? ` Number ${land.cpos} in a formation overhead: the break point is not graded.` : ""}`}</span>
      </div>
      <div style={{ position: "relative" }}><svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ touchAction: "pan-y", cursor: "crosshair" }} onPointerMove={onTop} onPointerDown={onTop} onPointerLeave={() => setHov(null)}>
        <rect x={0} y={0} width={W} height={H} fill="#22271f" />
        <rect x={X(0)} y={Y(25)} width={rw.len * sc} height={Math.max(4, 50 * sc)} fill="#3b3d44" stroke="#fff" strokeWidth={0.6} />
        <polyline points={std} fill="none" stroke="#6fd897" strokeDasharray="6 5" strokeWidth={1.4} opacity={0.8} />
        <polyline points={vis.map((p) => `${X(p.a)},${Y(-p.c)}`).join(" ")} fill="none" stroke="#ec1b30" strokeWidth={2.2} />
        {marks.map(([p, n]) => <g key={n}><circle cx={X(p.a)} cy={Y(-p.c)} r={4} fill="#fff" /><text x={X(p.a) + 7} y={Y(-p.c) - 7} fill="#fff" fontSize={11.5}>{n} · {Math.round(p.h)} ft · {Math.round(p.kt)} kt</text></g>)}
        <text x={W - 10} y={H - 10} fill="#9a9ea6" fontSize={10.5} textAnchor="end">{it ? "tratteggio verde = circuito standard · rosso = il tuo" : "green dashes = standard circuit · red = yours"}</text>
        {hov?.v === "top" && hpt && <circle pointerEvents="none" cx={X(hpt.a)} cy={Y(-hpt.c)} r={5} fill="#fff" stroke="#16171b" strokeWidth={2} />}
      </svg>{hov?.v === "top" && hpt && tip(hpt, (X(hpt.a) / W) * 100, (Y(-hpt.c) / H) * 100)}</div>
      <span className="t" style={{ position: "static", display: "block", margin: "14px 0 4px" }}>{it ? "Quota lungo il circuito" : "Height along the circuit"}</span>
      <div style={{ position: "relative" }}><svg viewBox={`0 0 ${HW} ${HH}`} width="100%" style={{ touchAction: "pan-y", cursor: "crosshair" }} onPointerMove={onAlt} onPointerDown={onAlt} onPointerLeave={() => setHov(null)}>
        {c.init && c.brk && seg(c.init.t, c.brk.t + 2, S.init, "i")}{seg(c.abeam.t - 15, c.perch.t, S.dw, "d")}
        {S.p90 && seg(c.p90.t - 3, c.p90.t + 3, S.p90, "9")}{seg(c.roll.t - 3, c.roll.t + 3, S.rollH, "r")}
        {Array.from({ length: hMax / 250 + 1 }, (_, k) => k * 250).filter((h) => h % 500 === 0).map((h) => <g key={h}><line x1={pl} x2={HW - 16} y1={hy(h)} y2={hy(h)} stroke="#2c2f36" /><text x={pl - 6} y={hy(h) + 4} fill="#9a9ea6" fontSize={10} textAnchor="end">{h} ft</text></g>)}
        {marks.map(([p, n]) => <g key={n}><line x1={tx(p.t)} x2={tx(p.t)} y1={12} y2={HH - pb} stroke="#5b6170" strokeDasharray="3 4" /><text x={tx(p.t) + 4} y={22} fill="#9a9ea6" fontSize={10.5}>{n}</text></g>)}
        <polyline points={c.pts.filter((p) => p.t >= t0).map((p) => `${tx(p.t)},${hy(p.h)}`).join(" ")} fill="none" stroke="#ec1b30" strokeWidth={2.2} />
        {Array.from({ length: Math.floor((t1 - t0) / 15) + 1 }, (_, k) => k * 15).map((s) => <text key={s} x={tx(t0 + s)} y={HH - 6} fill="#9a9ea6" fontSize={10} textAnchor="middle">{s} s</text>)}
        {hov?.v === "alt" && hpt && <g pointerEvents="none"><line x1={tx(hpt.t)} x2={tx(hpt.t)} y1={12} y2={HH - pb} stroke="#cacaca" /><circle cx={tx(hpt.t)} cy={hy(hpt.h)} r={5} fill="#fff" stroke="#16171b" strokeWidth={2} /></g>}
      </svg>{hov?.v === "alt" && hpt && tip(hpt, (tx(hpt.t) / HW) * 100, (hy(hpt.h) / HH) * 100)}</div>
      <table className="stbl" style={{ marginTop: 10 }}><thead><tr><th>{it ? "Voce" : "Item"}</th><th>Standard</th><th>{it ? "Tuo" : "Yours"}</th><th>{it ? "Punti" : "Points"}</th></tr></thead>
        <tbody>{c.items.map((x) => <tr key={x.k}><td>{(() => { const d = CIRCUIT_ITEMS.find((y) => y.k === x.k)!; return x.k === "fin" && c.fam === "navy" ? (it ? "Groove (secondi in finale)" : "Groove (seconds on final)") : it ? d.it : d.en; })()}</td><td>{x.win[0].toLocaleString(lang)}–{x.win[1].toLocaleString(lang)} {x.unit}</td><td style={{ color: COL[x.level] }}>{x.v.toLocaleString(lang)} {x.unit}</td><td style={{ color: COL[x.level] }}>{x.level === 0 ? "—" : `−${num(P, x.level === 1 ? "ldSlight" : "ldFar").toLocaleString(lang)}`}</td></tr>)}</tbody></table>
      <p className="meta cap">{it ? `Fonte: ${N.src}. Tutti con l'overhead USAF; il field break della Marina solo se l'atterraggio è segnato come training portaerei (FCLP).` : `Source: ${N.src}. Everyone on the USAF overhead; the Navy field break only when the landing is ticked as carrier training (FCLP).`}</p>
    </div>
  );
}
