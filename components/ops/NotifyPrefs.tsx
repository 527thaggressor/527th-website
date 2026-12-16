"use client";
import { useEffect, useState } from "react";
import type { Prefs } from "@/lib/db/items";

const TX = {
  it: { lang: "Lingua dei messaggi", t: "Notifiche Discord", d: "Messaggi privati del bot del 527th. Spegni quelli che non vuoi.", seat: "Posto da scegliere: promemoria ogni 24 ore se hai confermato la presenza ma non hai ancora un posto", remind3h: "Promemoria 3 ore prima degli eventi a cui hai detto «Ci sono»", remind: "Promemoria 15 minuti prima degli eventi a cui hai detto «Ci sono»", confirm: "Iscrizione confermata: riepilogo del posto preso, con la stringa ATO", freed: "Si è liberato un posto su cui sei in riserva", updated: "Un evento a cui sei iscritto è stato aggiornato (con il motivo)", cancelled: "Un evento a cui sei iscritto è stato cancellato", debrief: "Debrief del tuo volo ancora da completare", feedback: "Voti e commenti alle missioni che hai creato", medalTag: "Tag nel canale delle medaglie quando ricevi una medaglia (l'annuncio esce comunque)", off: "Le impostazioni si salvano quando il database è collegato." },
  en: { lang: "Language of the messages", t: "Discord notifications", d: "Direct messages from the 527th bot. Switch off the ones you don't want.", seat: "Seat to pick: a reminder every 24 hours if you confirmed you're coming but have no seat yet", remind3h: "Reminder 3 hours before events you said «Attending» to", remind: "Reminder 15 minutes before events you said «Attending» to", confirm: "Sign-up confirmed: summary of the seat you took, with the ATO line", freed: "A seat you're in reserve for has freed up", updated: "An event you signed up for changed (with the reason)", cancelled: "An event you signed up for was cancelled", debrief: "Your flight's debrief still to do", feedback: "Ratings and comments on missions you made", medalTag: "Tag in the medals channel when you get a medal (the announcement goes out anyway)", off: "Settings are saved once the database is connected." },
};
const KEYS = ["remind3h", "remind", "seat", "confirm", "freed", "updated", "cancelled", "debrief", "feedback", "medalTag"] as const;
export function NotifyPrefs({ lang }: { lang: "it" | "en" }) {
  const L = TX[lang];
  const [p, setP] = useState<Prefs | null>(null);
  const [off, setOff] = useState(false);
  const save = (n: Prefs) => { setP(n); fetch("/api/zone/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(n) }); };
  // No language chosen yet: the DMs follow the language this page is open in (Tommy 8/12/2026).
  useEffect(() => { fetch("/api/zone/prefs", { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject())).then((x: Prefs) => (x.lang ? setP(x) : save({ ...x, lang }))).catch(() => setOff(true)); }, [lang]);
  const flip = (k: (typeof KEYS)[number]) => { if (!p) return; const n = { ...p, [k]: !p[k] }; setP(n); fetch("/api/zone/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(n) }).catch(() => {}); };
  return (
    <section className="nprefs">
      <h2 className="disp sub">{L.t}</h2>
      <p className="meta">{L.d}</p>
      <div className="nrow"><span>{L.lang}</span><span className="chips">{(["it", "en"] as const).map((l) => <button key={l} type="button" className={p?.lang === l ? "chip on" : "chip"} aria-pressed={p?.lang === l} disabled={!p} onClick={() => p && save({ ...p, lang: l })}>{l === "it" ? "Italiano" : "English"}</button>)}</span></div>
      {KEYS.map((k) => <label key={k} className="nrow"><span>{L[k]}</span><button type="button" role="switch" aria-checked={p?.[k] ?? true} className={`sw${p?.[k] ?? true ? " on" : ""}`} disabled={!p} onClick={() => flip(k)}><i /></button></label>)}
      {off && <p className="meta">{L.off}</p>}
    </section>
  );
}
