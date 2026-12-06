"use client";
// Pagina evento v2: files first (tiles for everyone, then a tab per coalition;
// the other coalition's tab is a CLASSIFIED folder until the mission ends), then
// the flights, Blue on the left and Red on the right, with sign-up, reserves and
// dynamic flights. Signed-out visitors see the same board without buttons.
import { useEffect, useMemo, useState } from "react";
import type { SquadEvent } from "@/lib/data";
import type { Lang } from "@/lib/i18n";
import { opsT } from "@/lib/ops-text";
import { COAL_COLORS, endsAt, canOpen, ownsAircraft, seats, seatLabel, taskText, flightName, type Coal, type EvFile, type OpFlight, type Vis } from "@/lib/ops";
import { liveHolds, supportKey, type OpState } from "@/lib/op-signup";
import { dcsDefaults } from "@/lib/callsigns";
import { useMe, useLogin } from "../Zone";
import { CallsignMenu } from "./CallsignMenu";
import { TaskPicker } from "./TaskPicker";

const TX = {
  it: {
    files: "File della missione", forAll: "Per tutti", only: "Solo coalizione {c}", classified: "CLASSIFIED", soloBand: "CLASSIFIED // SOLO COALIZIONE {C}", opensIn: "Si apre a fine missione:", open: "Apri", download: "Scarica", newTab: "Apri in una nuova scheda", close: "Chiudi", noFiles: "Nessun file.",
    flights: "Voli e ruoli", seats: "posti", support: "Ruoli di supporto", free: "Libero", take: "Prendi", leave: "Lascia", lead: "capo volo", reserve: "Riserva", inReserve: "In riserva ✓", reserveD: "Se si libera un posto, il primo in riserva ha {h} per confermarlo.",
    held: "Tenuto per {n} fino alle {t}", heldMine: "Tenuto per te fino alle {t}", confirmSeat: "Conferma il posto", owned: "✓ IN HANGAR", notOwned: "✕ NON POSSEDUTO", onlyOwned: "Solo aerei che possiedo", allRoles: "Tutti i ruoli",
    rsvp: ["Ci sono", "Forse", "Non ci sono"], answered: "Chi ha risposto", login: "Accedi con Discord per iscriverti",
    coalT: "Conferma la coalizione", coalQ: "Stai scegliendo il ruolo {r} per la coalizione {c}. Confermi?", coalNote: "Una volta scelta la coalizione non potrai più passare all'altra.", yes: "Confermo", no: "Annulla",
    leaveT: "Lasci il posto?", leaveQ: "C'è qualcuno in riserva su {f}: il posto passa a lui e perderai la priorità.", leaveOk: "Lascia il posto",
    dyn: "Voli dinamici", openFl: "Apri un volo", openD: "Scegli aereo e callsign: gli altri si uniscono ai posti liberi.", aircraft: "Aereo", callsign: "Callsign", number: "N°", size: "Aerei", task: "Ruolo", objective: "Obiettivo (facoltativo)", pos: "Il tuo posto", create: "Apri il volo", maxReached: "Numero massimo di voli raggiunto.", noLimit: "senza limite",
    err: { taken: "Posto già preso.", held: "Posto tenuto per chi era in riserva.", coal: "Sei già nell'altra coalizione.", full: "Voli al completo.", access: "Questo evento non è aperto al tuo ruolo.", closed: "Iscrizioni chiuse.", bad: "Dati non validi.", source: "Non riesco a salvare: riprova." } as Record<string, string>,
    yourCoal: "La tua coalizione:", objectiveL: "Obiettivo",
  },
  en: {
    files: "Mission files", forAll: "For everyone", only: "{c} coalition only", classified: "CLASSIFIED", soloBand: "CLASSIFIED // {C} COALITION ONLY", opensIn: "Opens when the mission ends:", open: "Open", download: "Download", newTab: "Open in a new tab", close: "Close", noFiles: "No files.",
    flights: "Flights and roles", seats: "seats", support: "Support roles", free: "Open", take: "Take", leave: "Leave", lead: "flight lead", reserve: "Reserve", inReserve: "In reserve ✓", reserveD: "When a seat frees up, the first reserve has {h} to confirm it.",
    held: "Held for {n} until {t}", heldMine: "Held for you until {t}", confirmSeat: "Confirm the seat", owned: "✓ IN HANGAR", notOwned: "✕ NOT OWNED", onlyOwned: "Only aircraft I own", allRoles: "All roles",
    rsvp: ["Attending", "Maybe", "Not attending"], answered: "Who answered", login: "Sign in with Discord to sign up",
    coalT: "Confirm the coalition", coalQ: "You're picking {r} for the {c} coalition. Confirm?", coalNote: "Once you pick a coalition you can't move to the other one.", yes: "Confirm", no: "Cancel",
    leaveT: "Leave the seat?", leaveQ: "Someone is in reserve on {f}: the seat goes to them and you lose your priority.", leaveOk: "Leave the seat",
    dyn: "Dynamic flights", openFl: "Open a flight", openD: "Pick aircraft and callsign: the others join the open seats.", aircraft: "Aircraft", callsign: "Callsign", number: "No.", size: "Aircraft", task: "Role", objective: "Objective (optional)", pos: "Your seat", create: "Open the flight", maxReached: "Most flights already open.", noLimit: "no limit",
    err: { taken: "Seat already taken.", held: "Seat held for the reserve.", coal: "You're already in the other coalition.", full: "No more flights.", access: "This event isn't open to your role.", closed: "Sign-ups closed.", bad: "Invalid data.", source: "Couldn't save: try again." } as Record<string, string>,
    yourCoal: "Your coalition:", objectiveL: "Objective",
  },
};
type Me = { id: string; name: string; level: string; modules: string[] };
type State = OpState & { me?: Me };
const hm = (iso: string) => new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
const ext = (n: string) => (n.split(".").pop() ?? "").toLowerCase();
const viewable = (n: string) => ["png", "jpg", "jpeg", "webp", "gif", "pdf"].includes(ext(n));
const icon = (n: string) => ({ pdf: "📄", miz: "🗺️", zip: "🗜️", png: "🖼️", jpg: "🖼️", jpeg: "🖼️", webp: "🖼️", acmi: "📈", trk: "🎞️" })[ext(n)] ?? "📎";

function Countdown({ to, lang }: { to: number; lang: Lang }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((to - now) / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return <b className="cdown" suppressHydrationWarning>{d ? `${d}${lang === "en" ? "d" : "g"} ` : ""}{String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}:{String(x).padStart(2, "0")}</b>;
}

export function OpEventBody({ ev, lang, initial }: { ev: SquadEvent; lang: Lang; initial: OpState }) {
  const L = TX[lang], T = opsT(lang);
  const op = ev.op!;
  const me = useMe();
  const login = useLogin();
  const [st, setSt] = useState<State>(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState<null | { kind: "coal" | "leave"; text: string; go: () => void }>(null);
  const [view, setView] = useState<EvFile | null>(null);
  const [tab, setTab] = useState<Coal>("blue");
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [role, setRole] = useState("");
  const [form, setForm] = useState<null | { coal: Coal; aircraft: string; name: string; number: number; size: number; task: string; objective: string; pos: number }>(null);
  const end = endsAt(ev.date, op.hours);
  const [over, setOver] = useState(() => Date.now() >= end);
  useEffect(() => { if (over) return; const t = setTimeout(() => setOver(true), Math.min(2 ** 31 - 1, end - Date.now())); return () => clearTimeout(t); }, [end, over]);
  useEffect(() => {
    if (!me) return;
    const load = () => fetch(`/api/zone/signup?op=1&event=${encodeURIComponent(ev.id)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setSt(j)).catch(() => {});
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [me, ev.id]);
  const mine = st.rows.find((r) => r.id === me?.id);
  const myCoal = (mine?.coal as Coal | null) ?? null;
  const pvp = op.coals.length > 1;
  const staff = !!me && ["officer", "warrant"].includes(me.level);
  const modules = st.me?.modules ?? [];
  const holds = liveHolds(st.holds);
  const open = !ev.cancelled && !over && !!me;
  useEffect(() => { if (myCoal) setTab(myCoal); }, [myCoal]);

  const send = async (body: Record<string, unknown>) => {
    if (!me || busy) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/zone/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id, ...body }) });
      const j = await r.json().catch(() => null);
      if (j?.rows) setSt((s) => ({ ...s, ...j }));
      if (!r.ok) setErr(L.err[j?.error] ?? L.err.source);
    } catch { setErr(L.err.source); }
    setBusy(false);
  };
  // PvP: the first seat picks the coalition for good, after a confirmation.
  const guard = (coal: Coal, roleName: string, go: () => void) => {
    if (pvp && !myCoal) setAsk({ kind: "coal", text: L.coalQ.replace("{r}", roleName).replace("{c}", T.coal[coal].toLowerCase()), go });
    else go();
  };
  const leaveGuard = (go: () => void) => {
    const reserved = mine?.flight && st.reserves.some((r) => r.target === mine.flight && r.user !== me?.id);
    if (reserved) setAsk({ kind: "leave", text: L.leaveQ.replace("{f}", label(mine!.flight!)), go });
    else go();
  };
  const allFlights = useMemo(() => [
    ...op.fixed.map((f) => ({ ...f, key: f.id, opened: false })),
    ...st.flights.map((f) => ({ id: f.key, key: f.key, coal: (f.coal as Coal) ?? "blue", aircraft: f.aircraft, name: f.name, number: f.number, size: f.size, task: f.task, objective: f.objective, opened: true })),
  ], [op.fixed, st.flights]);
  const label = (key: string) => {
    const f = allFlights.find((x) => x.key === key);
    if (f) return flightName(f);
    const s = op.support.find((x) => supportKey(x.id) === key);
    return s ? `${s.role} ${s.callsign}` : key;
  };
  const who = (key: string, slot: number) => st.rows.find((r) => r.flight === key && r.slot === slot);

  // ——— files ———
  const files = op.files;
  const visible = (f: EvFile) => canOpen(f, myCoal, over, staff);
  const tile = (f: EvFile) => (
    <button type="button" key={f.id} className={`ftile v-${f.vis}${f.slot ? " slot" : ""}`} onClick={() => (viewable(f.name) ? setView(f) : (location.href = fileUrl(f, false)))} disabled={!me}>
      <span className="fi" aria-hidden>{icon(f.name)}</span>
      <span className="fn">{f.slot ? <b className={`s-${f.slot}`}>{T.slot[f.slot]}</b> : null}{f.name}</span>
      <small className="meta">{f.size ? `${(f.size / 1e6).toFixed(1)} MB · ` : ""}{viewable(f.name) ? L.open : L.download}</small>
    </button>
  );
  const fileUrl = (f: EvFile, inline: boolean) => `/api/events/${ev.id}/file?f=${encodeURIComponent(f.id)}${inline ? "&inline=1" : ""}`;
  const coalTab = (c: Coal) => {
    const list = files.filter((f) => f.vis === c);
    const locked = !list.every(visible) && list.length > 0;
    if (locked) return (
      <div className="classified">
        <div className="band-r">{L.soloBand.replace("{C}", T.coal[c].toUpperCase())}</div>
        <div className="folder">
          <span className="stamp">{L.classified}</span>
          <div className="ftiles blur" aria-hidden>{list.map((f) => <span key={f.id} className="ftile"><span className="fi">{icon(f.name)}</span><span className="fn">█████ ███</span></span>)}</div>
          <p className="cd">{L.opensIn} <Countdown to={end} lang={lang} /></p>
        </div>
        <div className="band-r">{L.soloBand.replace("{C}", T.coal[c].toUpperCase())}</div>
      </div>
    );
    return list.length ? <div className="ftiles">{list.map(tile)}</div> : <p className="meta">{L.noFiles}</p>;
  };

  // ——— flights ———
  const seatRow = (key: string, slot: number, coal: Coal, name: string, roleName: string) => {
    const r = who(key, slot);
    const h = holds.find((x) => x.target === key && x.slot === slot);
    const isMe = r && r.id === me?.id;
    const mineHold = h && h.user === me?.id;
    return (
      <div key={slot} className={`sl${isMe ? " mine" : r ? "" : " free"}${h && !r ? " held" : ""}`}>
        <span className="n">{name}</span>
        <span className="who">{r ? r.name : h ? (mineHold ? L.heldMine : L.held).replace("{n}", st.reserves.find((x) => x.user === h.user)?.name ?? "—").replace("{t}", hm(h.until)) : L.free}{slot === 0 && !key.startsWith("s:") && <em> {L.lead}</em>}</span>
        {open && (isMe
          ? <button type="button" className="btn s o" disabled={busy} onClick={() => leaveGuard(() => send({ act: "leave" }))}>{L.leave}</button>
          : !r && (!h || mineHold) && (!pvp || !myCoal || myCoal === coal) && <button type="button" className="btn s" disabled={busy} onClick={() => guard(coal, roleName, () => (mine?.flight ? leaveGuard(() => send({ act: "take", flight: key, slot })) : send({ act: "take", flight: key, slot })))}>{mineHold ? L.confirmSeat : L.take}</button>)}
      </div>
    );
  };
  const reserveBtn = (key: string, coal: Coal, full: boolean) => {
    if (!open || (pvp && myCoal && myCoal !== coal)) return null;
    const on = st.reserves.some((r) => r.target === key && r.user === me?.id);
    const n = st.reserves.filter((r) => r.target === key).length;
    if (!full && !on) return null;
    return <button type="button" className={`btn s o resv${on ? " on" : ""}`} disabled={busy} title={L.reserveD.replace("{h}", `${Math.round(op.holdMin / 6) / 10} h`)} onClick={() => guard(coal, label(key), () => send({ act: "reserve", target: key, on: !on }))}>{on ? L.inReserve : L.reserve}{n ? ` · ${n}` : ""}</button>;
  };
  const flightCard = (f: OpFlight & { key: string; opened: boolean }) => {
    const has = ownsAircraft(f.aircraft, modules);
    const full = Array.from({ length: f.size }).every((_, i) => who(f.key, i));
    return (
      <article key={f.key} className={`opfcard c-${f.coal}${f.opened ? " dyn" : ""}`}>
        <header>
          <b>{flightName(f)}</b>
          <span className="ac">{f.aircraft}</span>
          {me && st.me && <span className={has ? "own yes" : "own no"}>{has ? L.owned : L.notOwned}</span>}
          <span className="task" title={taskText(f.task, lang)}>{f.task}</span>
        </header>
        {f.objective && <p className="obj"><span className="meta">{L.objectiveL}:</span> {f.objective}</p>}
        {Array.from({ length: f.size }, (_, i) => seatRow(f.key, i, f.coal, `${flightName(f)}-${i + 1}`, `${flightName(f)}-${i + 1}`))}
        {reserveBtn(f.key, f.coal, full)}
      </article>
    );
  };
  const roles = [...new Set(allFlights.map((f) => f.task))];
  const coalCol = (c: Coal) => {
    const fl = allFlights.filter((f) => f.coal === c && (!onlyOwned || ownsAircraft(f.aircraft, modules)) && (!role || f.task === role));
    const rule = op.dyn.find((r) => r.coal === c);
    const taken = st.rows.filter((r) => r.flight && (allFlights.find((f) => f.key === r.flight)?.coal ?? op.support.find((s) => supportKey(s.id) === r.flight)?.coal) === c).length;
    const s = seats(op, c, st.flights.map((f) => ({ ...f, id: f.key, coal: (f.coal as Coal) ?? "blue", by: f.by })), taken);
    const sup = op.support.filter((x) => x.coal === c);
    const canOpenFl = open && rule && (rule.max == null || st.flights.filter((f) => (f.coal ?? "blue") === c).length < rule.max) && (!pvp || !myCoal || myCoal === c);
    return (
      <div key={c} className={`opcol c-${c}`}>
        <h3 style={{ color: pvp ? COAL_COLORS[c] : undefined }}>{pvp ? T.coalLong[c] : L.flights} <span className="seats">{seatLabel(s)} {L.seats}</span></h3>
        {fl.map(flightCard)}
        {rule && <div className="opdynbox">
          <p className="meta">{L.dyn}: {rule.max == null ? L.noLimit : `${st.flights.filter((f) => (f.coal ?? "blue") === c).length}/${rule.max}`} · {rule.perFlight} {L.size.toLowerCase()}{rule.aircraft.length ? ` · ${rule.aircraft.join(", ")}` : ""}</p>
          {canOpenFl && !form && <button type="button" className="btn s" onClick={() => { const a = rule.aircraft[0] ?? "F/A-18C"; setForm({ coal: c, aircraft: a, name: dcsDefaults(a)[0], number: 1, size: rule.perFlight, task: "CAS", objective: "", pos: 1 }); }}>+ {L.openFl}</button>}
          {!canOpenFl && open && rule.max != null && <p className="meta">{L.maxReached}</p>}
          {form && form.coal === c && <div className="newfl opopen">
            <b>{L.openFl}</b><p className="meta">{L.openD}</p>
            <label>{L.aircraft}<select value={form.aircraft} onChange={(e) => setForm({ ...form, aircraft: e.target.value, name: dcsDefaults(e.target.value)[0] })}>{(rule.aircraft.length ? rule.aircraft : modules.length ? modules : ["F/A-18C", "F-16C", "A-10C II", "AH-64D"]).map((a) => <option key={a}>{a}</option>)}</select></label>
            <label>{L.callsign}<CallsignMenu aircraft={form.aircraft} access={ev.access ?? []} value={form.name} lang={lang} used={allFlights.map((f) => f.name)} onChange={(name) => setForm({ ...form, name })} /></label>
            <label>{L.number}<select value={form.number} onChange={(e) => setForm({ ...form, number: +e.target.value })}>{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} disabled={allFlights.some((f) => f.name === form.name && f.number === n)}>{n}</option>)}</select></label>
            <label>{L.size}<select value={form.size} onChange={(e) => setForm({ ...form, size: +e.target.value, pos: Math.min(form.pos, +e.target.value) })}>{Array.from({ length: rule.perFlight }, (_, i) => <option key={i}>{i + 1}</option>)}</select></label>
            <label>{L.task}<TaskPicker value={form.task} lang={lang} onChange={(task) => setForm({ ...form, task })} /></label>
            <label>{L.objective}<input value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} /></label>
            <label>{L.pos}<select value={form.pos} onChange={(e) => setForm({ ...form, pos: +e.target.value })}>{Array.from({ length: form.size }, (_, i) => <option key={i} value={i + 1}>-{i + 1}</option>)}</select></label>
            <span className="wrow"><button type="button" className="btn s o" onClick={() => setForm(null)}>{L.no}</button>
            <button type="button" className="btn s" disabled={busy} onClick={() => guard(c, `${form.name} ${form.number}`, () => { send({ act: "open", coal: c, open: form }); setForm(null); })}>{L.create}</button></span>
          </div>}
        </div>}
        {sup.length > 0 && <>
          <p className="wlab">{L.support}</p>
          {sup.map((x) => (
            <article key={x.id} className={`opfcard sup c-${c}`}>
              <header><b>{x.role}</b><span className="ac">{x.callsign}{x.number ? ` ${x.number}` : ""}</span>{x.station && <span className="task">{x.station}</span>}</header>
              {seatRow(supportKey(x.id), 0, c, `${x.role} ${x.callsign}`.trim(), `${x.role} ${x.callsign}`.trim())}
              {reserveBtn(supportKey(x.id), c, !!who(supportKey(x.id), 0))}
            </article>
          ))}
        </>}
      </div>
    );
  };

  const rsvp = (["yes", "maybe", "no"] as const).map((k, i) => ({ k, label: L.rsvp[i], names: st.rows.filter((r) => r.rsvp === k).map((r) => r.name) }));
  return (
    <>
      {files.length > 0 && <section className="opfiles-sec" id="file">
        <h2 className="disp sub">{L.files}</h2>
        {files.some((f) => f.vis === "all") && <><p className="wlab">{L.forAll}</p><div className="ftiles">{files.filter((f) => f.vis === "all").map(tile)}</div></>}
        {pvp && files.some((f) => f.vis !== "all") && <>
          <div className="optabs" role="tablist">{op.coals.map((c) => <button type="button" role="tab" key={c} aria-selected={tab === c} className={`pill c-${c}${tab === c ? " on" : ""}`} onClick={() => setTab(c)}>{L.only.replace("{c}", T.coal[c])}</button>)}</div>
          {coalTab(tab)}
        </>}
      </section>}

      <section className="opboard" id="voli">
        <div className="oprsvp">
          {rsvp.map((x) => <button type="button" key={x.k} className={`${x.k}${mine?.rsvp === x.k ? " on" : ""}`} disabled={!open || busy} onClick={() => send({ act: "rsvp", rsvp: x.k })}>{x.label} <b>{x.names.length}</b></button>)}
          {pvp && myCoal && <span className={`pill sm c-${myCoal} on`}>{L.yourCoal} {T.coal[myCoal]}</span>}
          {me === null && !ev.cancelled && !over && <button type="button" className="btn s" onClick={() => login(`/${lang}/operazioni/${ev.id}`)}>{L.login}</button>}
        </div>
        <div className="opfilter">
          {me && <label className="wopt"><input type="checkbox" checked={onlyOwned} onChange={(e) => setOnlyOwned(e.target.checked)} /> {L.onlyOwned}</label>}
          {roles.length > 1 && <select value={role} onChange={(e) => setRole(e.target.value)} aria-label={L.task}><option value="">{L.allRoles}</option>{roles.map((r) => <option key={r}>{r}</option>)}</select>}
        </div>
        {err && <p className="warn">{err}</p>}
        <div className={`opcols${pvp ? " pvp" : ""}`}>{op.coals.map(coalCol)}</div>
        <details className="opanswered">
          <summary>{L.answered} ({st.rows.filter((r) => r.rsvp).length})</summary>
          {rsvp.map((x) => <p key={x.k}><b>{x.label}:</b> {x.names.join(", ") || "—"}</p>)}
        </details>
      </section>

      {view && (
        <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && setView(null)}>
          <div className="opmodal-box wide viewer">
            <div className="vh"><b>{view.name}</b><span className="wrow"><a className="btn s o" href={fileUrl(view, true)} target="_blank" rel="noopener noreferrer">{L.newTab} ↗</a><a className="btn s o" href={fileUrl(view, false)}>{L.download}</a><button type="button" className="x" onClick={() => setView(null)} aria-label={L.close}>×</button></span></div>
            {ext(view.name) === "pdf" ? <iframe src={fileUrl(view, true)} title={view.name} /> : <img src={fileUrl(view, true)} alt={view.name} />}
          </div>
        </div>
      )}
      {ask && (
        <div className="opmodal" role="dialog" aria-modal>
          <div className="opmodal-box">
            <h3>{ask.kind === "coal" ? L.coalT : L.leaveT}</h3>
            <p>{ask.text}</p>
            {ask.kind === "coal" && <p className="warn">⚠ {L.coalNote}</p>}
            <div className="wrow"><button type="button" className="btn s o" onClick={() => setAsk(null)}>{L.no}</button><button type="button" className="btn s" onClick={() => { const go = ask.go; setAsk(null); go(); }}>{ask.kind === "coal" ? L.yes : L.leaveOk}</button></div>
          </div>
        </div>
      )}
    </>
  );
}
export type { Vis };
