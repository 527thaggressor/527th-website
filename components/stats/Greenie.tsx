"use client";
// Greenie squares, legend and the landing debrief (Tommy 8/12/2026, previews
// greenie-board v3–v4): the whole pattern Case I / Case III with each LSO section
// against its standard, glideslope and lineup charts, the LSO comment translated,
// the grade correctable by the editor and the admins.
import type { Grade } from "@/lib/tacstats";
import { GRADE_STYLE, GRADES, gradeLabel } from "@/lib/greenie";

type Sq = { grade: Grade; wire?: number; night?: boolean; shitHot?: boolean; auto?: boolean };
export function GSquare({ p, onClick, sel, title, big }: { p: Sq | null; onClick?: () => void; sel?: boolean; title?: string; big?: boolean }) {
  if (!p) return <span className="gsq e" aria-hidden />;
  const st = GRADE_STYLE[p.grade];
  const lab = p.grade === "_OK_" ? <u>OK</u> : gradeLabel(p.grade);
  return (
    <button type="button" className={`gsq${big ? " big" : ""}${p.night ? " n" : ""}${p.shitHot ? " gsh" : ""}`} style={{ background: st.bg, color: st.fg, outline: sel ? "2px solid #fff" : undefined }} onClick={onClick} title={title} disabled={!onClick}>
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

export { PassDebrief } from "./PassDebrief";
