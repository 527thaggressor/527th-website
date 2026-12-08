"use client";
// Gruppi alleati (Pannello admin) and "Il mio gruppo" (referents), Tommy 8/12/2026.
// Design: project-files/527th-sito/anteprime/cooperazione-v2/ (tavole 1 e 2).
import { useEffect, useState } from "react";
import type { Ally, AllyEvent } from "@/lib/allies";
import type { DChannel } from "@/lib/discord-channels";

type Person = { id: string; name: string };
type AdminRow = Ally & { people: Person[]; feedInfo: Omit<DChannel, "def"> | null; events: AllyEvent[] };

const TX = {
  it: {
    lead: "Due cose per ogni gruppo: loro usano il nostro sito per iscriversi ai nostri eventi, e i loro eventi compaiono da noi come link, come quelli JATF.",
    order: "Ordine dei gruppi: trascina, o usa le frecce. Chi ha più ruoli mostra il primo della lista; «Alleati» resta sempre per ultimo.",
    add: "+ Aggiungi gruppo", newRole: "ID del ruolo nel nostro Discord", name: "Nome", short: "Sigla", color: "Colore",
    a: "Loro sul nostro sito", ourRole: "Ruolo nel nostro Discord", theirs: "Ruolo nel loro Discord (serve il nostro bot nel loro server)",
    guild: "ID del loro server", gRole: "ID del ruolo", ref: "Referenti", refAdd: "+ Aggiungi", refPick: "Cerca tra chi ha il ruolo",
    refNone: "Nessuno nel nostro server con questo ruolo.", refCan: "Un referente gestisce dal suo pannello «Il mio gruppo» il bot nel loro server, i canali dove postiamo e il canale dei loro eventi. Può proporre eventi congiunti (bozza, la pubblica un nostro editor) e modificare quelli dove è collaboratore. Non è un editor del 527th.",
    b: "I loro eventi da noi", feed: "ID del canale dove posta il loro bot", feedOk: "il bot legge", last: "Ultimi letti", none: "Ancora nessun evento letto (si aggiorna ogni 10 minuti).",
    generic: "Ruolo generico per gli alleati senza un gruppo: niente eventi propri.", save: "Salva", saved: "Salvato", err: "Non salvato: controlla gli ID.", remove: "Togli gruppo", up: "Su", down: "Giù",
  },
  en: {
    lead: "Two things for each group: they use our site to join our events, and their events show here as links, like the JATF ones.",
    order: "Order of the groups: drag, or use the arrows. Someone with several roles shows the first one; “Allies” always stays last.",
    add: "+ Add group", newRole: "Role id in our Discord", name: "Name", short: "Short name", color: "Colour",
    a: "Them on our site", ourRole: "Role in our Discord", theirs: "Role in their Discord (needs our bot in their server)",
    guild: "Their server id", gRole: "Role id", ref: "Referents", refAdd: "+ Add", refPick: "Search who has the role",
    refNone: "Nobody in our server has this role.", refCan: "A referent manages, from their “My group” page, our bot in their server, the channels we post to and the channel of their events. They can propose joint events (a draft our editors publish) and edit the ones they collaborate on. Not a 527th editor.",
    b: "Their events here", feed: "Id of the channel where their bot posts", feedOk: "the bot reads it", last: "Last read", none: "No events read yet (updated every 10 minutes).",
    generic: "Generic role for allies without a group: no events of its own.", save: "Save", saved: "Saved", err: "Not saved: check the ids.", remove: "Remove group", up: "Up", down: "Down",
  },
};

const day = (iso: string, lang: string) => new Date(iso).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function AdminAllies({ lang }: { lang: string }) {
  const t = TX[lang === "en" ? "en" : "it"];
  const [list, setList] = useState<AdminRow[] | null>(null);
  const [open, setOpen] = useState<string>("");
  const [state, setState] = useState<"" | "busy" | "ok" | "err">("");
  const [drag, setDrag] = useState<number | null>(null);
  const [pick, setPick] = useState("");
  const [q, setQ] = useState("");
  const [newRole, setNewRole] = useState("");
  const load = () => fetch("/api/zone/admin/allies", { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => { setList(j.list); setOpen((o) => o || j.list[0]?.role || ""); }).catch(() => setState("err"));
  useEffect(() => { load(); }, []);
  if (!list) return <p className="meta">{state === "err" ? t.err : "…"}</p>;
  const change = (role: string, p: Partial<AdminRow>) => { setList(list.map((a) => (a.role === role ? { ...a, ...p } : a))); setState(""); };
  const move = (from: number, to: number) => {
    const named = list.filter((a) => !a.generic), gen = list.filter((a) => a.generic);
    if (to < 0 || to >= named.length) return;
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
    if (!/^\d{15,21}$/.test(newRole) || list.some((a) => a.role === newRole)) return;
    const gen = list.filter((a) => a.generic);
    setList([...list.filter((a) => !a.generic), { role: newRole, name: "", short: "", referents: [], people: [], feedInfo: null, events: [] }, ...gen]);
    setOpen(newRole); setNewRole("");
  };
  const named = list.filter((a) => !a.generic);
  const g = list.find((a) => a.role === open);
  return (
    <div className="allies">
      <p className="lead">{t.lead}</p>
      <div className="alorder">
        <p className="meta">{t.order}</p>
        <ol>
          {named.map((a, i) => (
            <li key={a.role} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag != null) move(drag, i); setDrag(null); }}
              className={`chip${open === a.role ? " on" : ""}`} style={a.color ? { borderColor: a.color } : undefined}>
              <span className="grip" aria-hidden>⠿</span>
              <button type="button" onClick={() => setOpen(a.role)}>{i + 1} · {a.name || a.role}</button>
              <button type="button" className="x" aria-label={t.up} disabled={!i} onClick={() => move(i, i - 1)}>↑</button>
              <button type="button" className="x" aria-label={t.down} disabled={i === named.length - 1} onClick={() => move(i, i + 1)}>↓</button>
            </li>
          ))}
          {list.filter((a) => a.generic).map((a) => <li key={a.role} className={`chip gen${open === a.role ? " on" : ""}`}><button type="button" onClick={() => setOpen(a.role)}>{a.name}</button></li>)}
        </ol>
        <span className="oprow"><input value={newRole} placeholder={t.newRole} onChange={(e) => setNewRole(e.target.value.trim())} /><button type="button" className="btn s o" disabled={!/^\d{15,21}$/.test(newRole)} onClick={add}>{t.add}</button></span>
      </div>
      {g && <div className="algroup">
        <div className="opgrid c3">
          <label>{t.name}<input value={g.name} onChange={(e) => change(g.role, { name: e.target.value })} /></label>
          <label>{t.short}<input value={g.short} maxLength={8} onChange={(e) => change(g.role, { short: e.target.value })} /></label>
          <label>{t.color}<input type="color" value={g.color ?? "#3fbf6a"} onChange={(e) => change(g.role, { color: e.target.value })} /></label>
        </div>
        {g.generic ? <p className="meta">{t.generic}</p> : <div className="opgrid c2 alcols">
          <section>
            <h3 className="sec">A · {t.a}</h3>
            <p className="meta">{t.ourRole}: <code>{g.role}</code></p>
            <p className="wlab sm">{t.theirs}</p>
            <div className="opgrid c2">
              <label>{t.guild}<input value={g.guild ?? ""} onChange={(e) => change(g.role, { guild: e.target.value.trim() || undefined })} /></label>
              <label>{t.gRole}<input value={g.guildRole ?? ""} onChange={(e) => change(g.role, { guildRole: e.target.value.trim() || undefined })} /></label>
            </div>
            <p className="wlab sm">{t.ref}</p>
            <div className="wrow">
              {g.referents.map((id) => <span key={id} className="chip on">{g.names?.[id] ?? g.people.find((p) => p.id === id)?.name ?? id} <button type="button" className="x" aria-label="×" onClick={() => change(g.role, { referents: g.referents.filter((x) => x !== id) })}>×</button></span>)}
              <button type="button" className="chip" onClick={() => setPick(pick === g.role ? "" : g.role)}>{t.refAdd}</button>
            </div>
            {pick === g.role && <div className="alpick">
              <input value={q} autoFocus placeholder={`🔍 ${t.refPick} ${g.name}…`} onChange={(e) => setQ(e.target.value)} />
              {!g.people.length && <p className="meta">{t.refNone}</p>}
              <ul>{g.people.filter((p) => !g.referents.includes(p.id) && (!q || p.name.toLowerCase().includes(q.toLowerCase()))).slice(0, 12).map((p) => (
                <li key={p.id}><span>{p.name}</span><button type="button" className="btn s" onClick={() => { change(g.role, { referents: [...g.referents, p.id], names: { ...(g.names ?? {}), [p.id]: p.name } }); setPick(""); setQ(""); }}>{lang === "en" ? "Pick" : "Scegli"}</button></li>
              ))}</ul>
            </div>}
            <p className="meta">{t.refCan}</p>
          </section>
          <section>
            <h3 className="sec">B · {t.b}</h3>
            <label>{t.feed}<input value={g.feed ?? ""} onChange={(e) => change(g.role, { feed: e.target.value.trim() || undefined, feedInfo: null })} /></label>
            {g.feedInfo && <p className="meta ok">✓ {g.feedInfo.guildName} › {g.feedInfo.categoryName ? `${g.feedInfo.categoryName} › ` : ""}#{g.feedInfo.name} · {t.feedOk}</p>}
            <p className="wlab sm">{t.last}</p>
            {!g.events.length && <p className="meta">{t.none}</p>}
            <ul className="alev">{g.events.map((e) => <li key={e.id}><b>{e.title}</b> <span className="meta">{day(e.start, lang)}</span> <a className="btn s o" href={e.url} target="_blank" rel="noreferrer">↗</a></li>)}</ul>
          </section>
        </div>}
        {!g.generic && <button type="button" className="btn s o" onClick={() => { setList(list.filter((a) => a.role !== g.role)); setOpen(""); setState(""); }}>{t.remove}</button>}
      </div>}
      <div className="wrow">
        <button type="button" className="btn s" disabled={state === "busy"} onClick={save}>{t.save}</button>
        {state === "ok" && <span className="meta ok">{t.saved}</span>}
        {state === "err" && <span className="warn">{t.err}</span>}
      </div>
    </div>
  );
}

// ——— Il mio gruppo ———

type Mine = {
  role: string; name: string; short: string; guild: string | null; guildRole: string | null; server: { name: string } | null;
  channels: DChannel[]; feed: { id: string; info: Omit<DChannel, "def"> | null } | null; calendar: string; guests: Person[]; referents: Person[];
};
const MX = {
  it: {
    s1: "Il bot del 527th nel vostro server", inServer: "nel server", notYet: "Non c'è ancora?", invite: "Aggiungi il bot al vostro server", inviteD: "si apre Discord, scegli il server, Autorizza.",
    s2: "Dove posta i nostri eventi", s2D: "Incolla l'ID del canale (su Discord: clic destro sul canale › Copia ID canale). Il sito controlla subito i permessi del bot.", check: "Verifica e aggiungi", ok: "vede · scrive · incorpora link", threads: "crea thread", remove: "Togli",
    missing: "manca", recheck: "Ricontrolla", fix: "dai il permesso al ruolo del bot e premi Ricontrolla",
    s3: "I vostri eventi sul sito del 527th", s3D: "ID del canale dove il vostro bot (DKS, Apollo…) pubblica le missioni. Le mostriamo nel nostro calendario con il link al vostro evento.", reads: "il bot legge",
    role: "Ruolo del vostro server che rende ospiti da noi", roleD: "ID del ruolo (Impostazioni server › Ruoli › clic destro › Copia ID ruolo). Chi lo ha entra nel nostro sito come ospite.", save: "Salva",
    s4: "Il calendario del 527th", s4D: "Gli eventi del 527th aperti al vostro gruppo. Da aggiungere a Google Calendar, al vostro sito o dove volete.", copy: "Copia",
    can: "Cosa può fare un ospite", canList: ["Entrare con Discord", "Iscriversi agli eventi aperti al vostro gruppo (Ci sono, Forse, posto in un volo, riserva)", "Scaricare i file «Per tutti» e della sua coalizione di quegli eventi", "Calendario personale con promemoria e DM del bot", "Fare il debrief del suo volo e dare il voto all'editor"], cant: "Moduli della squadriglia, Hangar, Intel, riunioni, eventi solo 527th",
    guests: "Ospiti del vostro gruppo nel nostro server", ref: "REFERENTE", propose: "+ Proponi un evento congiunto",
    errs: { "not-visible": "Il bot non vede quel canale: è nel vostro server? Ha il permesso di vederlo?", "other-server": "Quel canale è di un altro server.", "bad-id": "ID non valido.", db: "Database non raggiungibile." } as Record<string, string>,
  },
  en: {
    s1: "The 527th bot in your server", inServer: "in the server", notYet: "Not there yet?", invite: "Add the bot to your server", inviteD: "Discord opens: pick the server, Authorize.",
    s2: "Where it posts our events", s2D: "Paste the channel id (on Discord: right click the channel › Copy Channel ID). The site checks the bot's permissions at once.", check: "Check and add", ok: "sees · writes · embeds links", threads: "creates threads", remove: "Remove",
    missing: "missing", recheck: "Check again", fix: "give the permission to the bot's role and press Check again",
    s3: "Your events on the 527th site", s3D: "Id of the channel where your bot (DKS, Apollo…) posts your missions. We show them in our calendar with a link to your event.", reads: "the bot reads it",
    role: "Role of your server that makes guests here", roleD: "Role id (Server settings › Roles › right click › Copy Role ID). Whoever has it gets into our site as a guest.", save: "Save",
    s4: "The 527th calendar", s4D: "The 527th events open to your group. Add it to Google Calendar, your site or wherever you like.", copy: "Copy",
    can: "What a guest can do", canList: ["Sign in with Discord", "Join the events open to your group (Yes, Maybe, a seat in a flight, reserve)", "Download the files “For everyone” and of their coalition for those events", "Personal calendar with reminders and bot DMs", "Write the debrief of their flight and rate the editor"], cant: "Squadron modules, Hangar, Intel, meetings, 527th-only events",
    guests: "Guests of your group in our server", ref: "REFERENT", propose: "+ Propose a joint event",
    errs: { "not-visible": "The bot can't see that channel: is it in your server? May it see the channel?", "other-server": "That channel belongs to another server.", "bad-id": "Not a valid id.", db: "Database unreachable." } as Record<string, string>,
  },
};

export function MyGroup({ lang }: { lang: string }) {
  const t = MX[lang === "en" ? "en" : "it"];
  const [data, setData] = useState<{ groups: Mine[]; invite: string | null } | null | false>(null);
  const [sel, setSel] = useState("");
  const [chId, setChId] = useState("");
  const [msg, setMsg] = useState("");
  const [feed, setFeed] = useState("");
  const [gRole, setGRole] = useState("");
  const load = () => fetch("/api/zone/ally", { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => { setData(j); setSel((s) => s || j.groups[0]?.role || ""); }).catch(() => setData(false));
  useEffect(() => { load(); }, []);
  const g = data ? data.groups.find((x) => x.role === sel) : undefined;
  useEffect(() => { if (g) { setFeed(g.feed?.id ?? ""); setGRole(g.guildRole ?? ""); } }, [g?.role]); // eslint-disable-line react-hooks/exhaustive-deps
  if (data === null) return <p className="meta">…</p>;
  if (data === false || !g) return <p className="meta">{lang === "en" ? "This page is for the referents of an allied group." : "Questa pagina è per i referenti di un gruppo alleato."}</p>;
  const post = async (act: string, id: string) => {
    setMsg("");
    const r = await fetch("/api/zone/ally", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: g.role, act, id }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok) setMsg(t.errs[(j as { error?: string }).error ?? ""] ?? "Errore");
    load();
    return r?.ok;
  };
  const chLine = (c: Omit<DChannel, "def">) => c.ok
    ? <span className="ok">✓ {t.ok}{c.threads ? ` · ${t.threads}` : ""}</span>
    : <span className="warn">✕ {t.missing} {(c.missing ?? []).map((m) => `«${m}»`).join(", ")}<br /><small className="meta">{t.fix}</small></span>;
  return (
    <div className="mygroup">
      {data.groups.length > 1 && <div className="wrow">{data.groups.map((x) => <button type="button" key={x.role} className={`chip${x.role === sel ? " on" : ""}`} onClick={() => setSel(x.role)}>{x.name}</button>)}</div>}
      <div className="opgrid c2 alcols">
        <div className="box">
          <h3 className="sec">1 · {t.s1}</h3>
          {g.server ? <p><b>527th</b> <span className="ok">● {t.inServer} {g.server.name}</span></p> : null}
          {data.invite && <p className="meta">{g.server ? "" : `${t.notYet} `}<a className="btn s" href={data.invite} target="_blank" rel="noreferrer">{t.invite}</a> → {t.inviteD}</p>}
          <h3 className="sec">2 · {t.s2}</h3>
          <p className="meta">{t.s2D}</p>
          <div className="oprow"><input value={chId} inputMode="numeric" placeholder="1179044213560832011" onChange={(e) => setChId(e.target.value.trim())} /><button type="button" className="btn s" disabled={!/^\d{15,21}$/.test(chId)} onClick={async () => { if (await post("channel", chId)) setChId(""); }}>{t.check}</button></div>
          {msg && <p className="warn">{msg}</p>}
          <ul className="alch">{g.channels.map((c) => <li key={c.id}><b>#{c.name}</b> <span className="meta">· {c.categoryName ?? ""}</span> {chLine(c)}
            <span className="wrow"><button type="button" className="btn s o" onClick={() => post("channel", c.id)}>{t.recheck}</button><button type="button" className="btn s o" onClick={() => post("unchannel", c.id)}>{t.remove}</button></span></li>)}</ul>
          <h3 className="sec">3 · {t.s3}</h3>
          <p className="meta">{t.s3D}</p>
          <div className="oprow"><input value={feed} inputMode="numeric" onChange={(e) => setFeed(e.target.value.trim())} /><button type="button" className="btn s" onClick={() => post("feed", feed)}>{t.save}</button></div>
          {g.feed?.info && <p className="meta ok">✓ #{g.feed.info.name} · {t.reads}</p>}
          <p className="wlab sm">{t.role}</p>
          <p className="meta">{t.roleD}</p>
          <div className="oprow"><input value={gRole} inputMode="numeric" onChange={(e) => setGRole(e.target.value.trim())} /><button type="button" className="btn s" onClick={() => post("guildRole", gRole)}>{t.save}</button></div>
          <h3 className="sec">4 · {t.s4}</h3>
          <code className="cal">{g.calendar}</code>
          <p className="meta">{t.s4D} <button type="button" className="btn s o" onClick={() => navigator.clipboard?.writeText(g.calendar)}>{t.copy}</button></p>
        </div>
        <div>
          <div className="box">
            <h3 className="sec">{t.can}</h3>
            <ul className="perm">{t.canList.map((x) => <li key={x}><span className="ok">✓</span> {x}</li>)}<li><span className="warn">✕</span> {t.cant}</li></ul>
          </div>
          <div className="box">
            <h3 className="sec">{t.guests} · {g.guests.length}</h3>
            <ul className="alguests">
              {g.referents.filter((r) => !g.guests.some((x) => x.id === r.id)).map((r) => <li key={r.id}>{r.name} <span className="lbl g">{t.ref}</span></li>)}
              {g.guests.map((p) => <li key={p.id}>{p.name}{g.referents.some((r) => r.id === p.id) && <span className="lbl g">{t.ref}</span>}</li>)}
            </ul>
            <a className="btn s o" href={`/${lang}/zona/nuovo-evento`}>{t.propose}</a>
          </div>
        </div>
      </div>
    </div>
  );
}
