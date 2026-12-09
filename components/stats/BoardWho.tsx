// Pilot cell of the Greenie Board and the Landing Board (Tommy 8/12/2026): Discord
// profile picture before the name, and the cadets in a section of their own under the
// aggressors.
import type { LogPilot } from "@/lib/flight-log";

export function Who({ p, lang, children }: { p?: LogPilot; lang: string; children?: React.ReactNode }) {
  const name = p?.name ?? "?";
  return (
    <td className="who">
      <span className="bwho">
        {p?.avatar ? <img className="bav" src={p.avatar} alt="" width={32} height={32} loading="lazy" /> : <span className="bav" aria-hidden>{name.charAt(0).toUpperCase()}</span>}
        <span className="bnm">{p?.slug ? <a href={`/${lang}/roster/${p.slug}`}>{name}</a> : name}{children}</span>
      </span>
    </td>
  );
}

/** Aggressors first, then a "Cadetti" section row (each group keeps its order). */
export function withCadets<R>(rows: R[], isCadet: (r: R) => boolean, lang: string, cols: number, row: (r: R) => React.ReactNode) {
  const ag = rows.filter((r) => !isCadet(r)), ca = rows.filter(isCadet);
  return [
    ...ag.map(row),
    ...(ca.length ? [<tr key="cadets-h" className="bsec"><td className="who">{lang === "en" ? "Cadets" : "Cadetti"}</td><td className="num" />{cols > 2 && <td colSpan={cols - 2} />}</tr>, ...ca.map(row)] : []),
  ];
}
