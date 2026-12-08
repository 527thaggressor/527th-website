"use client";
// LSO shorthand made readable (Tommy 8/12/2026): every call in the NATOPS sheet and in the debrief
// shows its meaning on hover or tap, and the legend lists them all.

type T = { it: string; en: string };
/** Deviations and other calls (NATOPS LSO, the ones used in our grading and the common ones). */
export const LSO_CODES: Record<string, T> = {
  HI: { it: "alto", en: "high" }, LO: { it: "basso", en: "low" },
  LUL: { it: "allineato a sinistra", en: "lined up left" }, LUR: { it: "allineato a destra", en: "lined up right" },
  F: { it: "veloce (AoA basso)", en: "fast (low AoA)" }, SLO: { it: "lento (AoA alto)", en: "slow (high AoA)" },
  DL: { it: "deriva a sinistra", en: "drifting left" }, DR: { it: "deriva a destra", en: "drifting right" },
  OC: { it: "sovracorrezione", en: "overcorrection" }, CD: { it: "scende (come down)", en: "coming down" },
  TMRD: { it: "troppo rateo di discesa", en: "too much rate of descent" }, NERD: { it: "rateo di discesa insufficiente", en: "not enough rate of descent" },
  NEP: { it: "potenza insufficiente", en: "not enough power" }, TMP: { it: "troppa potenza", en: "too much power" },
  EG: { it: "potenza tolta di colpo (eased gun)", en: "eased gun" }, PNU: { it: "muso tirato su", en: "pulled nose up" },
  NESA: { it: "poco rettilineo in finale (groove corto)", en: "not enough straight away (short groove)" },
  LIG: { it: "troppo lungo nel groove", en: "long in the groove" },
  WIDE: { it: "largo", en: "wide" }, NRW: { it: "stretto", en: "narrow" },
  B: { it: "bolter", en: "bolter" }, BOLTER: { it: "bolter: toccato senza agganciare", en: "bolter: touched down without catching a wire" },
  WO: { it: "riattaccata ordinata dall'LSO (wave-off)", en: "wave-off by the LSO" }, OWO: { it: "riattaccata decisa dal pilota", en: "own wave-off" },
  FD: { it: "ponte non libero (foul deck)", en: "foul deck" }, NH: { it: "gancio non abbassato (no hook)", en: "no hook" },
};
/** Where in the approach. */
export const LSO_POS: Record<string, T> = {
  AB: { it: "all'abeam", en: "at the abeam" }, BC: { it: "alla chiamata della palla", en: "at the ball call" },
  X: { it: "all'inizio (X, ~¾ nm)", en: "at the start (X, ~¾ nm)" }, IM: { it: "a metà (IM, ~½ nm)", en: "in the middle (IM, ~½ nm)" },
  IC: { it: "vicino (IC, ~¼ nm)", en: "in close (IC, ~¼ nm)" }, AR: { it: "alla rampa (AR)", en: "at the ramp (AR)" },
  IW: { it: "nei cavi (IW)", en: "in the wires (IW)" },
};
export const LSO_LVL: T[] = [
  { it: "(…) tra parentesi = un po'", en: "(…) in brackets = a little" },
  { it: "senza segni = molto", en: "no marks = a lot" },
  { it: "_…_ sottolineato = moltissimo", en: "_…_ underlined = very much" },
];

/** The meaning of one call, e.g. "(HI)X" → "un po' alto · all'inizio (X, ~¾ nm)". */
export function lsoMeaning(tok: string, lang: string, sec?: string): string | null {
  const en = lang === "en";
  const m = /^([(_]?)([A-Z]+?)[)_]?(AB|BC|X|IM|IC|AR|IW)?$/.exec(tok);
  if (!m || !LSO_CODES[m[2]]) return null;
  const lvl = m[1] === "(" ? (en ? "a little " : "un po' ") : m[1] === "_" ? (en ? "very much " : "moltissimo ") : ["B", "BOLTER", "WO", "OWO", "FD", "NH", "NESA", "LIG", "WIDE", "NRW"].includes(m[2]) ? "" : (en ? "a lot " : "molto ");
  const pos = m[3] ?? sec;
  const w = LSO_CODES[m[2]][en ? "en" : "it"];
  return `${tok} = ${lvl}${w}${pos && LSO_POS[pos] ? ` · ${LSO_POS[pos][en ? "en" : "it"]}` : ""}`;
}

/** A string of calls, each one with its meaning on hover or tap. */
export function LsoCalls({ text, lang, sec }: { text: string; lang: string; sec?: string }) {
  const toks = text.split(" ").filter(Boolean);
  return (
    <>
      {toks.map((t, i) => {
        const tip = lsoMeaning(t, lang, sec);
        return (
          <span key={i}>
            {i > 0 && " "}
            {tip ? <span className="lsotip" tabIndex={0} data-tip={tip} onClick={(e) => { e.stopPropagation(); (e.currentTarget as HTMLElement).focus(); }}>{t}</span> : t}
          </span>
        );
      })}
    </>
  );
}

/** The legend of every call. */
export function LsoLegend({ lang }: { lang: string }) {
  const en = lang === "en", k = en ? "en" : "it";
  return (
    <div className="swrap pad lsoleg">
      <h3>{en ? "LSO calls: what they mean" : "Chiamate LSO: cosa significano"}</h3>
      <p className="cap" style={{ marginTop: 0 }}>{en ? "A call is what + where, e.g. (HI)X = a little high at the start. Hover or tap a call in the sheet below to read it." : "Una chiamata è cosa + dove, es. (HI)X = un po' alto all'inizio. Passa sopra o tocca una chiamata nella scheda qui sotto per leggerla."}</p>
      <div className="lsoleg-g">
        <div><h4>{en ? "How much" : "Quanto"}</h4>{LSO_LVL.map((x) => <p key={x.it}>{x[k]}</p>)}</div>
        <div><h4>{en ? "Where" : "Dove"}</h4>{Object.entries(LSO_POS).map(([c, x]) => <p key={c}><b>{c}</b> {x[k]}</p>)}</div>
        <div className="wide"><h4>{en ? "What" : "Cosa"}</h4><div className="lsocols">{Object.entries(LSO_CODES).filter(([c]) => c !== "B").map(([c, x]) => <p key={c}><b>{c}</b> {x[k]}</p>)}</div></div>
      </div>
    </div>
  );
}
