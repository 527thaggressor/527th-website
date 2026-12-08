"use client";
// After Salva / Pubblica / Conferma modifica the wizard opens the event page with
// ?saved=…: a green (or yellow, scheduled) box on top says it went through, then
// goes away by itself (Tommy 8/12/2026: before, only a small line under the buttons).
import { useEffect, useState } from "react";

const L = {
  it: { edit: "Modifiche salvate", editD: "chi è iscritto vede la versione nuova", pub: "Evento pubblicato", pubD: "l'annuncio parte su Discord nei canali scelti", later: "Programmato", laterD: "si pubblica da solo", draft: "Bozza salvata", draftD: "la trovi nel riquadro giallo delle bozze in Operazioni", close: "Chiudi" },
  en: { edit: "Changes saved", editD: "signed-up pilots see the new version", pub: "Event published", pubD: "the announcement goes out on Discord in the chosen channels", later: "Scheduled", laterD: "it publishes itself", draft: "Draft saved", draftD: "you'll find it in the yellow drafts box in Operations", close: "Close" },
};
export type SavedKind = "edit" | "pub" | "later" | "draft";

export function SavedBox({ kind, at, lang, onClose }: { kind: SavedKind; at?: string | null; lang: "it" | "en"; onClose?: () => void }) {
  const t = L[lang];
  const when = kind === "later" && at && !Number.isNaN(Date.parse(at)) ? ` ${new Date(at).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "";
  return (
    <div className={`savban ${kind === "later" ? "y" : "g"}`} role="status">
      <b>{kind === "later" ? "🕒" : "✓"} {t[kind]}</b><span>· {t[`${kind}D`]}{when}</span>
      {onClose && <button type="button" aria-label={t.close} onClick={onClose}>×</button>}
    </div>
  );
}

export function SavedBanner({ lang }: { lang: "it" | "en" }) {
  const [s, setS] = useState<{ kind: SavedKind; at: string | null } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const kind = q.get("saved") as SavedKind | null;
    if (!kind || !["edit", "pub", "later"].includes(kind)) return;
    setS({ kind, at: q.get("at") });
    q.delete("saved"); q.delete("at");
    history.replaceState(null, "", `${location.pathname}${q.size ? `?${q}` : ""}${location.hash}`);
    const id = setTimeout(() => setS(null), 8000);
    return () => clearTimeout(id);
  }, []);
  return s ? <SavedBox kind={s.kind} at={s.at} lang={lang} onClose={() => setS(null)} /> : null;
}
