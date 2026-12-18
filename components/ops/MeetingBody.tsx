"use client";
// Riunione (design 6/12/2026): place only for Aggressors and invited guests, agenda
// with members' proposals, documents; then the LIVE panel from the start until it's
// closed (editor, officers, warrants; by itself after 6 h): agenda with the current
// point and its timer, polls (secret or open), ideas voted 👍 / – / 👎, the queue to
// speak, who's in the voice channel, decisions and actions, notes. What's written
// live is the minutes: nothing to rewrite afterwards.
import { DropPick } from "@/components/DropPick";
import { HANGAR_FOLDER_URL } from "@/lib/drive-links";
import { useEffect, useState } from "react";
import { useHdr } from "./useHdr";
import type { SquadEvent } from "@/lib/data";
import type { Lang } from "@/lib/i18n";
import { meetingFolder, type EvFile, type AgendaItem } from "@/lib/ops";
import { useMe, useLogin } from "../Zone";
import { uploadFile } from "./upload";

type Poll = { id: string; q: string; options: string[]; secret: boolean; show: "close" | "now"; open: boolean; decision?: string; mine?: number; total: number; tally: number[] | null; voters: string[][] | null };
type Idea = { id: string; text: string; byName: string; to?: string; up: number; mid: number; down: number; mine?: number };
type Data = { see: boolean; editor: boolean; place: { kind: string; channel?: string; address?: string; maps?: string; url?: string } | null; invite?: string;
  live: { startedAt: string; current?: string; pointAt?: string; closedAt?: string; closedBy?: string } | null;
  proposals: { id: string; owner: string; text: string; byName: string; state: string }[]; polls: Poll[]; ideas: Idea[]; hands: { id: string; name: string; mine: boolean }[];
  decisions: { id: string; text: string }[]; actions: { id: string; what: string; who: string; due?: string; done: boolean }[]; notes: string; present: string[]; docs: EvFile[] };
const TX = {
  it: {
    where: "Dove", sitroom: "Situation Room", join: "Entra nel canale", maps: "Apri in Google Maps", hiddenPlace: "Il luogo lo vedono solo gli Aggressor e chi ha il link d'invito.", invite: "Link d'invito", copy: "Copia", copied: "Copiato",
    presence: { free: "Presenza libera", important: "Presenza importante", mandatory: "Presenza obbligatoria" } as Record<string, string>, rsvp: ["Ci sono", "Forse", "Non ci sono"],
    agenda: "Ordine del giorno", proposed: "Proposto da", propose: "Proponi un punto", proposeD: "Fino a un'ora prima: lo accetta l'editor o un admin.", send: "Proponi", accept: "Accetta", reject: "Scarta", pending: "In attesa", min: "min",
    docs: "Documenti", addDoc: "Carica un documento", start: "Inizia la riunione", live: "LIVE", started: "iniziata alle", close: "Chiudi riunione", closeQ: "Chiudi la riunione? Il pannello diventa il verbale.",
    now: "Punto in corso", next: "Punto successivo", polls: "Sondaggi", newPoll: "Nuovo sondaggio", question: "Domanda", options: "Opzioni (una per riga)", secret: "Voto segreto", showNow: "Risultati subito", create: "Crea", votes: "voti", closePoll: "Chiudi il sondaggio", decide: "Segna come decisione", results: "I risultati si vedono alla chiusura.",
    ideas: "Idee", ideaHint: "Proponi un'idea…", toAgenda: "Nei punti", toNext: "Prossima riunione", inAgenda: "→ nei punti", inNext: "→ prossima riunione",
    hands: "Chiedo la parola", raise: "✋ Chiedo la parola", lower: "Abbassa la mano", give: "Dai la parola", nobody: "Nessuno in coda.",
    present: "Presenti", presentD: "Dal canale vocale della riunione.", decisions: "Decisioni", addDecision: "Aggiungi decisione", actions: "Azioni", what: "Cosa", who: "Chi", due: "Entro", add: "Aggiungi", notes: "Appunti", saveNotes: "Salva appunti", saved: "Salvato",
    minutes: "Verbale", closedAt: "chiusa alle", closedBy: "da", timeout: "chiusa da sola dopo 6 ore", login: "Accedi con Discord",
  },
  en: {
    where: "Where", sitroom: "Situation Room", join: "Join the channel", maps: "Open in Google Maps", hiddenPlace: "Only Aggressors and people with the invite link see the place.", invite: "Invite link", copy: "Copy", copied: "Copied",
    presence: { free: "Open attendance", important: "Attendance important", mandatory: "Attendance mandatory" } as Record<string, string>, rsvp: ["Attending", "Maybe", "Not attending"],
    agenda: "Agenda", proposed: "Proposed by", propose: "Propose a point", proposeD: "Up to an hour before: the editor or an admin accepts it.", send: "Propose", accept: "Accept", reject: "Drop", pending: "Pending", min: "min",
    docs: "Documents", addDoc: "Upload a document", start: "Start the meeting", live: "LIVE", started: "started at", close: "Close meeting", closeQ: "Close the meeting? The panel becomes the minutes.",
    now: "Current point", next: "Next point", polls: "Polls", newPoll: "New poll", question: "Question", options: "Options (one per line)", secret: "Secret ballot", showNow: "Results right away", create: "Create", votes: "votes", closePoll: "Close the poll", decide: "Mark as decision", results: "Results show when it closes.",
    ideas: "Ideas", ideaHint: "Propose an idea…", toAgenda: "Into the agenda", toNext: "Next meeting", inAgenda: "→ agenda", inNext: "→ next meeting",
    hands: "Asking to speak", raise: "✋ Ask to speak", lower: "Lower hand", give: "Give the floor", nobody: "Nobody waiting.",
    present: "Present", presentD: "From the meeting's voice channel.", decisions: "Decisions", addDecision: "Add decision", actions: "Actions", what: "What", who: "Who", due: "By", add: "Add", notes: "Notes", saveNotes: "Save notes", saved: "Saved",
    minutes: "Minutes", closedAt: "closed at", closedBy: "by", timeout: "closed by itself after 6 hours", login: "Sign in with Discord",
  },
};
const hm = (iso: string) => new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
function Timer({ from }: { from: string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((now - Date.parse(from)) / 1000));
  return <span className="mtimer">{Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:` : ""}{String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:{String(s % 60).padStart(2, "0")}</span>;
}

export function MeetingBody({ ev, lang }: { ev: SquadEvent; lang: Lang }) {
  useHdr();
  const L = TX[lang];
  const mt = ev.op!.meeting!;
  const me = useMe();
  const login = useLogin();
  const [d, setD] = useState<Data | null>(null);
  const [rsvp, setRsvp] = useState<{ mine?: string; counts: number[] }>({ counts: [0, 0, 0] });
  const [text, setText] = useState({ prop: "", idea: "", dec: "", q: "", opts: "", what: "", who: "", due: "", notes: "" });
  const [poll, setPoll] = useState({ open: false, secret: true, now: false });
  const [copied, setCopied] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const q = typeof location !== "undefined" ? new URLSearchParams(location.search).get("invito") : null;
  const load = () => fetch(`/api/zone/meeting?event=${encodeURIComponent(ev.id)}${q ? `&invito=${encodeURIComponent(q)}` : ""}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j: Data | null) => { if (j) { setD(j); setText((t) => (t.notes || !j.notes ? t : { ...t, notes: j.notes })); } }).catch(() => {});
  const loadRsvp = () => fetch(`/api/zone/signup?op=1&event=${encodeURIComponent(ev.id)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setRsvp({ mine: j.rows.find((r: { id: string }) => r.id === me?.id)?.rsvp, counts: ["yes", "maybe", "no"].map((k) => j.rows.filter((r: { rsvp: string }) => r.rsvp === k).length) })).catch(() => {});
  useEffect(() => { load(); if (me) loadRsvp(); }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = !!d?.live && !d.live.closedAt;
  useEffect(() => { if (!live) return; const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 5000); return () => clearInterval(t); }, [live]);   // only while the page is in view (Vercel Active CPU, 18/12/2026) // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (body: Record<string, unknown>) => { await fetch("/api/zone/meeting", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id, ...body }) }); load(); };
  const answer = async (k: string) => { await fetch("/api/zone/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id, act: "rsvp", rsvp: k }) }); loadRsvp(); };
  const agenda: AgendaItem[] = [...mt.agenda.filter((a) => a.state !== "proposed" && a.state !== "rejected"), ...(d?.proposals ?? []).filter((p) => p.state === "ok").map((p) => ({ id: p.id, text: p.text, by: p.byName, state: "ok" as const }))];
  const cur = d?.live?.current ?? agenda[0]?.id;
  const curIdx = agenda.findIndex((a) => a.id === cur);
  const addDoc = async (list: FileList | null) => {
    if (!list) return;
    for (const f of [...list]) { try { const path = await uploadFile(meetingFolder(ev.title, ev.date), f); await act({ act: "doc", file: { name: f.name, path, size: f.size } }); } catch { /* shown by the empty list */ } }
  };
  const docs = [...ev.op!.files, ...(d?.docs ?? [])];
  // 527th Discord server (DISCORD_GUILD_ID).
  const discordUrl = d?.place?.kind === "discord" && d.place.channel ? `https://discord.com/channels/978780170620108801/${d.place.channel}` : undefined;

  const pollBox = (p: Poll) => (
    <div key={p.id} className={`mpoll${p.open ? "" : " closed"}`}>
      <b>{p.q}</b> <small className="meta">{p.secret ? "🔒" : "👁"} · {p.total} {L.votes}</small>
      {p.options.map((o, i) => {
        const n = p.tally?.[i] ?? 0, pct = p.tally && p.total ? Math.round((100 * n) / p.total) : 0;
        return <button type="button" key={i} className={`mopt${p.mine === i ? " on" : ""}`} disabled={!p.open || !live} onClick={() => act({ act: "vote", id: p.id, o: i })}>
          <span className="bar" style={{ width: `${pct}%` }} /><span className="ot">{o}</span>{p.tally && <span className="on2">{n}</span>}
          {p.voters?.[i]?.length ? <small className="vv">{p.voters[i].join(", ")}</small> : null}
        </button>;
      })}
      {!p.tally && <p className="meta">{L.results}</p>}
      {p.decision && <p className="mdec">✔ {p.decision}</p>}
      {d?.editor && <div className="wrow">{p.open && <button type="button" className="btn s o" onClick={() => act({ act: "poll-close", id: p.id })}>{L.closePoll}</button>}
        {!p.decision && p.tally && <button type="button" className="btn s o" onClick={() => { const best = p.tally!.indexOf(Math.max(...p.tally!)); act({ act: "poll-decide", id: p.id, text: `${p.q} → ${p.options[best]}` }); }}>{L.decide}</button>}</div>}
    </div>
  );

  if (!d) return null;
  const closed = !!d.live?.closedAt;
  const panel = live || closed;
  return (
    <div className="meeting">
      {live && (
        <div className="livebar">
          <span className="dotlive">● {L.live}</span><span>{L.started} <b>{hm(d.live!.startedAt)}</b> · <Timer from={d.live!.startedAt} /></span>
          {discordUrl && <a className="btn s" href={discordUrl} target="_blank" rel="noopener noreferrer">🔊 {L.join}</a>}
          {d.editor && <button type="button" className="btn s o" onClick={() => confirm(L.closeQ) && act({ act: "close" })}>{L.close}</button>}
        </div>
      )}
      {closed && <div className="livebar done"><b>{L.minutes}</b><span>{L.started} {hm(d.live!.startedAt)} · {L.closedAt} {hm(d.live!.closedAt!)}{d.live!.closedBy === "timeout" ? ` · ${L.timeout}` : d.live!.closedBy ? ` ${L.closedBy} ${d.live!.closedBy}` : ""}</span></div>}

      <div className="mgrid">
        <div className="mcol">
          <section className="mbox">
            <p className="wlab">{L.where}</p>
            {d.place ? <>
              {d.place.kind === "discord" && <p>🔊 <b>{L.sitroom}</b> {discordUrl && <a className="btn s o" href={discordUrl} target="_blank" rel="noopener noreferrer">{L.join}</a>}</p>}
              {d.place.kind === "dinner" && <p>🍝 <b>{d.place.address}</b> {d.place.maps && <a className="btn s o" href={d.place.maps} target="_blank" rel="noopener noreferrer">{L.maps}</a>}</p>}
              {d.place.kind === "link" && d.place.url && <p><a href={d.place.url} target="_blank" rel="noopener noreferrer">{d.place.url}</a></p>}
            </> : <p className="meta">🔒 {L.hiddenPlace}</p>}
            <p><span className={`tag pres-${mt.presence}`}>{L.presence[mt.presence]}</span></p>
            {d.invite && <p className="meta">{L.invite}: <button type="button" className="btn s o" onClick={() => { navigator.clipboard.writeText(location.origin + d.invite!); setCopied(true); }}>{copied ? L.copied : L.copy}</button></p>}
            {!panel && <div className="oprsvp">{(["yes", "maybe", "no"] as const).map((k, i) => <button type="button" key={k} className={`${k}${rsvp.mine === k ? " on" : ""}`} disabled={!me} onClick={() => answer(k)}>{L.rsvp[i]} <b>{rsvp.counts[i]}</b></button>)}
              {me === null && <button type="button" className="btn s" onClick={() => login(`/${lang}/operazioni/${ev.id}`)}>{L.login}</button>}</div>}
          </section>

          <section className="mbox">
            <p className="wlab">{L.agenda}</p>
            <ol className="magenda">{agenda.map((a, i) => (
              <li key={a.id} className={panel && a.id === cur && live ? "cur" : panel && curIdx > i ? "past" : ""}>
                <span>{a.text}{a.by && <small className="meta"> · {a.by}</small>}{a.min ? <small className="meta"> · {a.min} {L.min}</small> : null}</span>
                {live && a.id === cur && d.live?.pointAt && <Timer from={d.live.pointAt} />}
              </li>
            ))}</ol>
            {live && d.editor && curIdx < agenda.length - 1 && <button type="button" className="btn s" onClick={() => act({ act: "point", current: agenda[curIdx + 1].id })}>{L.next} →</button>}
            {!panel && d.editor && <button type="button" className="btn s" onClick={() => act({ act: "start", current: agenda[0]?.id })}>▶ {L.start}</button>}
            {d.proposals.filter((p) => p.state !== "ok").map((p) => (
              <div key={p.id} className="mprop"><span>{p.text} <small className="meta">· {L.proposed} {p.byName}</small></span>
                {d.editor ? p.state === "proposed" && <span className="wrow"><button type="button" className="btn s" onClick={() => act({ act: "proposal", id: p.id, state: "ok" })}>{L.accept}</button><button type="button" className="btn s o" onClick={() => act({ act: "proposal", id: p.id, state: "no" })}>{L.reject}</button></span> : <small className="tag">{L.pending}</small>}</div>
            ))}
            {!panel && mt.proposals && d.see && Date.now() < Date.parse(ev.date) - 3600_000 && <div className="opmod">
              <input value={text.prop} placeholder={L.propose} onChange={(e) => setText({ ...text, prop: e.target.value })} />
              <button type="button" className="btn s o" disabled={!text.prop.trim()} onClick={() => { act({ act: "propose", text: text.prop }); setText({ ...text, prop: "" }); }}>{L.send}</button>
            </div>}
            {!panel && mt.proposals && <p className="meta">{L.proposeD}</p>}
          </section>

          {panel && <section className="mbox">
            <p className="wlab">{L.polls}</p>
            {d.polls.map(pollBox)}
            {live && d.editor && (poll.open ? <div className="mnewpoll">
              <input value={text.q} placeholder={L.question} onChange={(e) => setText({ ...text, q: e.target.value })} />
              <textarea rows={3} value={text.opts} placeholder={L.options} onChange={(e) => setText({ ...text, opts: e.target.value })} />
              <span className="wrow"><label className="wopt"><input type="checkbox" checked={poll.secret} onChange={(e) => setPoll({ ...poll, secret: e.target.checked })} /> {L.secret}</label>
                <label className="wopt"><input type="checkbox" checked={poll.now} onChange={(e) => setPoll({ ...poll, now: e.target.checked })} /> {L.showNow}</label>
                <button type="button" className="btn s" onClick={() => { act({ act: "poll", q: text.q, options: text.opts.split("\n"), secret: poll.secret, show: poll.now ? "now" : "close" }); setText({ ...text, q: "", opts: "" }); setPoll({ ...poll, open: false }); }}>{L.create}</button></span>
            </div> : <button type="button" className="btn s o" onClick={() => setPoll({ ...poll, open: true })}>+ {L.newPoll}</button>)}
          </section>}

          {panel && <section className="mbox">
            <p className="wlab">{L.decisions}</p>
            <ul className="mlist">{d.decisions.map((x) => <li key={x.id}>✔ {x.text}</li>)}</ul>
            {live && d.editor && <div className="opmod"><input value={text.dec} placeholder={L.addDecision} onChange={(e) => setText({ ...text, dec: e.target.value })} /><button type="button" className="btn s o" onClick={() => { act({ act: "decision", text: text.dec }); setText({ ...text, dec: "" }); }}>+</button></div>}
            <p className="wlab">{L.actions}</p>
            <table className="kp"><thead><tr><th>{L.what}</th><th>{L.who}</th><th>{L.due}</th><th /></tr></thead><tbody>
              {d.actions.map((a) => <tr key={a.id} className={a.done ? "done" : ""}><td>{a.what}</td><td>{a.who}</td><td>{a.due ?? "—"}</td><td><button type="button" className="x" disabled={!d.editor} onClick={() => act({ act: "action-done", id: a.id })}>{a.done ? "☑" : "☐"}</button></td></tr>)}
            </tbody></table>
            {live && d.editor && <div className="opmod"><input value={text.what} placeholder={L.what} onChange={(e) => setText({ ...text, what: e.target.value })} /><input value={text.who} placeholder={L.who} onChange={(e) => setText({ ...text, who: e.target.value })} /><input type="date" value={text.due} onChange={(e) => setText({ ...text, due: e.target.value })} />
              <button type="button" className="btn s o" onClick={() => { act({ act: "action", what: text.what, who: text.who, due: text.due }); setText({ ...text, what: "", who: "", due: "" }); }}>{L.add}</button></div>}
          </section>}
        </div>

        <div className="mcol side">
          {panel && <section className="mbox">
            <p className="wlab">{L.present} ({d.present.length})</p>
            <p className="meta">{L.presentD}</p>
            <div className="mpeople">{d.present.map((n) => <span key={n} className="chip">{n}</span>)}</div>
          </section>}
          {live && <section className="mbox">
            <p className="wlab">{L.hands}</p>
            {d.hands.length ? <ol className="mlist">{d.hands.map((h) => <li key={h.id}>{h.name}</li>)}</ol> : <p className="meta">{L.nobody}</p>}
            <span className="wrow"><button type="button" className="btn s o" onClick={() => act({ act: "hand" })}>{d.hands.some((h) => h.mine) ? L.lower : L.raise}</button>
              {d.editor && d.hands.length > 0 && <button type="button" className="btn s" onClick={() => act({ act: "hand-next" })}>{L.give}</button>}</span>
          </section>}
          {panel && <section className="mbox">
            <p className="wlab">{L.ideas}</p>
            {d.ideas.map((i) => (
              <div key={i.id} className="midea">
                <span>{i.text} <small className="meta">· {i.byName}</small>{i.to && <small className="tag">{i.to === "agenda" ? L.inAgenda : L.inNext}</small>}</span>
                <span className="mvote">{([[1, "👍", i.up], [0, "–", i.mid], [-1, "👎", i.down]] as const).map(([v, s, n]) => <button type="button" key={v} className={i.mine === v ? "on" : ""} disabled={!live} onClick={() => act({ act: "ideavote", id: i.id, v })}>{s} {n}</button>)}</span>
                {d.editor && !i.to && live && <span className="wrow"><button type="button" className="btn s o" onClick={() => act({ act: "idea-move", id: i.id, to: "agenda" })}>{L.toAgenda}</button><button type="button" className="btn s o" onClick={() => act({ act: "idea-move", id: i.id, to: "next" })}>{L.toNext}</button></span>}
              </div>
            ))}
            {live && <div className="opmod"><input value={text.idea} placeholder={L.ideaHint} onChange={(e) => setText({ ...text, idea: e.target.value })} /><button type="button" className="btn s o" disabled={!text.idea.trim()} onClick={() => { act({ act: "idea", text: text.idea }); setText({ ...text, idea: "" }); }}>+</button></div>}
          </section>}
          {panel && (d.editor || d.notes) && <section className="mbox">
            <p className="wlab">{L.notes}</p>
            {d.editor && live ? <><textarea rows={8} value={text.notes} onChange={(e) => { setText({ ...text, notes: e.target.value }); setNotesSaved(false); }} />
              <button type="button" className="btn s o" onClick={() => { act({ act: "notes", text: text.notes }); setNotesSaved(true); }}>{notesSaved ? L.saved : L.saveNotes}</button></> : <p className="pre">{d.notes}</p>}
          </section>}
          <section className="mbox">
            <p className="wlab">{L.docs}</p>
            <div className="ftiles one">{docs.map((f) => <a key={f.id} className="ftile" href={`/api/events/${ev.id}/file?f=${encodeURIComponent(f.id)}`}><span className="fi">📄</span><span className="fn">{f.name}</span></a>)}</div>
            {/* Uploads through the site: officers and warrants only (Tommy, 17/12/2026: Vercel's free traffic). */}
            {me && d.see && (["officer", "warrant"].includes(me.level) ? <DropPick lang={lang} label={L.addDoc} multiple onFiles={(fs) => addDoc(fs)} />
              : <p className="meta">{lang === "en" ? "Upload the documents to the Hangar folder on Google Drive." : "Carica i documenti nella cartella dell'Hangar su Google Drive."} <a className="btn s o" href={HANGAR_FOLDER_URL} target="_blank" rel="noopener noreferrer">{lang === "en" ? "Open the folder on Google Drive" : "Apri la cartella su Google Drive"} ↗</a></p>)}
          </section>
        </div>
      </div>
    </div>
  );
}
