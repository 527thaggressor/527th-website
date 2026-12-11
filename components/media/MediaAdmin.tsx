"use client";
import { useEffect, useRef, useState } from "react";
import { MEDIA_MODULES } from "@/lib/media-guess";
import { MAPS } from "@/lib/dcs";
import { LIVERY_MODULES } from "@/lib/liveries";
import { toWebp, guessModule, type Webp } from "./webp";

// Pannello admin > Foto e livree (design approved by Tommy, 8/12/2026): three tabs.
// Carica: pictures from the computer, with module (required), map, who took it, mission,
// caption and "featured", saved on the 527's Drive. Sul sito: every picture with its caption
// and the order of the featured ones. Caricate dai membri: the screenshots members share
// from the debrief, already in Media: fix them, mark them as looked at, or delete them.
export const MODULES = MEDIA_MODULES;
export const MAP_NAMES = MAPS.map((m) => m.name);

type Up = { id: string; map: string | null; eventId: string | null; event: string | null; date: string | null; authorId: string | null; author: string | null; source: "admin" | "debrief"; by: string; at: string; seenBy: string | null };
type Pic = { id: string; module: string; name: string; src: string; thumb: string; caption: string | null; featured: boolean; livery?: string; up?: Up };
type Data = { ready: boolean; drive: boolean; photos: Pic[]; liveries: Pic[] };
type Member = { id: string; name: string; modex: string };
type Ev = { id: string; title: string; date: string; published: boolean; campaign?: { name: string; day: number } };
type Item = { key: string; file: File; img?: Webp; err?: string; module: string; guessed: boolean; map: string; mapAuto: boolean; author: string; event: string; caption: string; featured: boolean; livery: string; state: "wait" | "ready" | "up" | "done" | "fail" };

const L = {
  it: {
    tabs: { up: "Carica", site: "Sul sito", members: "Caricate dai membri" },
    lead: "Le immagini del sito. Quelle che carichi da qui vanno sul Google Drive del 527 (Hangar › Media) e sono in Media in pochi secondi.",
    star: "Cosa fa \"In evidenza\"",
    starD: "Le foto in evidenza escono per prime, nell'ordine che dai con le frecce ↑↓: nella home (riquadro Dal cockpit), nella copertina della pagina Media e nell'anteprima che compare quando qualcuno condivide un link del sito su Discord, WhatsApp o sui social. Poi vengono tutte le altre. Per una livrea la spunta sceglie la copertina della livrea (una sola per livrea). Chi visita il sito non vede quali sono in evidenza.",
    drop: "Trascina qui le immagini", or: "o", choose: "Scegli dal computer", dropD: "PNG, JPG o WebP, anche gli screenshot di DCS così come sono: il sito li converte e li ridimensiona da solo (lato lungo 2560 px).",
    photo: "Foto · Dal cockpit", livery: "Livrea",
    module: "Modulo", map: "Mappa", author: "Scattata da", mission: "Missione", optional: "facoltativa", caption: "Didascalia", capPh: "Facoltativa: chi, dove, quando…", liveryName: "Nome livrea", liveryPh: "Es. 527th Desert",
    pickModule: "Scegli il modulo", pickMap: "Nessuna", nobody: "Nessuno", noMission: "Nessuna", required: "Obbligatorio",
    fromName: "Dal nome del file", fromMission: "Dalla missione", featured: "In evidenza", cover: "Copertina della livrea",
    remove: "Togli dalla lista", empty: "Svuota", upload: (n: number) => `Carica ${n} ${n === 1 ? "immagine" : "immagini"}`,
    ready: "Pronta", uploading: "Caricamento…", done: "Caricata ✓", failed: "Non caricata: riprova", converting: "Preparo l'immagine…", orig: "originale", badImg: "Non riesco a leggere questa immagine (formato non supportato dal browser).",
    driveOff: "Il Drive non è ancora collegato (DRIVE_SCRIPT_URL e DRIVE_SCRIPT_SECRET su Vercel): per ora le immagini non si possono caricare.",
    dbOff: "Il database non risponde: le modifiche non si possono salvare adesso.",
    all: "Tutti", noCap: "Senza didascalia", photos: "Foto", liveries: "Livree", save: "Salva", saved: "Salvato", err: "Non salvato: riprova.", up: "Più su", down: "Più giù",
    old: "dal repository", by: "caricata da", shotBy: "da", del: "Elimina", replace: "Sostituisci file", replaced: "Sostituita ✓", delSure: "Eliminare questa immagine? Sparisce da Media e va nel cestino del Drive.", seen: "Vista", seenBy: "Vista da", isNew: "NUOVA",
    membersLead: "Gli scatti che i membri caricano dal debrief. Sono già visibili in Media: qui puoi correggere modulo, mappa e didascalia, metterli in evidenza o eliminarli. Le nuove restano in giallo finché qualcuno non preme \"Vista\" (anche una correzione vale come vista).",
    toSee: "Da vedere", allUp: "Tutte", fromDebrief: "dal debrief di", noneToSee: "Nessuno scatto nuovo da guardare.", none: "Nessuna immagine.",
  },
  en: {
    tabs: { up: "Upload", site: "On the site", members: "Uploaded by members" },
    lead: "The site's pictures. The ones you upload here go to the 527's Google Drive (Hangar › Media) and are in Media within seconds.",
    star: "What \"Featured\" does",
    starD: "Featured photos come first, in the order set with the ↑↓ arrows: on the home page (From the cockpit), in the Media page cover and in the preview shown when someone shares a link to the site on Discord, WhatsApp or social media. All the others follow. For a livery the tick picks the livery's cover (one per livery). Visitors can't tell which ones are featured.",
    drop: "Drop the pictures here", or: "or", choose: "Choose from the computer", dropD: "PNG, JPG or WebP, DCS screenshots as they are: the site converts and resizes them (long side 2560 px).",
    photo: "Photo · From the cockpit", livery: "Livery",
    module: "Module", map: "Map", author: "Taken by", mission: "Mission", optional: "optional", caption: "Caption", capPh: "Optional: who, where, when…", liveryName: "Livery name", liveryPh: "E.g. 527th Desert",
    pickModule: "Pick the module", pickMap: "None", nobody: "Nobody", noMission: "None", required: "Required",
    fromName: "From the file name", fromMission: "From the mission", featured: "Featured", cover: "Livery cover",
    remove: "Remove from the list", empty: "Clear", upload: (n: number) => `Upload ${n} ${n === 1 ? "picture" : "pictures"}`,
    ready: "Ready", uploading: "Uploading…", done: "Uploaded ✓", failed: "Not uploaded: try again", converting: "Preparing the picture…", orig: "original", badImg: "Can't read this picture (format not supported by the browser).",
    driveOff: "Drive isn't linked yet (DRIVE_SCRIPT_URL and DRIVE_SCRIPT_SECRET on Vercel): pictures can't be uploaded for now.",
    dbOff: "The database isn't answering: changes can't be saved right now.",
    all: "All", noCap: "No caption", photos: "Photos", liveries: "Liveries", save: "Save", saved: "Saved", err: "Not saved: try again.", up: "Move up", down: "Move down",
    old: "from the repository", by: "uploaded by", shotBy: "by", del: "Delete", replace: "Replace file", replaced: "Replaced ✓", delSure: "Delete this picture? It leaves Media and goes to the Drive bin.", seen: "Seen", seenBy: "Seen by", isNew: "NEW",
    membersLead: "Screenshots members upload from the debrief. They're already in Media: here you can fix module, map and caption, feature them or delete them. New ones stay yellow until someone presses \"Seen\" (a fix counts as seen too).",
    toSee: "To check", allUp: "All", fromDebrief: "from the debrief of", noneToSee: "No new screenshots to check.", none: "No pictures.",
  },
};
type T = (typeof L)["it"];

const post = (body: object) => fetch("/api/zone/admin/media", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.ok).catch(() => false);
const evName = (e: Ev) => (e.campaign ? `${e.campaign.name} · Day ${e.campaign.day}` : e.title);
const day = (iso: string | null | undefined, lang: string) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric" }) : "");

export function MediaAdmin({ lang }: { lang: string }) {
  const t = lang === "en" ? L.en : L.it;
  const [tab, setTab] = useState<"up" | "site" | "members">("up");
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [evs, setEvs] = useState<Ev[]>([]);
  const load = () => fetch("/api/zone/admin/media", { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject())).then(setD).catch(() => setErr(true));
  useEffect(() => {
    load();
    fetch("/api/zone/modules", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).then((l: Member[]) => Array.isArray(l) && setMembers(l.filter((m) => m.id).sort((a, b) => a.name.localeCompare(b.name)))).catch(() => {});
    fetch("/api/zone/events", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).then((l: Ev[]) => Array.isArray(l) && setEvs(l.filter((e) => e.published && Date.parse(e.date) < Date.now()).sort((a, b) => b.date.localeCompare(a.date)))).catch(() => {});
  }, []);
  useEffect(() => { const h = location.hash; if (h === "#media-membri") setTab("members"); }, []);
  if (err) return <p className="warn">{t.err}</p>;
  if (!d) return <p className="meta">…</p>;
  const mine = [...d.photos, ...d.liveries].filter((p) => p.up?.source === "debrief");
  const toSee = mine.filter((p) => !p.up!.seenBy).length;
  return (
    <div className="madm">
      <p className="meta">{t.lead}</p>
      {!d.ready && <p className="warn">{t.dbOff}</p>}
      <div className="htabs" role="tablist">{(["up", "site", "members"] as const).map((k) => (
        <button type="button" role="tab" key={k} className={tab === k ? "on" : ""} aria-selected={tab === k} onClick={() => setTab(k)}>{t.tabs[k]}{k === "members" && toSee > 0 && <span className="mcnt">{toSee}</span>}</button>
      ))}</div>
      {tab === "up" && <Uploader t={t} lang={lang} d={d} members={members} evs={evs} onDone={load} />}
      {tab === "site" && <OnSite t={t} lang={lang} d={d} members={members} reload={load} setD={setD} />}
      {tab === "members" && <FromMembers t={t} lang={lang} list={mine} members={members} reload={load} />}
    </div>
  );
}

function Star({ t }: { t: T }) {
  return <div className="mstar"><b>★ {t.star}</b><p>{t.starD}</p></div>;
}

function Uploader({ t, lang, d, members, evs, onDone }: { t: T; lang: string; d: Data; members: Member[]; evs: Ev[]; onDone: () => void }) {
  const [kind, setKind] = useState<"photo" | "livery">("photo");
  const [items, setItems] = useState<Item[]>([]);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  // Liveries use the modules of the Livree page (Tommy, 7/12), photos the module table.
  const mods = kind === "livery" ? LIVERY_MODULES : MODULES;
  const set = (key: string, p: Partial<Item>) => setItems((l) => l.map((x) => (x.key === key ? { ...x, ...p } : x)));
  const switchKind = (k: "photo" | "livery") => {
    setKind(k);
    const list = k === "livery" ? LIVERY_MODULES : MODULES;
    setItems((l) => l.map((x) => (x.state === "done" || list.includes(x.module) ? x : { ...x, ...(() => { const g = guessModule(x.module || x.file.name, list); return { module: g ?? "", guessed: !!g }; })() })));
  };
  const add = async (list: FileList | File[] | null) => {
    if (!list) return;
    const files = [...list].filter((f) => f.type.startsWith("image/"));
    const fresh: Item[] = files.map((f, i) => {
      const g = guessModule(f.name, mods);
      return { key: `${Date.now()}-${i}-${f.name}`, file: f, module: g ?? "", guessed: !!g, map: "", mapAuto: false, author: "", event: "", caption: "", featured: false, livery: "", state: "wait" };
    });
    setItems((l) => [...l, ...fresh]);
    for (const it of fresh) {
      try { const img = await toWebp(it.file); set(it.key, { img, state: "ready" }); }
      catch { set(it.key, { err: t.badImg, state: "fail" }); }
    }
  };
  const liveryNames = (mod: string) => [...new Set(d.liveries.filter((p) => p.module === mod && p.livery).map((p) => p.livery!))];
  const ok = (x: Item) => !!x.img && !!x.module && (kind === "photo" || !!x.livery.trim());
  const todo = items.filter((x) => x.state === "ready" || x.state === "fail");
  const send = async () => {
    setBusy(true);
    for (const x of items) {
      if (!(x.state === "ready" || (x.state === "fail" && x.img)) || !ok(x)) continue;
      set(x.key, { state: "up" });
      const f = new FormData();
      f.set("file", x.img!.blob, x.file.name);
      const m = members.find((y) => y.id === x.author);
      Object.entries({ kind, module: x.module, map: x.map, event: x.event, authorId: x.author, author: m?.name ?? "", caption: x.caption, livery: x.livery, featured: x.featured ? "1" : "", width: String(x.img!.width), height: String(x.img!.height) }).forEach(([k, v]) => f.set(k, v));
      const r = await fetch("/api/zone/media", { method: "POST", body: f }).catch(() => null);
      set(x.key, { state: r?.ok ? "done" : "fail" });
    }
    setBusy(false);
    onDone();
  };
  return (
    <>
      {!d.drive && <p className="warn">{t.driveOff}</p>}
      <div className={`mdrop${over ? " over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}>
        <p><b className="disp">{t.drop}</b> <span className="meta">{t.or}</span> <button type="button" className="btn s o" onClick={() => pick.current?.click()}>{t.choose}</button></p>
        <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        <p className="meta">{t.dropD}</p>
        <div className="mseg" role="radiogroup">{(["photo", "livery"] as const).map((k) => <button type="button" role="radio" aria-checked={kind === k} key={k} className={kind === k ? "on" : ""} onClick={() => switchKind(k)}>{k === "photo" ? t.photo : t.livery}</button>)}</div>
      </div>
      <Star t={t} />
      {items.map((x) => (
        <div key={x.key} className={`mq${x.img && !x.module ? " need" : ""}`}>
          {x.img ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={x.img.preview} alt="" /> : <span className="mqph">{x.err ? "✕" : "…"}</span>}
          <div>
            <div className="mqf">
              <label>{t.module}<select value={x.module} onChange={(e) => set(x.key, { module: e.target.value, guessed: false })}><option value="">{t.pickModule}</option>{mods.map((m) => <option key={m}>{m}</option>)}</select>
                {x.guessed && <span className="opwhy"><span aria-hidden>⚠</span> {t.fromName}</span>}{x.img && !x.module && <span className="mreq">{t.required}</span>}</label>
              <label>{t.map}<select value={x.map} onChange={(e) => set(x.key, { map: e.target.value, mapAuto: false })}><option value="">{t.pickMap}</option>{MAP_NAMES.map((m) => <option key={m}>{m}</option>)}</select>
                {x.mapAuto && <span className="opwhy"><span aria-hidden>⚠</span> {t.fromMission}</span>}</label>
              <label>{t.author}<select value={x.author} onChange={(e) => set(x.key, { author: e.target.value })}><option value="">{t.nobody}</option>{members.map((m) => <option key={m.id} value={m.id}>{[m.modex, m.name].filter(Boolean).join(" ")}</option>)}</select></label>
              <label><span>{t.mission} <small className="meta">· {t.optional}</small></span><select value={x.event} onChange={async (e) => {
                const id = e.target.value;
                set(x.key, { event: id });
                if (!id || x.map) return;
                const r = await fetch(`/api/zone/media?event=${encodeURIComponent(id)}`, { cache: "no-store" }).then((q) => (q.ok ? q.json() : null)).catch(() => null);
                if (r?.map && MAP_NAMES.includes(r.map)) set(x.key, { map: r.map, mapAuto: true });
              }}><option value="">{t.noMission}</option>{evs.map((e) => <option key={e.id} value={e.id}>{evName(e)} · {day(e.date, lang)}</option>)}</select></label>
              {kind === "livery" && <label>{t.liveryName}<input list={`liv-${x.key}`} value={x.livery} placeholder={t.liveryPh} onChange={(e) => set(x.key, { livery: e.target.value })} /><datalist id={`liv-${x.key}`}>{liveryNames(x.module).map((n) => <option key={n} value={n} />)}</datalist></label>}
              <label className="wide">{t.caption}<input value={x.caption} maxLength={300} placeholder={t.capPh} onChange={(e) => set(x.key, { caption: e.target.value })} /></label>
            </div>
            <div className="mqrow">
              {kind === "photo" && <label className="chk"><input type="checkbox" checked={x.featured} onChange={(e) => set(x.key, { featured: e.target.checked })} /> {t.featured} <span className="mhelp" title={t.starD}>?</span></label>}
              <span className="meta">{x.file.name} · {(x.file.size / 1e6).toFixed(1)} MB{x.img ? (x.img.kept ? ` · ${x.img.width}×${x.img.height} px, ${t.orig}` : ` → WebP ${x.img.width}×${x.img.height} px · ${(x.img.blob.size / 1e6).toFixed(1)} MB`) : ""}</span>
              {x.err && <span className="warn">{x.err}</span>}
              <span className="mqst">{x.state === "wait" ? t.converting : x.state === "up" ? t.uploading : x.state === "done" ? t.done : x.state === "fail" && x.img ? t.failed : x.state === "ready" ? t.ready : ""}</span>
              {x.state !== "up" && x.state !== "done" && <button type="button" className="mdel" onClick={() => setItems(items.filter((y) => y.key !== x.key))}>{t.remove}</button>}
            </div>
          </div>
        </div>
      ))}
      {items.length > 0 && <div className="mqbar">
        <button type="button" className="btn s o" disabled={busy} onClick={() => setItems([])}>{t.empty}</button>
        <button type="button" className="btn s" disabled={busy || !d.drive || !todo.some(ok)} onClick={send}>{busy ? t.uploading : t.upload(todo.filter(ok).length)}</button>
      </div>}
    </>
  );
}

/** Module, map and author of an uploaded picture: the same menus as at upload. */
function UpFields({ t, p, members, onChange }: { t: T; p: Pic; members: Member[]; onChange: (e: Record<string, string>) => void }) {
  return (
    <div className="mupf">
      <select aria-label={t.module} defaultValue={p.module} onChange={(e) => onChange({ module: e.target.value })}>{[...new Set([p.module, ...(p.livery ? LIVERY_MODULES : MODULES)])].map((m) => <option key={m}>{m}</option>)}</select>
      <select aria-label={t.map} defaultValue={p.up!.map ?? ""} onChange={(e) => onChange({ map: e.target.value })}><option value="">{t.map}: {t.pickMap}</option>{MAP_NAMES.map((m) => <option key={m}>{m}</option>)}</select>
      <select aria-label={t.author} defaultValue={p.up!.authorId ?? ""} onChange={(e) => onChange({ authorId: e.target.value, author: members.find((m) => m.id === e.target.value)?.name ?? "" })}>
        <option value="">{t.author}: {t.nobody}</option>
        {p.up!.authorId && !members.some((m) => m.id === p.up!.authorId) && <option value={p.up!.authorId}>{p.up!.author}</option>}
        {members.map((m) => <option key={m.id} value={m.id}>{[m.modex, m.name].filter(Boolean).join(" ")}</option>)}
      </select>
    </div>
  );
}

/** One picture: caption, featured (and its place), and for uploaded ones what they are + delete. */
function Card({ t, lang, p, photos, top, members, move, reload, review }: { t: T; lang: string; p: Pic; photos: boolean; top: Pic[]; members: Member[]; move?: (p: Pic, by: number) => void; reload: () => void; review?: boolean }) {
  const [msg, setMsg] = useState("");
  const [edit, setEdit] = useState<Record<string, string>>({});
  const save = async (form: HTMLFormElement) => {
    const f = new FormData(form);
    setMsg("…");
    const featured = f.get("featured") === "on";
    let ok = await post({ id: p.id, caption: f.get("caption"), featured });
    if (ok && p.up && (Object.keys(edit).length || (review && !p.up.seenBy))) ok = await post({ upload: p.up.id, edit, seen: !!review });
    setMsg(ok ? t.saved : t.err);
    if (ok && (featured !== p.featured || Object.keys(edit).length || review)) reload();
  };
  const del = async () => {
    if (!p.up || !confirm(t.delSure)) return;
    setMsg("…");
    const ok = await post({ upload: p.up.id, del: true });
    if (ok) reload(); else setMsg(t.err);
  };
  const seen = async () => { setMsg("…"); if (await post({ upload: p.up!.id, seen: true })) reload(); else setMsg(t.err); };
  // A sharper file for the same picture: caption, featured and place stay.
  const pick = useRef<HTMLInputElement>(null);
  const replace = async (file?: File) => {
    if (!file || !p.up) return;
    setMsg("…");
    try {
      const img = await toWebp(file);
      const f = new FormData();
      f.set("id", p.up.id); f.set("file", img.blob, file.name); f.set("width", String(img.width)); f.set("height", String(img.height));
      const ok = await fetch("/api/zone/media/replace", { method: "POST", body: f }).then((r) => r.ok).catch(() => false);
      if (ok) { setMsg(t.replaced); reload(); } else setMsg(t.err);
    } catch { setMsg(t.badImg); }
  };
  const fresh = review && !p.up?.seenBy;
  return (
    <li className={`${p.featured ? "on" : ""}${fresh ? " new" : ""}`}>
      <a href={p.src} target="_blank" rel="noopener noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={p.thumb} alt="" loading="lazy" /></a>
      {review && p.up && <small className="mwho"><b>{p.up.by}</b> {t.fromDebrief} <b>{p.up.event ?? "—"}</b>{p.up.date ? ` · ${day(p.up.date, lang)}` : ""}{fresh ? <span className="tag y">{t.isNew}</span> : <span className="tag g">{t.seenBy} {p.up.seenBy}</span>}</small>}
      {!review && <small className="meta">{p.module}{p.livery ? ` · ${p.livery}` : ""} · {p.name}</small>}
      <form onSubmit={(e) => { e.preventDefault(); save(e.currentTarget); }}>
        {p.up && <UpFields t={t} p={p} members={members} onChange={(e) => setEdit((x) => ({ ...x, ...e }))} />}
        <input name="caption" defaultValue={p.caption ?? ""} placeholder={t.caption} maxLength={300} />
        <div className="medrow">
          <label className="chk"><input type="checkbox" name="featured" defaultChecked={p.featured} /> {photos ? t.featured : t.cover}</label>
          {photos && p.featured && move && (
            <span className="ord">
              <button type="button" aria-label={t.up} title={t.up} disabled={top.indexOf(p) === 0} onClick={() => move(p, -1)}>↑</button>
              <b>{top.indexOf(p) + 1}</b>
              <button type="button" aria-label={t.down} title={t.down} disabled={top.indexOf(p) === top.length - 1} onClick={() => move(p, 1)}>↓</button>
            </span>
          )}
        </div>
        {p.up && !review && <small className="meta">{p.up.author ? `${t.shotBy} ${p.up.author} · ` : ""}{t.by} {p.up.by} {day(p.up.at, lang)}</small>}
        {!p.up && <small className="meta">{t.old}</small>}
        <div className="medrow">
          <button className="btn s">{t.save}</button>
          {fresh && <button type="button" className="btn s o" onClick={seen}>{t.seen}</button>}
          {p.up && <button type="button" className="btn s o" onClick={() => pick.current?.click()}>{t.replace}</button>}
          {p.up && <input ref={pick} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => replace(e.currentTarget.files?.[0])} />}
          {p.up && <button type="button" className="mdel" onClick={del}>{t.del}</button>}
          {msg && <small className="meta">{msg}</small>}
        </div>
      </form>
    </li>
  );
}

function OnSite({ t, lang, d, members, reload, setD }: { t: T; lang: string; d: Data; members: Member[]; reload: () => void; setD: (d: Data) => void }) {
  const [mod, setMod] = useState<string | null>(null);
  const [noCap, setNoCap] = useState(false);
  const all = [...d.photos, ...d.liveries];
  const mods = [...new Set(all.map((p) => p.module))];
  const keep = (p: Pic) => (!mod || p.module === mod) && (!noCap || !p.caption);
  // Arrows: swap a featured photo with the one before or after it.
  const top = d.photos.filter((p) => p.featured);
  const move = async (p: Pic, by: number) => {
    const i = top.indexOf(p), j = i + by;
    if (j < 0 || j >= top.length) return;
    const ids = top.map((x) => x.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setD({ ...d, photos: [...ids.map((id) => top.find((x) => x.id === id)!), ...d.photos.filter((x) => !x.featured)] });
    if (!(await post({ order: ids }))) reload();
  };
  const photos = d.photos.filter(keep), liveries = d.liveries.filter(keep);
  return (
    <>
      <Star t={t} />
      <div className="mchips">
        <button type="button" className={`chip${!mod ? " on" : ""}`} onClick={() => setMod(null)}>{t.all} · {all.length}</button>
        {mods.map((m) => <button type="button" key={m} className={`chip${mod === m ? " on" : ""}`} onClick={() => setMod(m)}>{m} · {all.filter((p) => p.module === m).length}</button>)}
        <button type="button" className={`chip y${noCap ? " on" : ""}`} onClick={() => setNoCap(!noCap)}>{t.noCap} · {all.filter((p) => !p.caption).length}</button>
      </div>
      {!photos.length && !liveries.length && <p className="meta">{t.none}</p>}
      {photos.length > 0 && <><h3 className="disp">{t.photos} <small className="meta">{photos.length}</small></h3>
        <ul className="medgrid">{photos.map((p) => <Card key={`${p.id}${p.featured ? "*" : ""}`} t={t} lang={lang} p={p} photos top={top} members={members} move={move} reload={reload} />)}</ul></>}
      {liveries.length > 0 && <><h3 className="disp">{t.liveries} <small className="meta">{liveries.length}</small></h3>
        <ul className="medgrid">{liveries.map((p) => <Card key={`${p.id}${p.featured ? "*" : ""}`} t={t} lang={lang} p={p} photos={false} top={[]} members={members} reload={reload} />)}</ul></>}
    </>
  );
}

function FromMembers({ t, lang, list, members, reload }: { t: T; lang: string; list: Pic[]; members: Member[]; reload: () => void }) {
  const [only, setOnly] = useState(true);
  const [ev, setEv] = useState<string | null>(null);
  const events = [...new Set(list.map((p) => p.up!.event ?? "—"))];
  const shown = list.filter((p) => (!only || !p.up!.seenBy) && (!ev || (p.up!.event ?? "—") === ev)).sort((a, b) => b.up!.at.localeCompare(a.up!.at));
  return (
    <>
      <p className="meta">{t.membersLead}</p>
      <div className="mchips">
        <button type="button" className={`chip${only ? " on" : ""}`} onClick={() => setOnly(true)}>{t.toSee} · {list.filter((p) => !p.up!.seenBy).length}</button>
        <button type="button" className={`chip${!only ? " on" : ""}`} onClick={() => setOnly(false)}>{t.allUp} · {list.length}</button>
        {events.map((e) => <button type="button" key={e} className={`chip${ev === e ? " on" : ""}`} onClick={() => setEv(ev === e ? null : e)}>{e} · {list.filter((p) => (p.up!.event ?? "—") === e).length}</button>)}
      </div>
      {!shown.length && <p className="meta">{only ? t.noneToSee : t.none}</p>}
      <ul className="medgrid mrev">{shown.map((p) => <Card key={p.id} t={t} lang={lang} p={p} photos={!p.livery} top={[]} members={members} reload={reload} review />)}</ul>
    </>
  );
}
