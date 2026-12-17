"use client";
// "Questo Tacview è già sul sito" (Tommy 10/12/2026): before a Tacview is loaded anywhere
// (Importa Tacview, Post missione, Statistiche missione) the site checks whether the very same
// file (same bytes, whatever the name) is already on a mission, and asks before going on.
import { useState } from "react";
import { tacSha, acmiHead, tacDelayed } from "@/lib/tacfile";

type Match = { event: string; title: string; date: string; at: string; byName?: string };
export type DupAnswer = { go: boolean; sha: string; target?: string };
type Ask = { rows: Match[]; here?: string; mode: "panel" | "event"; done: (a: "go" | "open" | "no") => void };

const TX = {
  it: { title: "Questo Tacview è già sul sito", same: "Lo stesso identico file è già stato caricato:", sameHere: "Lo stesso identico file è già caricato su questa missione.", by: "caricato da {who} il {when}", byNoone: "caricato il {when}",
    over: "Sovrascrivendo, la missione resta quella: il sito rilegge il file e rifà le statistiche. Abbinamento dei nomi, presenze e debrief restano come sono.", other: "Puoi caricarlo anche qui, ma le stesse sortite finiranno in due missioni.",
    overwrite: "Sovrascrivi", anyway: "Caricalo comunque qui", open: "Apri la missione", openThat: "Apri quella missione", cancel: "Annulla", checking: "Controllo se il file è già sul sito…",
    encT: "Tacview con posizioni criptate", encD: "Questo Tacview proviene da un server con ritardo di registrazione: le posizioni sono criptate e il sito non può calcolare lanci, abbattimenti e atterraggi.",
    encDo: "Apri il file in Tacview, salvalo con File › Save As aggiungendo «_SAVED» al nome e carica la copia salvata.",
    encNote: "La copia salvata non contiene gli ultimi 10 minuti di registrazione. Chi registra deve restare sul server almeno 10 minuti dopo l'ultimo atterraggio.", close: "Chiudi" },
  en: { title: "This Tacview is already on the site", same: "The very same file has already been loaded:", sameHere: "The very same file is already loaded on this mission.", by: "loaded by {who} on {when}", byNoone: "loaded on {when}",
    over: "If you overwrite it the mission stays the same: the site reads the file again and redoes the statistics. Name matching, attendance and debriefs stay as they are.", other: "You can load it here too, but the same sorties will end up in two missions.",
    overwrite: "Overwrite", anyway: "Load it here anyway", open: "Open the mission", openThat: "Open that mission", cancel: "Cancel", checking: "Checking whether the file is already on the site…",
    encT: "Tacview with encrypted positions", encD: "This Tacview comes from a server with a recording delay: the positions are encrypted and the site cannot work out launches, kills and landings.",
    encDo: "Open the file in Tacview, save it with File › Save As adding “_SAVED” to the name and upload the saved copy.",
    encNote: "The saved copy does not contain the last 10 minutes of the recording. Whoever records must stay on the server at least 10 minutes after the last landing.", close: "Close" },
};

const when = (iso: string, lang: string) => new Date(iso).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });

export function useTacDup(lang: string) {
  const L = TX[lang === "en" ? "en" : "it"];
  const [ask, setAsk] = useState<Ask | null>(null);
  const [enc, setEnc] = useState(false);
  /** here: the mission the file is being loaded on (none in Importa Tacview). */
  const check = async (f: File, here?: string): Promise<DupAnswer> => {
    // A server with a recording delay (Tommy 17/12/2026): the positions are encrypted, the saved copy is needed.
    if (tacDelayed(await acmiHead(f).catch(() => ""))) { setEnc(true); return { go: false, sha: "" }; }
    const sha = await tacSha(f);
    const r = await fetch(`/api/zone/stats?tacfind=${sha}&name=${encodeURIComponent(f.name)}&size=${f.size}`, { cache: "no-store" }).catch(() => null);
    const rows = ((r?.ok ? await r.json().catch(() => null) : null)?.rows ?? []) as Match[];
    if (!rows.length) return { go: true, sha };
    const a = await new Promise<"go" | "open" | "no">((done) => setAsk({ rows, here, mode: here ? "event" : "panel", done }));
    setAsk(null);
    const hit = (here && rows.find((x) => x.event === here)) || rows[0];
    if (a === "open") { location.href = `/${lang}/operazioni/${encodeURIComponent(hit.event)}#dopo`; return { go: false, sha }; }
    return { go: a === "go", sha, target: hit.event };
  };
  let dialog = null;
  if (enc) dialog = (
    <div className="opmodal" role="dialog" aria-modal onClick={(e) => { if (e.target === e.currentTarget) setEnc(false); }}>
      <div className="opmodal-box tacdup">
        <h3>{L.encT}</h3>
        <p className="meta">{L.encD}</p>
        <p className="meta">{L.encDo}</p>
        <p className="meta">{L.encNote}</p>
        <div className="tdacts"><button type="button" className="btn s" onClick={() => setEnc(false)}>{L.close}</button></div>
      </div>
    </div>
  );
  else if (ask) {
    const here = ask.here && ask.rows.some((x) => x.event === ask.here);
    const others = ask.rows.filter((x) => x.event !== ask.here);
    dialog = (
      <div className="opmodal" role="dialog" aria-modal onClick={(e) => { if (e.target === e.currentTarget) ask.done("no"); }}>
        <div className="opmodal-box tacdup">
          <h3>{L.title}</h3>
          {here ? <p className="meta">{L.sameHere}</p> : <>
            <p className="meta">{L.same}</p>
            {others.slice(0, 3).map((x) => <div key={x.event + x.at} className="tdbox"><b>{x.title}</b><small className="meta">{when(x.date, lang)} · {(x.byName ? L.by : L.byNoone).replace("{who}", x.byName ?? "").replace("{when}", when(x.at, lang))}</small></div>)}
          </>}
          <p className="meta">{ask.mode === "panel" || here ? L.over : L.other}</p>
          <div className="tdacts">
            <button type="button" className="btn s" onClick={() => ask.done("go")}>{ask.mode === "panel" || here ? L.overwrite : L.anyway}</button>
            {!here && <button type="button" className="btn s o" onClick={() => ask.done("open")}>{ask.mode === "panel" ? L.open : L.openThat}</button>}
            <button type="button" className="btn s o" onClick={() => ask.done("no")}>{L.cancel}</button>
          </div>
        </div>
      </div>
    );
  }
  return { check, dialog, checking: L.checking };
}

/** Records the file in the Registro dei Tacview (best effort: a failure never stops the upload). */
export async function recordTac(event: string, file: { sha: string; name: string; size: number; pilots?: number; dur?: number; author?: string; rec?: string; origin: string }) {
  await fetch("/api/zone/stats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, act: "tacfile", file }) }).catch(() => null);
}
