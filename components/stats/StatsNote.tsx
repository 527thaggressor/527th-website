// Where flight statistics are shown (Tommy 11/12/2026): they start in December 2026. Not on medals.
export function StatsNote({ lang }: { lang: string }) {
  return <p className="snote">ⓘ {lang === "en" ? "Statistics recorded since December 2026" : "Statistiche registrate da dicembre 2026"}</p>;
}
