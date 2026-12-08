"use client";
// "Translate" for English readers (Tommy 8/12/2026): the texts the organiser wrote
// (title, intro, last update) are machine-translated in the page on request.
// <TranslateScope> wraps the event, <TranslateBar> is the button, <Tr k="…"> each text.
import { createContext, useContext, useState, type ReactNode } from "react";

type S = { on: boolean; texts: Record<string, string> | null; state: "" | "busy" | "err" | "same"; go: () => void; off: () => void };
const Ctx = createContext<S | null>(null);

export function TranslateScope({ id, children }: { id: string; children: ReactNode }) {
  const [texts, setTexts] = useState<Record<string, string> | null>(null);
  const [on, setOn] = useState(false);
  const [state, setState] = useState<S["state"]>("");
  const go = () => {
    if (texts) { setOn(true); return; }
    setState("busy");
    fetch(`/api/events/${encodeURIComponent(id)}/translate`, { method: "POST" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j: { texts: Record<string, string>; from: string }) => {
        if (j.from === "en" || !Object.keys(j.texts).length) { setState("same"); return; }
        setTexts(j.texts); setOn(true); setState("");
      })
      .catch(() => setState("err"));
  };
  return <Ctx.Provider value={{ on, texts, state, go, off: () => setOn(false) }}>{children}</Ctx.Provider>;
}

/** One text of the event: the translation when it's on, else the original. */
export function Tr({ k, children }: { k: string; children: ReactNode }) {
  const s = useContext(Ctx);
  const t = s?.on ? s.texts?.[k] : undefined;
  return <>{t ?? children}</>;
}

export function TranslateBar() {
  const s = useContext(Ctx);
  if (!s) return null;
  return (
    <p className="trbar">
      {s.on ? <>
        <span className="trtag">EN</span><span>Machine translation from Italian.</span>
        <button type="button" className="btn s o" onClick={s.off}>Show original</button>
      </> : <>
        <span className="trtag">IT</span><span>{s.state === "same" ? "This event is already in English." : s.state === "err" ? "Translation isn't available right now: try again later." : "The organiser wrote this event in Italian."}</span>
        {s.state !== "same" && <button type="button" className="btn s trbtn" onClick={s.go} disabled={s.state === "busy"}>{s.state === "busy" ? "…" : "文A Translate"}</button>}
      </>}
    </p>
  );
}
