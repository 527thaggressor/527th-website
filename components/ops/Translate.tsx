"use client";
// "Translate" for English readers (Tommy 8/12/2026): the texts the organiser wrote
// (title, intro, last update) are translated in the page by the browser's own translator
// (Chrome/Edge Translator API, on the device: free, no keys, nothing sent to us).
// Without one, the button opens Google Translate with the text in a new tab.
// <TranslateScope> wraps the event, <TranslateBar> is the button, <Tr k="…"> each text.
import { createContext, useContext, useState, type ReactNode } from "react";
import { googleTranslateUrl } from "@/lib/translate";

type BrowserTranslator = { translate(text: string): Promise<string> };
type TranslatorApi = {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(o: { sourceLanguage: string; targetLanguage: string }): Promise<BrowserTranslator>;
};
const api = (): TranslatorApi | null => (typeof self !== "undefined" && "Translator" in self ? (self as unknown as { Translator: TranslatorApi }).Translator : null);

type S = { on: boolean; texts: Record<string, string> | null; state: "" | "busy" | "err"; go: () => void; off: () => void };
const Ctx = createContext<S | null>(null);

export function TranslateScope({ src, children }: { src: Record<string, string>; children: ReactNode }) {
  const [texts, setTexts] = useState<Record<string, string> | null>(null);
  const [on, setOn] = useState(false);
  const [state, setState] = useState<S["state"]>("");
  const go = async () => {
    if (texts) { setOn(true); return; }
    const T = api();
    const pair = { sourceLanguage: "it", targetLanguage: "en" };
    if (!T || (await T.availability(pair).catch(() => "unavailable")) === "unavailable") {
      window.open(googleTranslateUrl(src), "_blank", "noopener");
      return;
    }
    setState("busy");
    try {
      const tr = await T.create(pair);   // the first time Chrome downloads the Italian model
      const out = Object.fromEntries(await Promise.all(Object.entries(src).map(async ([k, v]) => [k, await tr.translate(v)] as const)));
      setTexts(out); setOn(true); setState("");
    } catch {
      setState("err");
      window.open(googleTranslateUrl(src), "_blank", "noopener");
    }
  };
  return <Ctx.Provider value={{ on, texts, state, go: () => { void go(); }, off: () => setOn(false) }}>{children}</Ctx.Provider>;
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
        <span className="trtag">IT</span><span>{s.state === "err" ? "Your browser couldn't translate it here: Google Translate opened in a new tab." : "The organiser wrote this event in Italian."}</span>
        <button type="button" className="btn s trbtn" onClick={s.go} disabled={s.state === "busy"}>{s.state === "busy" ? "…" : "文A Translate"}</button>
      </>}
    </p>
  );
}
