"use client";
// The landing debrief, as the approved preview greenie-board v3 (Tommy 8/12/2026):
// grade with the LSO calls in plain words, the pattern seen from above against the standard
// one (Case I) or the approach from 10 nm (Case III), the height along the pattern, the
// standard of every section with the LSO call, and the groove point by point (glideslope,
// lineup, AoA, ramp and wires) with the groove entry (NATOPS: wings level on final) and how
// many seconds before the touchdown it was. The distance shown is selectable, 10 nm to 1 nm.
import { useState } from "react";
import { acName } from "@/lib/flight-log";
import type { Grade, Pass } from "@/lib/tacstats";
import { lsoTranslate } from "@/lib/tacstats";
import { GRADE_STYLE, GRADES, gradeLabel } from "@/lib/greenie";
import { withDefaults, range, num, type Params } from "@/lib/stats-params";
import { GSquare } from "./Greenie";

const NM = 1852, FT = 3.28084;
type Sec = "X" | "IM" | "IC" | "AR";
const SECS: Sec[] = ["X", "IM", "IC", "AR"];
const SEC_D: Record<Sec, number> = { X: 0.75 * NM, IM: 0.5 * NM, IC: 0.25 * NM, AR: 60 };
const C = { ok: "#6fd897", warn: "#e3b53b", bad: "#ec1b30", grid: "#33353b", mute: "#8b8d94", line: "#fff", std: "#1d8f4a" };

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
    ? { title: "Carrier landing", trap: "trap", bolter: "bolter", wo: "wave-off", wire: "wire", pts: "points", grade: "Grade", autoT: "calculated from the Tacview", lsoT: "confirmed by the LSO", by: "by", pattern: "Pattern", flight: "Mission", acShip: "Aircraft · ship", groove: "Groove", confirm: "✓ Confirm grade", edit: "✎ Correct", save: "Save", cancel: "Cancel", close: "Close", comment: "LSO comment", shitHot: "Shit hot break", night: "night", day: "day", legend: "In brackets = a little; plain = a lot; underlined = very much.", top: "Pattern · seen from above", topD: "green = standard Case I pattern (with its tolerance band) · white = your flight", alt: "Height along the pattern", altD: "height (ft) · green boxes = standard height at each point", c3: "Approach · seen from the side (Case III)", c3D: "platform, dirty-up at 10 nm and the glideslope from 3 nm · white = your flight", c3top: "Approach · seen from above", stdT: "Standard by section", sec: "Section", std: "Standard", you: "Your flight", call: "LSO call", res: "Section", stdNote: "Standards from the P-1211 / NATOPS, tuned by our LSO in Standard and parameters.", gT: "The groove, point by point", gD: "glideslope, lineup, attitude, ramp and wires", dist: "Distance", gs: "Glideslope · side view", lu: "Lineup · seen from above", aoaT: "Attitude (AoA)", ramp: "Ramp and wires", entry: "groove entry", before: "before the touchdown", ideal: "ideal", noAoa: "This Tacview has no AoA (DCS doesn't always write it).", rampIdeal: "ideal over the ramp", hook: "over the ramp", left: "left", right: "right", noData: "No data at this distance.", circuit: "PATTERN", grooveH: "GROOVE", case3: "CASE III" }
    : { title: "Appontaggio", trap: "appontato", bolter: "bolter", wo: "wave-off", wire: "cavo", pts: "punti", grade: "Voto", autoT: "calcolato dal Tacview", lsoT: "confermato dall'LSO", by: "di", pattern: "Circuito", flight: "Missione", acShip: "Velivolo · nave", groove: "Groove", confirm: "✓ Conferma voto", edit: "✎ Correggi", save: "Salva", cancel: "Annulla", close: "Chiudi", comment: "Commento LSO", shitHot: "Shit hot break", night: "notte", day: "giorno", legend: "Tra parentesi = un po'; senza = molto; sottolineato = moltissimo.", top: "Circuito · vista dall'alto", topD: "verde = circuito standard Case I (con la fascia di tolleranza) · bianco = il tuo volo", alt: "Quota lungo il circuito", altD: "quota (ft) · riquadri verdi = quota standard di ogni punto", c3: "Avvicinamento · vista di lato (Case III)", c3D: "platform, dirty-up a 10 nm e planata da 3 nm · bianco = il tuo volo", c3top: "Avvicinamento · vista dall'alto", stdT: "Standard per sezione", sec: "Sezione", std: "Standard", you: "Il tuo volo", call: "Chiamata LSO", res: "Sezione", stdNote: "Standard dal P-1211 / NATOPS, tarati dal nostro LSO in Standard e parametri.", gT: "Il groove, punto per punto", gD: "planata, allineamento, assetto, rampa e cavi", dist: "Distanza", gs: "Planata · vista di lato", lu: "Allineamento · vista dall'alto", aoaT: "Assetto (AoA)", ramp: "Rampa e cavi", entry: "inizio groove", before: "prima dell'appontaggio", ideal: "ideale", noAoa: "Questo Tacview non ha l'AoA (DCS non sempre lo scrive).", rampIdeal: "ideale sopra la rampa", hook: "sopra la rampa", left: "sinistra", right: "destra", noData: "Nessun dato a questa distanza.", circuit: "CIRCUITO", grooveH: "GROOVE", case3: "CASE III" };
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
  if (pass.case === 1) {
    const b = num(P, "break"), d = num(P, "downwind"), n = num(P, "ninety"), [aLo, aHi] = range(P, "abeam"), [fLo, fHi] = range(P, "fortyfive");
    circ.push({ k: "Break", std: `${b} ft · ${en ? "over or past the ship" : "sopra o oltre la nave"}`, v: pat.break !== undefined ? `${pat.break} ft` : undefined, lvl: lvl(pat.break, b - 50, b + 50, 100) });
    circ.push({ k: en ? "Downwind" : "Sottovento", std: `${d} ft · ${en ? "gear and flaps down" : "carrello e flap giù"}`, v: pat.downwind !== undefined ? `${pat.downwind} ft` : undefined, lvl: lvl(pat.downwind, d - 50, d + 50, 100) });
    circ.push({ k: "Abeam", std: `${aLo}–${aHi} nm ${en ? "from the ship" : "dalla nave"}`, v: pat.abeam !== undefined ? `${pat.abeam} nm` : undefined, call: pat.abeam !== undefined && (pat.abeam > aHi || pat.abeam < aLo) ? (pat.abeam > aHi ? "(WIDE)AB" : "(NRW)AB") : undefined, lvl: lvl(pat.abeam, aLo, aHi, 0.25) });
    circ.push({ k: "90°", std: `${n} ft`, v: pat.ninety !== undefined ? `${pat.ninety} ft` : undefined, lvl: lvl(pat.ninety, n - 50, n + 50, 100) });
    circ.push({ k: "45°", std: `${fLo}–${fHi} ft`, v: pat.fortyfive !== undefined ? `${pat.fortyfive} ft` : undefined, lvl: lvl(pat.fortyfive, fLo, fHi, 75) });
  } else {
    const at10 = pass.far?.reduce((a, x) => (Math.abs(x[0] + 10 * NM) < Math.abs(a[0] + 10 * NM) ? x : a), pass.far[0]);
    circ.push({ k: "Platform", std: `${num(P, "platform")} ft · 4.000 ft/min`, lvl: null });
    circ.push({ k: "Dirty-up", std: `10 nm · ${num(P, "dirty")} ft`, v: at10 && Math.abs(at10[0] + 10 * NM) < NM ? `${at10[1]} ft` : undefined, lvl: at10 && Math.abs(at10[0] + 10 * NM) < NM ? lvl(at10[1], num(P, "dirty") - 100, num(P, "dirty") + 100, 200) : null });
    circ.push({ k: en ? "Glideslope intercept" : "Intercetto planata", std: `${num(P, "intercept")} nm`, lvl: null });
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
  const row = (r: Row) => <tr key={r.k}><td><b>{r.k}</b></td><td className="meta">{r.std}</td><td className={r.lvl === 1 ? "ev-warn" : r.lvl === 2 ? "ev-bad" : ""}>{r.v ?? "—"}</td><td>{r.call ?? <span className="meta">—</span>}</td><td>{badge(r.lvl)}</td></tr>;

  // ---- Charts.
  const W = 900;
  const prof = [...(pass.far ?? []).filter((x) => x[0] < (pass.prof[0]?.[0] ?? 0)), ...pass.prof];
  const maxAvail = Math.max(1, ...prof.map(([y]) => -y)) / NM;
  const OPTS = [10, 5, 3, 2, 1].filter((d) => d <= Math.ceil(maxAvail * 1.05) || d === 1);
  const [range0, setRange] = useState<number>(Math.min(1, OPTS[0]));
  const dmax = range0 * NM;
  const shown = prof.filter(([y]) => -y <= dmax);
  const px = (y: number) => 40 + ((dmax + y) / dmax) * (W - 60);   // ramp on the right, as the v3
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
  const entryY = (yf: (v: number) => number, val: (p: [number, number, number]) => number) => { if (!gin) return null; const p = shown.reduce((a, x) => (Math.abs(x[0] + gin) < Math.abs(a[0] + gin) ? x : a), shown[0]); return p ? <g><circle cx={px(-gin)} cy={yf(val(p))} r={5} fill={entryCol} /><text x={px(-gin)} y={yf(val(p)) - 10} fill={entryCol} fontSize="13" textAnchor="middle" fontWeight={600}>{entryLabel}</text></g> : null; };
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
  const far = [...(pass.far ?? []), ...pass.prof];
  const fMax = Math.max(10.5 * NM, ...far.map(([y]) => -y)), fx = (y: number) => 40 + ((fMax + y) / fMax) * (aW - 60);
  const fzMax = Math.max(1500, ...far.map(([, z]) => z)) * 1.1, fy = (z: number) => AH - 30 - (z / fzMax) * (AH - 50);
  const fEntry = pass.gin ? far.reduce((a, x) => (Math.abs(x[0] + pass.gin!) < Math.abs(a[0] + pass.gin!) ? x : a), far[0]) : undefined;
  const stdC3: [number, number][] = [[-fMax, num(P, "dirty")], [-10 * NM, num(P, "dirty")], [-num(P, "intercept") * NM, num(P, "dirty")], [0, 10]];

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
                <rect x={tx(-12)} y={ty(330)} width={Math.max(5, tx(12) - tx(-12))} height={Math.max(12, ty(-20) - ty(330))} fill="#5b6170" transform={`rotate(-9.7 ${tx(0)} ${ty(0)})`} />
                <polyline points={tr.map(([x, y]) => `${tx(x)},${ty(y)}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2.2} />
                {PT.map(([k, n]) => { const i = pass.pidx?.[k]; if (i === undefined || !tr[i]) return null; const [x, y] = tr[i]; return <g key={k}><circle cx={tx(x)} cy={ty(y)} r={4.5} fill={C.line} /><text x={tx(x) + (x < 0 ? -8 : 8)} y={ty(y) + 4} textAnchor={x < 0 ? "end" : "start"} fill="#e8e8e8" fontSize="12">{n}{ptVal(k) ? ` · ${ptVal(k)}` : ""}</text></g>; })}
                <text x={tx(0) + 6} y={ty(0.9 * NM) + 4} fill={C.mute} fontSize="11">↑ {en ? "ship's course" : "rotta della nave"}</text>
              </svg>
              <p className="cap">{L.topD}</p>
            </div>
          ) : (
            <div className="chart"><span className="t">{L.c3.toUpperCase()}</span>
              <svg viewBox={`0 0 ${aW} ${AH}`} width="100%" role="img" aria-label={L.c3}>
                {[2, 5, 10].map((d) => d * NM <= fMax && <g key={d}><line x1={fx(-d * NM)} x2={fx(-d * NM)} y1={14} y2={AH - 26} stroke={C.grid} strokeDasharray="3 4" /><text x={fx(-d * NM) - 10} y={AH - 10} fill={C.mute} fontSize="11">{d} nm</text></g>)}
                <polyline points={stdC3.map(([y, z]) => `${fx(y)},${fy(z)}`).join(" ")} fill="none" stroke={C.std} strokeOpacity={0.35} strokeWidth={12} />
                <polyline points={stdC3.map(([y, z]) => `${fx(y)},${fy(z)}`).join(" ")} fill="none" stroke={C.ok} strokeDasharray="5 5" />
                <polyline points={far.map(([y, z]) => `${fx(y)},${fy(z)}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2} />
                {fEntry && <g><circle cx={fx(fEntry[0])} cy={fy(fEntry[1])} r={5} fill={entryCol} /><text x={fx(fEntry[0]) - 8} y={fy(fEntry[1]) - 10} fill={entryCol} fontSize="12" textAnchor="end" fontWeight={600}>{entryLabel}</text></g>}
                <text x={fx(-10 * NM) + 4} y={fy(num(P, "dirty")) - 8} fill={C.ok} fontSize="11">dirty-up {num(P, "dirty")} ft</text>
                <text x={fx(-num(P, "intercept") * NM) + 4} y={fy(num(P, "dirty")) + 16} fill={C.ok} fontSize="11">{en ? "glideslope" : "planata"} {num(P, "intercept")} nm</text>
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
            <div className="chart"><span className="t">{L.c3top.toUpperCase()}</span>
              <svg viewBox={`0 0 ${aW} ${AH}`} width="100%" role="img" aria-label={L.c3top}>
                <line x1={fx(-fMax)} x2={fx(0)} y1={AH / 2} y2={AH / 2} stroke={C.ok} strokeDasharray="5 5" />
                <polyline points={far.map(([y, , x]) => `${fx(y)},${AH / 2 + (x / Math.max(300, ...far.map((f) => Math.abs(f[2])))) * (AH / 2 - 30)}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2} />
                {[2, 5, 10].map((d) => d * NM <= fMax && <text key={d} x={fx(-d * NM) - 10} y={AH - 10} fill={C.mute} fontSize="11">{d} nm</text>)}
                {fEntry && <g><circle cx={fx(fEntry[0])} cy={AH / 2 + (fEntry[2] / Math.max(300, ...far.map((f) => Math.abs(f[2])))) * (AH / 2 - 30)} r={5} fill={entryCol} /><text x={fx(fEntry[0]) - 8} y={AH / 2 - 12} fill={entryCol} fontSize="12" textAnchor="end" fontWeight={600}>{entryLabel}</text></g>}
              </svg>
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
            {shown.length > 1 ? <polyline points={shown.map((p) => `${px(p[0])},${gy(devFt(p))}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2.2} /> : <text x={W / 2} y={H1 / 2} fill={C.mute} textAnchor="middle">{L.noData}</text>}
            {entryY(gy, devFt)}
            <rect x={px(0)} y={gy(0) - 3} width={14} height={6} fill="#5b6170" />
          </svg>
        </div>
        <div className="chart"><span className="t">{L.lu.toUpperCase()}</span>
          <svg viewBox={`0 0 ${W} ${H1}`} width="100%" role="img" aria-label={L.lu}>
            {marks(H1)}
            <text x={px(-dmax) + 4} y={30} fill={C.mute} fontSize="11">{L.left}</text><text x={px(-dmax) + 4} y={H1 - 26} fill={C.mute} fontSize="11">{L.right}</text>
            <line x1={px(-dmax)} x2={px(0)} y1={ly(0)} y2={ly(0)} stroke={C.ok} strokeDasharray="6 5" />
            {fan((d) => Math.tan((luTol[0] * Math.PI) / 180) * d, ly, C.warn, "4 4", "c")}{fan((d) => Math.tan((luTol[1] * Math.PI) / 180) * d, ly, C.bad, "4 4", "d")}
            {shown.length > 1 && <polyline points={shown.map(([y, , x]) => `${px(y)},${ly(x)}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2.2} />}
            {entryY(ly, (p) => p[2])}
            <rect x={px(0)} y={ly(0) - 8} width={20} height={16} fill="#5b6170" />
          </svg>
        </div>
        <div className="chart"><span className="t">{L.aoaT.toUpperCase()}</span>
          {SECS.some((k) => pass.pts[k]?.aoa !== undefined) ? (
            <svg viewBox={`0 0 ${W} 170`} width="100%" role="img" aria-label={L.aoaT}>
              {(() => { const ay2 = (v: number) => 150 - ((v - 5.5) / 5) * 130; const xs = (k: Sec) => px(-Math.min(SEC_D[k], dmax)); return <>
                <rect x={px(-dmax)} y={ay2(aoa + 0.7)} width={px(0) - px(-dmax)} height={ay2(aoa - 0.7) - ay2(aoa + 0.7)} fill={C.std} fillOpacity={0.22} />
                {[aoa - 1.4, aoa + 1].map((v) => <g key={v}><line x1={px(-dmax)} x2={px(0)} y1={ay2(v)} y2={ay2(v)} stroke={C.bad} strokeOpacity={0.7} /><text x={6} y={ay2(v) + 4} fill={C.mute} fontSize="11">{v.toFixed(1)}°</text></g>)}
                <line x1={px(-dmax)} x2={px(0)} y1={ay2(aoa)} y2={ay2(aoa)} stroke={C.ok} strokeDasharray="6 5" /><text x={6} y={ay2(aoa) + 4} fill={C.ok} fontSize="11">{aoa}°</text>
                <polyline points={SECS.filter((k) => pass.pts[k]?.aoa !== undefined).map((k) => `${xs(k)},${ay2(pass.pts[k]!.aoa!)}`).join(" ")} fill="none" stroke={C.line} strokeWidth={2} />
                {SECS.map((k) => pass.pts[k]?.aoa !== undefined && <g key={k}><circle cx={xs(k)} cy={ay2(pass.pts[k]!.aoa!)} r={4} fill={Math.abs(pass.pts[k]!.aoa! - aoa) < 0.7 ? C.ok : C.warn} /><text x={xs(k)} y={166} fill={C.mute} fontSize="12" textAnchor="middle">{k} · {pass.pts[k]!.aoa}°</text></g>)}
              </>; })()}
            </svg>
          ) : <p className="meta" style={{ padding: "26px 12px 12px", margin: 0 }}>{L.noAoa}</p>}
        </div>
        <div className="chart"><span className="t">{L.ramp.toUpperCase()}</span>
          <svg viewBox={`0 0 ${RW} ${RH}`} width="100%" role="img" aria-label={L.ramp}>
            {[0, 20, 40, 60].map((z) => <text key={z} x={6} y={ry(z) + 4} fill={C.mute} fontSize="11">{z} ft</text>)}
            <rect x={rx(0)} y={ry(0)} width={rx(120) - rx(0)} height={10} fill="#4a4c53" />
            {wires.map((w, i) => <g key={i}><line x1={rx(w)} x2={rx(w)} y1={ry(0) - 7} y2={ry(0) + 3} stroke={pass.wire === i + 1 ? C.ok : "#cacaca"} strokeWidth={pass.wire === i + 1 ? 3 : 1.5} /><text x={rx(w)} y={ry(0) - 11} fill={pass.wire === i + 1 ? C.ok : C.mute} fontSize="11" textAnchor="middle">{i + 1}</text></g>)}
            <line x1={rx(-160)} y1={ry(Math.tan((glide * Math.PI) / 180) * (touch + 160) * FT)} x2={rx(touch)} y2={ry(0)} stroke={C.ok} strokeDasharray="6 5" />
            {near.length > 1 && <polyline points={[...near.map(([y, z]) => `${rx(y)},${ry(Math.max(0, z))}`), ...(pass.wire ? [`${rx(wires[pass.wire - 1])},${ry(0)}`] : [])].join(" ")} fill="none" stroke={C.line} strokeWidth={2.2} />}
            <line x1={rx(0)} x2={rx(0)} y1={ry(0)} y2={ry(60)} stroke={C.grid} strokeDasharray="3 3" />
            {pass.ramp !== undefined && <><circle cx={rx(0)} cy={ry(pass.ramp)} r={4.5} fill={pass.ramp >= 10 && pass.ramp <= 20 ? C.ok : C.warn} /><text x={rx(0) + 8} y={24} fill={pass.ramp >= 10 && pass.ramp <= 20 ? C.ok : C.warn} fontSize="13" fontWeight={600}>{pass.ramp} ft {L.hook} ({L.rampIdeal} ≈ 14 ft)</text></>}
            <text x={rx(0) - 4} y={RH - 6} fill={C.mute} fontSize="11" textAnchor="end">AR</text>
          </svg>
        </div>
        <div style={{ display: "flex", marginTop: 12 }}><button type="button" className="btn s o" onClick={onClose}>{L.close}</button></div>
      </div>
    </div>
  );
}
