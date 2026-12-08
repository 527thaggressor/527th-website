"use client";
// Gruppi alleati (Pannello admin) and "Il mio gruppo" (referents only), Tommy 8/12/2026.
// Layout of the approved previews: project-files/527th-sito/anteprime/cooperazione-v2/ (tavole 1 e 2).
// Officers manage every group from the admin panel (also the referents' part: bot, channels,
// calendar); "Il mio gruppo" is only for whoever is a referent of a group.
import { useEffect, useState } from "react";
import type { Ally, AllyEvent } from "@/lib/allies";
import type { DChannel } from "@/lib/discord-channels";

type Person = { id: string; name: string };
type AdminRow = Ally & { people: Person[]; feedInfo: Omit<DChannel, "def"> | null; events: AllyEvent[] };
type Links = {
  role: string; name: string; short: string; guild: string | null; guildRole: string | null; server: { name: string } | null;
  channels: DChannel[]; feed: { id: string; info: Omit<DChannel, "def"> | null } | null; calendar: string; guests: Person[]; referents: Person[];
};

const ID = /^\d{15,21}$/;
const initials = (n: string) => n.replace(/[^\p{L}\p{N} ]/gu, "").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
const Av = ({ name }: { name: string }) => <span className="al-av" aria-hidden>{initials(name)}</span>;
const Num = ({ n }: { n: number | string }) => <span className="al-n">{n}</span>;

// ——— shared texts (bot, channels, feed, calendar) ———
const LX = {
  it: {
    s1: "Il bot del 527th nel vostro server", s1A: "Il bot del 527th nel loro server", inServer: "nel server", noGuild: "Manca l'ID del loro server: senza, il bot non sa dove guardare.",
    notYet: "Non c'è ancora?", invite: "Aggiungi il bot al vostro server", inviteA: "Link di invito del bot", inviteD: "si apre Discord, scegli il server, Autorizza.",
    s2: "Dove posta i nostri eventi", s2D: "Incolla l'ID del canale (su Discord: clic destro sul canale › Copia ID canale). Il sito controlla subito i permessi del bot.",
    check: "Verifica e aggiungi", ok: "vede · scrive · incorpora link", threads: "crea thread", remove: "Togli", none: "Nessun canale ancora.",
    missing: "manca", recheck: "Ricontrolla", fix: "dai il permesso al ruolo del bot e premi Ricontrolla",
    s3: "I vostri eventi sul sito del 527th", s3D: "ID del canale dove il vostro bot (DKS, Apollo…) pubblica le missioni. Le mostriamo nel nostro calendario con il link al vostro evento.", reads: "il bot legge",
    role: "Ruolo del vostro server che vale come ospite da noi", roleD: "ID del ruolo (Impostazioni server › Ruoli › clic destro › Copia ID ruolo).", save: "Salva",
    s4: "Il calendario del 527th", s4D: "Gli eventi del 527th aperti al vostro gruppo. Da aggiungere a Google Calendar, al vostro sito o dove volete.", copy: "Copia", copied: "Copiato",
    errs: { "not-visible": "Il bot non vede quel canale: è nel loro server? Ha il permesso di vederlo?", "other-server": "Quel canale è di un altro server.", "bad-id": "ID non valido.", db: "Database non raggiungibile." } as Record<string, string>,
  },
  en: {
    s1: "The 527th bot in your server", s1A: "The 527th bot in their server", inServer: "in the server", noGuild: "Their server id is missing: without it the bot doesn't know where to look.",
    notYet: "Not there yet?", invite: "Add the bot to your server", inviteA: "Bot invite link", inviteD: "Discord opens: pick the server, Authorize.",
    s2: "Where it posts our events", s2D: "Paste the channel id (on Discord: right click the channel › Copy Channel ID). The site checks the bot's permissions at once.",
    check: "Check and add", ok: "sees · writes · embeds links", threads: "creates threads", remove: "Remove", none: "No channels yet.",
    missing: "missing", recheck: "Check again", fix: "give the permission to the bot's role and press Check again",
    s3: "Your events on the 527th site", s3D: "Id of the channel where your bot (DKS, Apollo…) posts your missions. We show them in our calendar with a link to your event.", reads: "the bot reads it",
    role: "Role of your server that counts as guest here", roleD: "Role id (Server settings › Roles › right click › Copy Role ID).", save: "Save",
    s4: "The 527th calendar", s4D: "The 527th events open to your group. Add it to Google Calendar, your site or wherever you like.", copy: "Copy", copied: "Copied",
    errs: { "not-visible": "The bot can't see that channel: is it in their server? May it see the channel?", "other-server": "That channel belongs to another server.", "bad-id": "Not a valid id.", db: "Database unreachable." } as Record<string, string>,
  },
};
type LT = (typeof LX)["it"];

async function allyPost(role: string, act: string, id: string): Promise<string> {
  const r = await fetch("/api/zone/ally", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role, act, id }) }).catch(() => null);
  if (r?.ok) return "";
  const j = r ? ((await r.json().catch(() => ({}))) as { error?: string }) : {};
  return j.error ?? "x";
}

function CopyCal({ url, t }: { url: string; t: LT }) {
  const [done, setDone] = useState(false);
  return <>
    <code className="al-code">{url}</code>
    <p className="al-d">{t.s4D} <button type="button" className="al-b" onClick={() => { navigator.clipboard?.writeText(url); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? `✓ ${t.copied}` : t.copy}</button></p>
  </>;
}

function BotBlock({ g, invite, t, admin }: { g: Links; invite: string | null; t: LT; admin?: boolean }) {
  return <>
    {g.server
      ? <div className="al-bot">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/patch.webp" alt="" width={44} height={44} />
          <span><b>527th</b> <span className="al-ok">● {t.inServer} {g.server.name}</span></span>
        </div>
      : !g.guild && admin ? <p className="al-d al-warn">{t.noGuild}</p> : null}
    {invite && <p className="al-d">{g.server ? "" : `${t.notYet} `}<a className={g.server ? "al-b" : "al-b red"} href={invite} target="_blank" rel="noreferrer">{admin ? t.inviteA : t.invite} ↗</a> <span>→ {t.inviteD}</span></p>}
  </>;
}

function Channels({ g, t, reload }: { g: Links; t: LT; reload: () => void }) {
  const [id, setId] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const act = async (a: string, x: string) => { setBusy(true); setMsg(""); const e = await allyPost(g.role, a, x); setBusy(false); if (e) setMsg(t.errs[e] ?? "Errore"); else { if (a === "channel" && x === id) setId(""); reload(); } };
  return <>
    <p className="al-d">{t.s2D}</p>
    <div className="al-in"><input value={id} inputMode="numeric" placeholder="1179044213560832011" onChange={(e) => setId(e.target.value.trim())} />
      <button type="button" className="al-b red" disabled={busy || !ID.test(id)} onClick={() => act("channel", id)}>{t.check}</button></div>
    {msg && <p className="al-d al-warn">{msg}</p>}
    {!g.channels.length ? <p className="al-d">{t.none}</p> : <ul className="al-ch">{g.channels.map((c) => (
      <li key={c.id}>
        <span><b>#{c.name}</b>{c.categoryName && <small> · {c.categoryName.toUpperCase()}</small>}</span>
        {c.ok ? <span className="al-ok">✓ {t.ok}{c.threads ? ` · ${t.threads}` : ""}</span>
          : <span className="al-miss"><span className="al-yel">✕ {t.missing} {(c.missing ?? []).map((m) => `«${m}»`).join(", ")}</span><small>{t.fix}</small></span>}
        <span className="al-acts">{!c.ok && <button type="button" className="al-b" disabled={busy} onClick={() => act("channel", c.id)}>{t.recheck}</button>}
          <button type="button" className="al-b" disabled={busy} onClick={() => act("unchannel", c.id)}>{t.remove}</button></span>
      </li>))}</ul>}
  </>;
}

// ——— Il mio gruppo (referents) ———
const MX = {
  it: {
    kick: "Referente", can: "Cosa può fare un ospite {g}", canD: "Oltre a quello che vede chiunque (home, roster, Operazioni, Media):",
    canList: ["Entrare con Discord", "Iscriversi agli eventi aperti a {g} (Ci sono, Forse, posto in un volo, riserva)", "Scaricare i file «Per tutti» e della sua coalizione di quegli eventi", "Calendario personale con promemoria e DM del bot", "Fare il debrief del suo volo e dare il voto all'editor"],
    cant: "Moduli della squadriglia, Hangar, Intel, riunioni, eventi solo 527th",
    guests: "Ospiti del vostro gruppo", ref: "REFERENTE", propose: "+ Proponi un evento congiunto", only: "Questa pagina è per i referenti di un gruppo alleato.",
  },
  en: {
    kick: "Referent", can: "What a {g} guest can do", canD: "On top of what anyone sees (home, roster, Operations, Media):",
    canList: ["Sign in with Discord", "Join the events open to {g} (Yes, Maybe, a seat in a flight, reserve)", "Download the files “For everyone” and of their coalition for those events", "Personal calendar with reminders and bot DMs", "Write the debrief of their flight and rate the editor"],
    cant: "Squadron modules, Hangar, Intel, meetings, 527th-only events",
    guests: "Guests of your group", ref: "REFERENT", propose: "+ Propose a joint event", only: "This page is for the referents of an allied group.",
  },
};

export function MyGroup({ lang }: { lang: string }) {
  const L = lang === "en" ? "en" : "it";
  const t = MX[L], lt = LX[L];
  const [data, setData] = useState<{ groups: Links[]; invite: string | null } | null | false>(null);
  const [sel, setSel] = useState("");
  const [feed, setFeed] = useState("");
  const [gRole, setGRole] = useState("");
  const [msg, setMsg] = useState("");
  const load = () => fetch("/api/zone/ally", { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => { setData(j); setSel((s) => s || j.groups[0]?.role || ""); }).catch(() => setData(false));
  useEffect(() => { load(); }, []);
  const g = data ? data.groups.find((x) => x.role === sel) : undefined;
  useEffect(() => { if (g) { setFeed(g.feed?.id ?? ""); setGRole(g.guildRole ?? ""); } }, [g?.role]); // eslint-disable-line react-hooks/exhaustive-deps
  if (data === null) return <p className="meta">…</p>;
  if (data === false || !g) return <p className="meta">{t.only}</p>;
  const save = async (act: string, id: string) => { setMsg(""); const e = await allyPost(g.role, act, id); if (e) setMsg(lt.errs[e] ?? "Errore"); load(); };
  const people = [...g.referents.filter((r) => !g.guests.some((x) => x.id === r.id)), ...g.guests];
  return (
    <div className="al">
      {data.groups.length > 1 && <div className="al-tabs">{data.groups.map((x) => <button type="button" key={x.role} className={x.role === sel ? "on" : ""} onClick={() => setSel(x.role)}>{x.name}</button>)}</div>}
      <div className="al-cols">
        <section className="al-card">
          <h3 className="al-h">1 · {lt.s1}</h3>
          <BotBlock g={g} invite={data.invite} t={lt} />
          <p className="al-lab">{lt.role}</p>
          <p className="al-d">{lt.roleD}</p>
          <div className="al-in"><input value={gRole} inputMode="numeric" onChange={(e) => setGRole(e.target.value.trim())} /><button type="button" className="al-b" disabled={gRole === (g.guildRole ?? "")} onClick={() => save("guildRole", gRole)}>{lt.save}</button></div>
          <h3 className="al-h">2 · {lt.s2}</h3>
          <Channels g={g} t={lt} reload={load} />
          <h3 className="al-h">3 · {lt.s3}</h3>
          <p className="al-d">{lt.s3D}</p>
          <div className="al-in">
            <input value={feed} inputMode="numeric" onChange={(e) => setFeed(e.target.value.trim())} />
            {g.feed?.info && feed === g.feed.id ? <span className="al-ok al-tail">✓ #{g.feed.info.name} · {lt.reads}</span>
              : <button type="button" className="al-b" disabled={feed === (g.feed?.id ?? "")} onClick={() => save("feed", feed)}>{lt.save}</button>}
          </div>
          {msg && <p className="al-d al-warn">{msg}</p>}
          <h3 className="al-h">4 · {lt.s4}</h3>
          <CopyCal url={g.calendar} t={lt} />
        </section>
        <div className="al-stack">
          <section className="al-card">
            <h3 className="al-h">{t.can.replace("{g}", g.short || g.name)}</h3>
            <p className="al-d">{t.canD}</p>
            <ul className="al-perm">{t.canList.map((x) => <li key={x}><span className="al-ok">✓</span>{x.replace("{g}", g.short || g.name)}</li>)}<li><span className="al-no">✕</span>{t.cant}</li></ul>
          </section>
          <section className="al-card">
            <h3 className="al-h">{t.guests} · {people.length}</h3>
            <ul className="al-people">{people.map((p) => (
              <li key={p.id}><Av name={p.name} /><span>{p.name}</span>{g.referents.some((r) => r.id === p.id) && <span className="al-tag">{t.ref}</span>}</li>
            ))}</ul>
            <a className="al-b big" href={`/${lang}/zona/nuovo-evento`}>{t.propose}</a>
          </section>
        </div>
      </div>
    </div>
  );
}

// ——— Pannello admin › Gruppi alleati ———
const TX = {
  it: {
    lead: "Due cose: loro usano il nostro sito per iscriversi ai nostri eventi, e i loro eventi compaiono da noi come link, come quelli JATF.",
    order: "Ordine dei gruppi (trascina ⠿): chi ha più ruoli mostra il primo della lista, «Alleati» sempre per ultimo",
    add: "+ Aggiungi gruppo", newRole: "ID del ruolo nel nostro Discord", addGo: "Aggiungi", name: "Nome", short: "Sigla", color: "Colore", remove: "Togli gruppo",
    a: "Loro sul nostro sito", ourRole: "Ruolo {g} nel nostro Discord", theirRole: "Ruolo nel loro Discord", guest: "ospite",
    guild: "ID del loro server", gRole: "ID del ruolo",
    ref: "Referenti", refAdd: "+ Aggiungi", refPick: "Cerca tra chi ha il ruolo {g}…", refNone: "Nessuno nel nostro server con questo ruolo.", pickBtn: "Scegli",
    refCan: "Cosa può fare un referente", refList: ["Tutto quello che fa un ospite", "Aggiungere il nostro bot al loro server e scegliere i canali dove posta", "Proporre un evento congiunto (bozza: la pubblica un nostro editor)", "Modificare gli eventi dove è collaboratore"], refNo: "Pubblicare eventi del 527th da solo, vedere moduli, Hangar, Intel",
    b: "I loro eventi da noi", from: "Da dove li leggiamo", feed: "Canale del loro Discord dove posta il loro bot", feedOk: "eventi letti", last: "Ultimi letti", none: "Ancora nessun evento letto (si aggiorna ogni 10 minuti).",
    bD: "Prendiamo solo titolo, data, ora e link. Iscrizione e dettagli restano da loro: il clic porta al loro evento (DKS, Discord o il link che c'è).", ally: "ALLEATI",
    c: "I nostri eventi da loro", cD: "Il bot posta lo stesso annuncio che vediamo noi nei canali qui sotto. Li aggiunge di solito il referente; da qui puoi farlo anche tu.", unsaved: "Salva il gruppo per collegare il loro Discord.",
    generic: "Ruolo generico per gli alleati senza un gruppo: entrano come ospiti, niente eventi propri né referenti.",
    save: "Salva", saved: "Salvato", err: "Non salvato: controlla gli ID.", dirty: "Modifiche non salvate",
  },
  en: {
    lead: "Two things: they use our site to join our events, and their events show here as links, like the JATF ones.",
    order: "Order of the groups (drag ⠿): someone with several roles shows the first one, “Allies” always last",
    add: "+ Add group", newRole: "Role id in our Discord", addGo: "Add", name: "Name", short: "Short name", color: "Colour", remove: "Remove group",
    a: "Them on our site", ourRole: "{g} role in our Discord", theirRole: "Role in their Discord", guest: "guest",
    guild: "Their server id", gRole: "Role id",
    ref: "Referents", refAdd: "+ Add", refPick: "Search who has the {g} role…", refNone: "Nobody in our server has this role.", pickBtn: "Pick",
    refCan: "What a referent can do", refList: ["Everything a guest does", "Add our bot to their server and choose the channels it posts to", "Propose a joint event (a draft our editors publish)", "Edit the events they collaborate on"], refNo: "Publish 527th events alone, see modules, Hangar, Intel",
    b: "Their events here", from: "Where we read them", feed: "Channel of their Discord where their bot posts", feedOk: "events read", last: "Last read", none: "No events read yet (updated every 10 minutes).",
    bD: "We only take title, date, time and link. Sign-ups and details stay with them: the click opens their event (DKS, Discord or whatever link is there).", ally: "ALLIES",
    c: "Our events at theirs", cD: "The bot posts the same announcement we see in the channels below. Usually the referent adds them; you can do it here too.", unsaved: "Save the group to link their Discord.",
    generic: "Generic role for allies without a group: they come in as guests, no events of their own and no referents.",
    save: "Save", saved: "Saved", err: "Not saved: check the ids.", dirty: "Unsaved changes",
  },
};

const dbox = (iso: string, lang: string) => {
  const d = new Date(iso), loc = lang === "en" ? "en-GB" : "it-IT";
  return { wd: d.toLocaleDateString(loc, { weekday: "short" }).replace(".", "").toUpperCase(), day: d.getDate(), time: d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" }) };
};
const host = (u: string) => (/discord\.com/.test(u) ? "Discord" : /dks|digitalkneeboard/i.test(u) ? "DKS" : (() => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return "Link"; } })());

export function AdminAllies({ lang }: { lang: string }) {
  const L = lang === "en" ? "en" : "it";
  const t = TX[L], lt = LX[L];
  const [list, setList] = useState<AdminRow[] | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const [open, setOpen] = useState<string>("");
  const [state, setState] = useState<"" | "busy" | "ok" | "err">("");
  const [drag, setDrag] = useState<number | null>(null);
  const [pick, setPick] = useState(false);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [newRole, setNewRole] = useState("");
  const [links, setLinks] = useState<{ g: Links; invite: string | null } | null>(null);
  const load = () => fetch("/api/zone/admin/allies", { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => { setList(j.list); setSaved(j.list.map((a: Ally) => a.role)); setOpen((o) => o || j.list[0]?.role || ""); }).catch(() => setState("err"));
  const loadLinks = (role: string) => fetch(`/api/zone/ally?role=${role}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => setLinks(j?.groups?.[0] ? { g: j.groups[0], invite: j.invite } : null)).catch(() => setLinks(null));
  useEffect(() => { load(); }, []);
  useEffect(() => { setLinks(null); setPick(false); setQ(""); if (open && saved.includes(open)) loadLinks(open); }, [open, saved.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list) return <p className="meta">{state === "err" ? t.err : "…"}</p>;
  const change = (role: string, p: Partial<AdminRow>) => { setList(list.map((a) => (a.role === role ? { ...a, ...p } : a))); setState(""); };
  const named = list.filter((a) => !a.generic), gen = list.filter((a) => a.generic);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= named.length || from === to) return;
    const l = [...named]; const [x] = l.splice(from, 1); l.splice(to, 0, x);
    setList([...l, ...gen]); setState("");
  };
  const save = async () => {
    setState("busy");
    const r = await fetch("/api/zone/admin/allies", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ list: list.map(({ people: _p, feedInfo: _f, events: _e, ...a }) => a) }) }).catch(() => null);
    setState(r?.ok ? "ok" : "err");
    if (r?.ok) load();
  };
  const add = () => {
    if (!ID.test(newRole) || list.some((a) => a.role === newRole)) return;
    setList([...named, { role: newRole, name: "", short: "", referents: [], people: [], feedInfo: null, events: [] }, ...gen]);
    setOpen(newRole); setNewRole(""); setAdding(false); setState("");
  };
  const g = list.find((a) => a.role === open);
  const gname = g ? g.name || g.role : "";
  const theirOn = !!g && (g.guild !== undefined || g.guildRole !== undefined);
  return (
    <div className="al">
      <p className="lead">{t.lead}</p>
      <div className="al-card al-order">
        <span className="al-d">{t.order}</span>
        <ol>
          {named.map((a, i) => (
            <li key={a.role} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag != null) move(drag, i); setDrag(null); }}
              className={`al-pill${open === a.role ? " on" : ""}`} style={a.color && open !== a.role ? { borderColor: a.color } : undefined}>
              <button type="button" onClick={() => setOpen(a.role)} onKeyDown={(e) => { if (e.altKey && e.key === "ArrowLeft") move(i, i - 1); if (e.altKey && e.key === "ArrowRight") move(i, i + 1); }}>
                <span className="grip" aria-hidden>⠿</span> {i + 1} · {a.name || a.role}
              </button>
            </li>
          ))}
          {gen.map((a) => <li key={a.role} className={`al-pill gen${open === a.role ? " on" : ""}`}><button type="button" onClick={() => setOpen(a.role)}>{a.name}</button></li>)}
        </ol>
        {adding
          ? <span className="al-in sm"><input value={newRole} autoFocus inputMode="numeric" placeholder={t.newRole} onChange={(e) => setNewRole(e.target.value.trim())} onKeyDown={(e) => e.key === "Enter" && add()} /><button type="button" className="al-b" disabled={!ID.test(newRole)} onClick={add}>{t.addGo}</button></span>
          : <button type="button" className="al-b" onClick={() => setAdding(true)}>{t.add}</button>}
      </div>

      {g && <>
        <div className="al-head">
          <h3 className="disp">{gname}</h3>
          <label>{t.name}<input value={g.name} onChange={(e) => change(g.role, { name: e.target.value })} /></label>
          <label className="sm">{t.short}<input value={g.short} maxLength={8} onChange={(e) => change(g.role, { short: e.target.value })} /></label>
          <div className="al-col"><span>{t.color}</span><input type="color" aria-label={t.color} value={g.color ?? "#3fb56a"} onChange={(e) => change(g.role, { color: e.target.value })} /></div>
          {!g.generic && <button type="button" className="al-b ghost" onClick={() => { setList(list.filter((a) => a.role !== g.role)); setOpen(""); setState(""); }}>{t.remove}</button>}
        </div>

        {g.generic ? <p className="al-d">{t.generic}</p> : <div className="al-cols">
          <section className="al-card">
            <h3 className="al-h">A · {t.a}</h3>
            <p className="al-sw"><span className="al-tog on" aria-hidden /> <span>{t.ourRole.split("{g}")[0]}<b>{gname}</b>{t.ourRole.split("{g}")[1]} → {t.guest}</span></p>
            <p className="al-sw">
              <button type="button" role="switch" aria-checked={theirOn} className={`al-tog${theirOn ? " on" : ""}`} onClick={() => change(g.role, theirOn ? { guild: undefined, guildRole: undefined } : { guild: "", guildRole: "" })} />
              <span>{t.theirRole} → {t.guest}</span>
            </p>
            {theirOn && <div className="al-two">
              <label>{t.guild}<input value={g.guild ?? ""} inputMode="numeric" onChange={(e) => change(g.role, { guild: e.target.value.trim() })} /></label>
              <label>{t.gRole}<input value={g.guildRole ?? ""} inputMode="numeric" onChange={(e) => change(g.role, { guildRole: e.target.value.trim() })} /></label>
            </div>}
            <p className="al-lab">{t.ref}</p>
            <div className="al-refs">
              {g.referents.map((id) => <span key={id} className="al-pill on">{g.names?.[id] ?? g.people.find((p) => p.id === id)?.name ?? id}<button type="button" aria-label="×" onClick={() => change(g.role, { referents: g.referents.filter((x) => x !== id) })}>✕</button></span>)}
              <button type="button" className="al-pill add" onClick={() => setPick(!pick)}>{t.refAdd}</button>
            </div>
            {pick && <div className="al-pop">
              <input value={q} autoFocus placeholder={`🔍 ${t.refPick.replace("{g}", gname)}`} onChange={(e) => setQ(e.target.value)} />
              {!g.people.length && <p className="al-d">{t.refNone}</p>}
              <ul>{g.people.filter((p) => !g.referents.includes(p.id) && (!q || p.name.toLowerCase().includes(q.toLowerCase()))).slice(0, 8).map((p) => (
                <li key={p.id}><Av name={p.name} /><span>{p.name}</span><button type="button" className="al-b" onClick={() => { change(g.role, { referents: [...g.referents, p.id], names: { ...(g.names ?? {}), [p.id]: p.name } }); setPick(false); setQ(""); }}>{t.pickBtn}</button></li>
              ))}</ul>
            </div>}
            <p className="al-lab">{t.refCan}</p>
            <ul className="al-perm">{t.refList.map((x) => <li key={x}><span className="al-ok">✓</span>{x}</li>)}<li><span className="al-no">✕</span>{t.refNo}</li></ul>
          </section>

          <section className="al-card">
            <h3 className="al-h">B · {t.b}</h3>
            <p className="al-lab">{t.from}</p>
            <p className="al-d">{t.feed}</p>
            <div className="al-in">
              <input value={g.feed ?? ""} inputMode="numeric" placeholder="1179044213560832099" onChange={(e) => change(g.role, { feed: e.target.value.trim() || undefined, feedInfo: null })} />
              {g.feedInfo && <span className="al-ok al-tail">{g.feedInfo.guildName} › {g.feedInfo.categoryName ? `${g.feedInfo.categoryName} › ` : ""}<b>#{g.feedInfo.name}</b> · {g.events.length} {t.feedOk}</span>}
            </div>
            <p className="al-lab">{t.last}</p>
            {!g.events.length ? <p className="al-d">{t.none}</p> : <ul className="al-ev">{g.events.slice(0, 5).map((e) => { const d = dbox(e.start, lang); return (
              <li key={e.id}>
                <span className="al-date"><small>{d.wd}</small><b>{d.day}</b></span>
                <span><b>{e.title}</b> <span className="al-tag">{t.ally}</span><small>{d.time}</small></span>
                <a className="al-b" href={e.url} target="_blank" rel="noreferrer">{host(e.url)} ↗</a>
              </li>); })}</ul>}
            <p className="al-d">{t.bD}</p>

            <h3 className="al-h">C · {t.c}</h3>
            {!saved.includes(g.role) ? <p className="al-d">{t.unsaved}</p> : !links ? <p className="al-d">…</p> : <>
              <p className="al-d">{t.cD}</p>
              <p className="al-lab">{lt.s1A}</p>
              <BotBlock g={links.g} invite={links.invite} t={lt} admin />
              <p className="al-lab">{lt.s2}</p>
              <Channels g={links.g} t={lt} reload={() => loadLinks(g.role)} />
              <p className="al-lab">{lt.s4}</p>
              <CopyCal url={links.g.calendar} t={lt} />
            </>}
          </section>
        </div>}
      </>}

      <div className="al-save">
        <button type="button" className="btn s" disabled={state === "busy"} onClick={save}>{t.save}</button>
        {state === "ok" && <span className="al-ok">✓ {t.saved}</span>}
        {state === "err" && <span className="al-warn">{t.err}</span>}
      </div>
    </div>
  );
}
