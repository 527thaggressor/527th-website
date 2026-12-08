"use client";
// Greenie squares, legend and the landing debrief (Tommy 8/12/2026, previews
// greenie-board v3–v4): the whole pattern Case I / Case III with each LSO section
// against its standard, glideslope and lineup charts, the LSO comment translated,
// the grade correctable by the editor and the admins.
import { useState } from "react";
import { acName } from "@/lib/flight-log";
import type { Grade, Pass } from "@/lib/tacstats";
import { lsoTranslate } from "@/lib/tacstats";
import { GRADE_STYLE, GRADES, gradeLabel } from "@/lib/greenie";
import { withDefaults, range, num, type Params } from "@/lib/stats-params";

type Sq = { grade: Grade; wire?: number; night?: boolean; shitHot?: boolean; auto?: boolean };
export function GSquare({ p, onClick, sel, title }: { p: Sq | null; onClick?: () => void; sel?: boolean; title?: string }) {
  if (!p) return <span className="gsq e" aria-hidden />;
  const st = GRADE_STYLE[p.grade];
  const lab = p.grade === "_OK_" ? <u>OK</u> : gradeLabel(p.grade);
  return (
    <button type="button" className={`gsq${p.night ? " n" : ""}${p.shitHot ? " sh" : ""}`} style={{ background: st.bg, color: st.fg, outline: sel ? "2px solid #fff" : undefined }} onClick={onClick} title={title} disabled={!onClick}>
      {lab}{p.wire ? <span className="w">{p.wire}</span> : null}
    </button>
  );
}

export function GLegend({ lang }: { lang: string }) {
  const en = lang === "en";
  return (
    <>
      <div className="gleg">
        {GRADES.map((g) => <span key={g}><GSquare p={{ grade: g }} />{GRADE_STYLE[g][en ? "en" : "it"]}<i>{GRADE_STYLE[g].pts === "–" ? (en ? "doesn't count" : "non conta") : `${GRADE_STYLE[g].pts} pt`}</i></span>)}
      </div>
      <div className="gleg" style={{ marginTop: 10, borderTop: "1px solid var(--line)", paddingTop: 10 }}>
        <span><GSquare p={{ grade: "OK", wire: 3 }} />{en ? "small number = wire caught" : "numero piccolo = cavo preso"}</span>
        <span><GSquare p={{ grade: "OK", wire: 3, night: true }} />{en ? "black corner = night / Case III" : "angolino nero = notte / Case III"}</span>
        <span><GSquare p={{ grade: "OK", wire: 3, shitHot: true }} />{en ? "gold border = shit hot break (+1, max OK)" : "bordo dorato = shit hot break (+1, max OK)"}</span>
      </div>
    </>
  );
}

const ft = (m: number) => Math.round(m);
const cls = (v: number | undefined, lo: number, hi: number) => (v === undefined ? "" : v >= lo && v <= hi ? "ev-ok" : Math.abs(v - (lo + hi) / 2) <= (hi - lo) / 2 + (hi - lo + 50) / 2 ? "ev-warn" : "ev-bad");

/** The landing debrief: opened from a square of the board or from the mission's passes. */
export function PassDebrief({ pass, params, lang, canEdit, onClose, onSave }: { pass: Pass; params?: Params; lang: string; canEdit?: boolean; onClose: () => void; onSave?: (u: Partial<Pass>) => Promise<void> }) {
  const en = lang === "en";
  const P = withDefaults(params);
  const [edit, setEdit] = useState<Partial<Pass> | null>(null);
  const [busy, setBusy] = useState(false);
  const st = GRADE_STYLE[pass.grade];
  const gsTol = range(P, "gsTol"), luTol = range(P, "luTol");
  const L = en
    ? { title: "Landing debrief", trap: "Trap", bolter: "Bolter", wo: "Wave-off", wire: "wire", case: "Case", night: "night", day: "day", groove: "Groove", sec: "Section", std: "Standard", you: "You", pattern: "Pattern", gs: "Glideslope", lu: "Lineup", aoa: "AoA", map: "Pattern around the ship", prof: "Glideslope (side view)", auto: "Automatic grade from the trajectory: the LSO can correct it.", autoT: "Automatic", lsoT: "Confirmed by the LSO", by: "Grade by", grade: "Grade", edit: "Correct the grade", save: "Save", cancel: "Cancel", comment: "LSO comment", shitHot: "Shit hot break", close: "Close" }
    : { title: "Debrief dell'appontaggio", trap: "Appontato", bolter: "Bolter", wo: "Wave-off", wire: "cavo", case: "Case", night: "notte", day: "giorno", groove: "Groove", sec: "Sezione", std: "Standard", you: "Tu", pattern: "Circuito", gs: "Planata", lu: "Allineamento", aoa: "AoA", map: "Circuito attorno alla nave", prof: "Planata (vista di lato)", auto: "Voto automatico dalla traiettoria: l'LSO può correggerlo.", autoT: "Automatico", lsoT: "Confermato dall'LSO", by: "Voto di", grade: "Voto", edit: "Correggi il voto", save: "Salva", cancel: "Annulla", comment: "Commento LSO", shitHot: "Shit hot break", close: "Chiudi" };
  const rows: { k: string; std: string; v?: string; c: string }[] = [];
  const pat = pass.pattern;
  const r = (id: string) => range(P, id);
  if (pass.case === 1) {
    rows.push({ k: "Break", std: `${num(P, "break")} ft`, v: pat.break !== undefined ? `${ft(pat.break)} ft` : undefined, c: cls(pat.break, num(P, "break") - 50, num(P, "break") + 50) });
    rows.push({ k: en ? "Downwind" : "Sottovento", std: `${num(P, "downwind")} ft`, v: pat.downwind !== undefined ? `${ft(pat.downwind)} ft` : undefined, c: cls(pat.downwind, num(P, "downwind") - 50, num(P, "downwind") + 50) });
    rows.push({ k: "Abeam", std: `${r("abeam")[0]}–${r("abeam")[1]} nm`, v: pat.abeam !== undefined ? `${pat.abeam} nm` : undefined, c: cls(pat.abeam, ...r("abeam")) });
    rows.push({ k: en ? "The 90" : "Al 90°", std: `${num(P, "ninety")} ft`, v: pat.ninety !== undefined ? `${ft(pat.ninety)} ft` : undefined, c: cls(pat.ninety, num(P, "ninety") - 50, num(P, "ninety") + 50) });
    rows.push({ k: en ? "The 45" : "Al 45°", std: `${r("fortyfive")[0]}–${r("fortyfive")[1]} ft`, v: pat.fortyfive !== undefined ? `${ft(pat.fortyfive)} ft` : undefined, c: cls(pat.fortyfive, ...r("fortyfive")) });
  } else {
    rows.push({ k: "Platform", std: `${num(P, "platform")} ft`, c: "" });
    rows.push({ k: "Dirty-up", std: `10 nm · ${num(P, "dirty")} ft`, c: "" });
    rows.push({ k: en ? "Glideslope intercept" : "Intercetto planata", std: `${num(P, "intercept")} nm`, c: "" });
  }
  rows.push({ k: L.groove, std: `${r("groove")[0]}–${r("groove")[1]} s`, v: pass.groove !== undefined ? `${pass.groove} s` : undefined, c: cls(pass.groove, ...r("groove")) });
  const dev = (v: number, [lo, hi]: [number, number]) => (Math.abs(v) < lo ? "ev-ok" : Math.abs(v) < hi ? "ev-warn" : "ev-bad");
  const seg = (k: "X" | "IM" | "IC" | "AR", name: string) => {
    const x = pass.pts[k];
    return (
      <tr key={k}><td>{name}</td>
        <td className={x ? dev(x.gs, gsTol) : ""}>{x ? `${x.gs > 0 ? "+" : ""}${x.gs.toFixed(2)}°` : "—"}</td>
        <td className={x ? dev(x.lu, luTol) : ""}>{x ? `${x.lu > 0 ? "+" : ""}${x.lu.toFixed(2)}°` : "—"}</td>
        <td className={x?.aoa !== undefined ? (Math.abs(x.aoa - num(P, "aoa")) < 1 ? "ev-ok" : "ev-warn") : ""}>{x?.aoa !== undefined ? `${x.aoa}°` : "—"}</td></tr>
    );
  };
  // Charts.
  const W = 440, H = 220;
  const tr = pass.track;
  const ext = Math.max(800, ...tr.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y)))) * 1.1;
  const sx = (x: number) => W / 2 + (x / ext) * (W / 2), sy = (y: number) => H / 2 - (y / ext) * (H / 2) * (W / H) * 0.5;
  const prof = pass.prof;
  const maxD = Math.max(400, ...prof.map(([y]) => -y));
  const px = (y: number) => 30 + ((maxD + y) / maxD) * (W - 40);
  const pz = (z: number) => H - 20 - (z / Math.max(450, ...prof.map(([, z2]) => z2))) * (H - 40);
  const glide = num(P, "glide");
  const ideal = (y: number) => Math.tan((glide * Math.PI) / 180) * (-y + (range(P, "wires")[0] + range(P, "wires")[1]) / 2) * 3.28084 + 10;
  return (
    <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="opmodal-box wide pdeb">
        <div className="phead">
          <GSquare p={pass} />
          <div>
            <h3>{L.title} · {pass.pilot}<span className={`gsrc${pass.auto ? "" : " lso"}`}>{pass.auto ? L.autoT : L.lsoT}</span></h3>
            <div className="meta">{acName(pass.ac)} · {pass.ship} · {L.case} {pass.case === 1 ? "I" : "III"} · {pass.night ? L.night : L.day} · {pass.result === "trap" ? L.trap : pass.result === "bolter" ? L.bolter : L.wo}{pass.wire ? ` · ${L.wire} ${pass.wire}` : ""}</div>
          </div>
        </div>
        <div>
          <span className="lso">{pass.comment || (pass.grade === "OK" || pass.grade === "_OK_" ? "OK" : "—")}</span>
          {pass.comment && <div className="meta">{lsoTranslate(pass.comment, en ? "en" : "it")}</div>}
          <p className="meta" style={{ margin: "6px 0 0" }}>{pass.auto ? L.auto : `${L.by} ${pass.by ?? "LSO"}`}</p>
        </div>
        <div className="charts">
          <div className="chart"><span className="t">{L.map}</span>
            <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={L.map}>
              <line x1={sx(0)} y1={sy(-2000)} x2={sx(0)} y2={sy(400)} stroke="#4a4c53" strokeDasharray="4 4" />
              <rect x={sx(-15)} y={sy(260)} width={Math.max(4, sx(15) - sx(-15))} height={Math.max(8, sy(-40) - sy(260))} fill="#5b6170" />
              <polyline points={tr.map(([x, y]) => `${sx(x)},${sy(y)}`).join(" ")} fill="none" stroke="#ec1b30" strokeWidth="2" />
            </svg>
          </div>
          <div className="chart"><span className="t">{L.prof}</span>
            <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={L.prof}>
              {prof.length > 1 && <polyline points={prof.map(([y]) => `${px(y)},${pz(ideal(y))}`).join(" ")} fill="none" stroke="#6fd897" strokeDasharray="5 4" />}
              {prof.length > 1 && <polyline points={prof.map(([y]) => `${px(y)},${pz(ideal(y) * 1.18)}`).join(" ")} fill="none" stroke="#c99a1c" strokeDasharray="2 4" />}
              {prof.length > 1 && <polyline points={prof.map(([y]) => `${px(y)},${pz(ideal(y) * 0.82)}`).join(" ")} fill="none" stroke="#c99a1c" strokeDasharray="2 4" />}
              <polyline points={prof.map(([y, z]) => `${px(y)},${pz(z)}`).join(" ")} fill="none" stroke="#ec1b30" strokeWidth="2" />
              {(["X", "IM", "IC", "AR"] as const).map((k, i) => { const d = [0.75, 0.5, 0.25, 0.03][i] * 1852; return d <= maxD ? <g key={k}><line x1={px(-d)} x2={px(-d)} y1={20} y2={H - 20} stroke="#3a3c42" /><text x={px(-d) + 3} y={H - 6} fill="#9a9ea6" fontSize="11">{k}</text></g> : null; })}
            </svg>
          </div>
        </div>
        <table className="stbl">
          <thead><tr><th>{L.sec}</th><th>{L.gs}</th><th>{L.lu}</th><th>{L.aoa} ({num(P, "aoa")}°)</th></tr></thead>
          <tbody>{seg("X", "X · start")}{seg("IM", "IM · middle")}{seg("IC", "IC · in close")}{seg("AR", "AR · ramp")}</tbody>
        </table>
        <table className="stbl">
          <thead><tr><th>{L.pattern} · {L.case} {pass.case === 1 ? "I" : "III"}</th><th>{L.std}</th><th>{L.you}</th></tr></thead>
          <tbody>{rows.map((x) => <tr key={x.k}><td>{x.k}</td><td className="meta">{x.std}</td><td className={x.c}>{x.v ?? "—"}</td></tr>)}</tbody>
        </table>
        {canEdit && onSave && (edit ? (
          <div className="sform">
            <label>{L.grade}<select value={edit.grade} onChange={(e) => setEdit({ ...edit, grade: e.target.value as Grade })}>{GRADES.map((g) => <option key={g} value={g}>{gradeLabel(g)} · {GRADE_STYLE[g][en ? "en" : "it"]}</option>)}</select></label>
            <label>{L.wire}<select value={edit.wire ?? ""} onChange={(e) => setEdit({ ...edit, wire: e.target.value ? Number(e.target.value) : undefined })}><option value="">—</option>{[1, 2, 3, 4].map((w) => <option key={w}>{w}</option>)}</select></label>
            <label>{L.case}<select value={edit.case} onChange={(e) => setEdit({ ...edit, case: Number(e.target.value) as 1 | 3 })}><option value={1}>Case I</option><option value={3}>Case III</option></select></label>
            <label>{L.night}<select value={edit.night ? "1" : ""} onChange={(e) => setEdit({ ...edit, night: !!e.target.value })}><option value="">{L.day}</option><option value="1">{L.night}</option></select></label>
            <label>{L.shitHot}<select value={edit.shitHot ? "1" : ""} onChange={(e) => setEdit({ ...edit, shitHot: !!e.target.value })}><option value="">—</option><option value="1">✓</option></select></label>
            <label style={{ gridColumn: "1/-1" }}>{L.comment}<input value={edit.comment ?? ""} onChange={(e) => setEdit({ ...edit, comment: e.target.value })} /></label>
            <div className="wrow" style={{ gridColumn: "1/-1", display: "flex", gap: 8 }}>
              <button type="button" className="btn s" disabled={busy} onClick={async () => { setBusy(true); await onSave(edit); setBusy(false); setEdit(null); }}>{L.save}</button>
              <button type="button" className="btn s o" onClick={() => setEdit(null)}>{L.cancel}</button>
            </div>
          </div>
        ) : <button type="button" className="btn s o" onClick={() => setEdit({ grade: pass.grade, wire: pass.wire, case: pass.case, night: pass.night, shitHot: pass.shitHot, comment: pass.comment })}>{L.edit}</button>)}
        <div className="wrow" style={{ display: "flex" }}><button type="button" className="btn s o" onClick={onClose}>{L.close}</button></div>
        <span hidden>{st.bg}</span>
      </div>
    </div>
  );
}
