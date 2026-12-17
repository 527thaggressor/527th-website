"use client";
import { useEffect, useRef, useState } from "react";
import type { SquadEvent } from "@/lib/data";
import { toWebp, guessModule, type Webp } from "./webp";
import { MODULES, MAP_NAMES } from "./MediaAdmin";
import { useMe } from "../Zone";
import { HANGAR_FOLDER_URL } from "@/lib/drive-links";

// "Scatti della missione" (Tommy, 8/12/2026): members share the good screenshots of a
// mission from its debrief, up to a week after it ended. Same fields as the admin panel
// (module, map, caption); mission, day and author come from the debrief. They go to Media
// at once; officers check them in Pannello admin › Foto e livree › Caricate dai membri.
const L = {
  it: { title: "Scatti della missione", sec: "Scatti della missione", tag: "FACOLTATIVA", lead: "Hai fatto qualche screenshot spettacolare? Caricalo qui.", leadD: "Finisce in Media, nel Dal cockpit, con il nome della missione e la data. Così lo vedono tutti, non solo chi era in volo.",
    drop: "Trascina qui gli screenshot o", pick: "sfoglia", dropD: "anche i PNG di DCS così come sono", module: "Modulo", map: "Mappa", none: "Nessuna", caption: "Didascalia", optional: "facoltativa", capPh: "Chi, cosa, dove…", pickModule: "Scegli il modulo",
    fromFlight: "Dal tuo volo", fromMission: "Dalla missione", auto: "Dal debrief: missione {m} · scattata da te", send: (n: number) => `Carica ${n === 1 ? "lo scatto" : `${n} scatti`}`, sending: "Caricamento…", done: "Caricato ✓", fail: "Non caricato: riprova", bad: "Immagine non leggibile", remove: "Togli",
    closed: "Gli scatti si possono caricare fino a 7 giorni dopo la missione.", off: "Il caricamento degli scatti non è ancora attivo.", shared: "Già condivisi", drive: "Carica gli screenshot nella cartella dell'Hangar su Google Drive.", driveGo: "Apri la cartella su Google Drive", by: "di", note: "Si possono caricare anche senza inviare il debrief, fino a 7 giorni dopo la missione, e anche da chi non era del volo." },
  en: { title: "Mission screenshots", sec: "Mission screenshots", tag: "OPTIONAL", lead: "Got a spectacular screenshot? Upload it here.", leadD: "It goes to Media, From the cockpit, with the mission's name and date. So everyone sees it, not only who flew.",
    drop: "Drop the screenshots here or", pick: "browse", dropD: "DCS PNGs as they are are fine", module: "Module", map: "Map", none: "None", caption: "Caption", optional: "optional", capPh: "Who, what, where…", pickModule: "Pick the module",
    fromFlight: "From your flight", fromMission: "From the mission", auto: "From the debrief: mission {m} · taken by you", send: (n: number) => `Upload ${n === 1 ? "the screenshot" : `${n} screenshots`}`, sending: "Uploading…", done: "Uploaded ✓", fail: "Not uploaded: try again", bad: "Can't read the picture", remove: "Remove",
    closed: "Screenshots can be uploaded up to 7 days after the mission.", off: "Screenshot uploads aren't on yet.", shared: "Already shared", drive: "Upload the screenshots to the Hangar folder on Google Drive.", driveGo: "Open the folder on Google Drive", by: "by", note: "You can upload them without sending the debrief, up to 7 days after the mission, even if you weren't in the flight." },
};
type Shot = { id: string; src: string; thumb: string; module: string; map: string | null; author: string | null; mine: boolean };
type Item = { key: string; file: File; img?: Webp; module: string; why: "flight" | "name" | null; map: string; mapAuto: boolean; caption: string; state: "wait" | "ready" | "up" | "done" | "fail" };

/** inForm: the section inside the debrief (numbered like the others); otherwise the block of the after-mission page with the gallery. */
export function MissionShots({ ev, lang, aircraft, inForm, num }: { ev: SquadEvent; lang: string; aircraft?: string; inForm?: boolean; num?: number }) {
  const t = lang === "en" ? L.en : L.it;
  const me = useMe();
  const staff = !!me && ["officer", "warrant"].includes(me.level);
  const [st, setSt] = useState<{ list: Shot[]; open: boolean; drive: boolean; map: string | null } | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  const load = () => fetch(`/api/zone/media?event=${encodeURIComponent(ev.id)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then(setSt).catch(() => {});
  useEffect(() => { load(); }, [ev.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!st) return null;
  // Uploads through the site: officers and warrants only (Tommy, 17/12/2026: Vercel's free traffic).
  // The others share the screenshots in the Hangar on Google Drive; the debrief has no upload section for them.
  if (inForm && !staff) return null;
  const mission = ev.op?.campaign ? `${ev.op.campaign.name} · Day ${ev.op.campaign.day}` : ev.title;
  const flightMod = aircraft ? guessModule(aircraft, MODULES) : null;
  const mapOf = MAP_NAMES.includes(st.map ?? "") ? st.map! : "";
  const set = (key: string, p: Partial<Item>) => setItems((l) => l.map((x) => (x.key === key ? { ...x, ...p } : x)));
  const add = async (list: FileList | null) => {
    if (!list) return;
    const fresh: Item[] = [...list].filter((f) => f.type.startsWith("image/")).slice(0, 10).map((f, i) => {
      const g = flightMod ?? guessModule(f.name, MODULES);
      return { key: `${Date.now()}-${i}`, file: f, module: g ?? "", why: flightMod ? "flight" : g ? "name" : null, map: mapOf, mapAuto: !!mapOf, caption: "", state: "wait" };
    });
    setItems((l) => [...l, ...fresh]);
    for (const it of fresh) { try { set(it.key, { img: await toWebp(it.file), state: "ready" }); } catch { set(it.key, { state: "fail" }); } }
  };
  const ready = items.filter((x) => x.img && x.module && (x.state === "ready" || x.state === "fail"));
  const send = async () => {
    setBusy(true);
    for (const x of ready) {
      set(x.key, { state: "up" });
      const f = new FormData();
      f.set("file", x.img!.blob, x.file.name);
      Object.entries({ source: "debrief", event: ev.id, module: x.module, map: x.map, caption: x.caption, width: String(x.img!.width), height: String(x.img!.height) }).forEach(([k, v]) => f.set(k, v));
      const r = await fetch("/api/zone/media", { method: "POST", body: f }).catch(() => null);
      set(x.key, { state: r?.ok ? "done" : "fail" });
    }
    setBusy(false);
    setItems((l) => l.filter((x) => x.state !== "done"));
    load();
  };
  const body = (
    <>
      <p className="mslead">{t.lead}</p>
      <p className="meta">{t.leadD}</p>
      {!staff ? <p className="meta">{t.drive} <a className="btn s o" href={HANGAR_FOLDER_URL} target="_blank" rel="noopener noreferrer">{t.driveGo} ↗</a></p> : !st.drive ? <p className="meta">{t.off}</p> : !st.open ? <p className="meta">{t.closed}</p> : <>
        <div className="mdrop sm" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}>
          {t.drop} <button type="button" className="linkish" onClick={() => pick.current?.click()}>{t.pick}</button> · <span className="meta">{t.dropD}</span>
          <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        </div>
        {items.map((x) => (
          <div key={x.key} className={`mq sm${x.img && !x.module ? " need" : ""}`}>
            {x.img ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={x.img.preview} alt="" /> : <span className="mqph">{x.state === "fail" ? "✕" : "…"}</span>}
            <div>
              <div className="mqf c3">
                <label>{t.module}<select value={x.module} onChange={(e) => set(x.key, { module: e.target.value, why: null })}><option value="">{t.pickModule}</option>{[...new Set([...(flightMod ? [flightMod] : []), ...MODULES])].map((m) => <option key={m}>{m}</option>)}</select>
                  {x.why && <span className="opwhy"><span aria-hidden>⚠</span> {x.why === "flight" ? t.fromFlight : ""}</span>}</label>
                <label>{t.map}<select value={x.map} onChange={(e) => set(x.key, { map: e.target.value, mapAuto: false })}><option value="">{t.none}</option>{MAP_NAMES.map((m) => <option key={m}>{m}</option>)}</select>
                  {x.mapAuto && <span className="opwhy"><span aria-hidden>⚠</span> {t.fromMission}</span>}</label>
                <label><span>{t.caption} <small className="meta">· {t.optional}</small></span><input value={x.caption} maxLength={300} placeholder={t.capPh} onChange={(e) => set(x.key, { caption: e.target.value })} /></label>
              </div>
              <div className="mqrow"><span className="meta">{t.auto.replace("{m}", mission)}</span>
                <span className="mqst">{x.state === "up" ? t.sending : x.state === "fail" ? (x.img ? t.fail : t.bad) : ""}</span>
                {x.state !== "up" && <button type="button" className="mdel" onClick={() => setItems(items.filter((y) => y.key !== x.key))}>{t.remove}</button>}</div>
            </div>
          </div>
        ))}
        {items.length > 0 && <div className="mqbar"><button type="button" className="btn s" disabled={busy || !ready.length} onClick={send}>{busy ? t.sending : t.send(ready.length)}</button></div>}
      </>}
      {!inForm && st.list.length > 0 && <>
        <p className="wlab sm">{t.shared} · {st.list.length}</p>
        <div className="msgal">{st.list.map((s) => <a key={s.id} href={s.src} target="_blank" rel="noopener noreferrer" title={[s.module, s.author && `${t.by} ${s.author}`].filter(Boolean).join(" · ")}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={s.thumb} alt={s.module} loading="lazy" /></a>)}</div>
      </>}
      {inForm && <p className="meta">{t.note}</p>}
    </>
  );
  if (inForm) return <section><p className="wlab">{num ? `${num} · ` : ""}{t.sec.toUpperCase()} <span className="mtag">{t.tag}</span></p>{body}</section>;
  return <div className="aftbox mshots"><p className="wlab">{t.title}</p>{body}</div>;
}
