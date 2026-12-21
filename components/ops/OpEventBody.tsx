"use client";
// Pagina evento v2: files first (tiles for everyone, then a tab per coalition;
// the other coalition's tab is a CLASSIFIED folder until the mission ends), then
// the flights, Blue on the left and Red on the right, with sign-up, reserves and
// dynamic flights. Signed-out visitors see the same board without buttons.
import { EventIntel } from "./EventIntel";
import { useEffect, useMemo, useState } from "react";
import type { SquadEvent } from "@/lib/data";
import type { Lang } from "@/lib/i18n";
import { opsT } from "@/lib/ops-text";
import { endsAt, canOpen, ownsAircraft, seats, taskText, flightName, roleName, ruleOf, TASKS, type Coal, type Pack, type DynRule, type EvFile, type OpFlight, type Vis, type SeeAll } from "@/lib/ops";
import { liveHolds, supportKey, seatsOf, mayJoin, type OpState } from "@/lib/op-signup";
import { seatExpected, seatless, seatDeadline } from "@/lib/seat-nudge";
import { GuideButton } from "../guide/Guide";
import { dcsDefaults } from "@/lib/callsigns";
import { PARTICIPANT_ROLES, ALL_AIRCRAFT } from "@/lib/dcs";
import { fitsSeat, seatForLabel, SQUAD } from "@/lib/allies";
import { mayEdit } from "@/lib/ops";
import { useMe, useLogin } from "../Zone";
import { CallsignMenu } from "./CallsignMenu";
import { TaskPicker } from "./TaskPicker";
import { DKS_TX } from "./dks-text";
import { squawks, modes1, flightMask, packMask, seatSquawk } from "@/lib/squawk";
import { ConfirmPopup } from "./ConfirmPopup";
import { EV_TX } from "./event-text";
import { one } from "./pack-text";

const TX = {
  it: {
    files: "File della missione", forAll: "Per tutti", only: "Solo coalizione {c}", classified: "CLASSIFIED", soloBand: "CLASSIFIED // SOLO COALIZIONE {C}", opensIn: "Declassificato tra", open: "Apri", download: "Scarica", newTab: "Apri in una nuova scheda", close: "Chiudi", noFiles: "Nessun file.",
    flights: "Voli e ruoli", seats: "posti", support: "Ruoli di supporto", free: "Libero", take: "Prendi", leave: "Lascia", lead: "capo volo", reserve: "Riserva", inReserve: "In riserva ✓", reserveD: "Se si libera un posto, il primo in riserva ha {h} per confermarlo.",
    held: "Tenuto per {n} fino alle {t}", heldMine: "Tenuto per te fino alle {t}", confirmSeat: "Conferma il posto", owned: "✓ IN HANGAR", notOwned: "✕ NON POSSEDUTO", onlyOwned: "Solo aerei che possiedo", allRoles: "Tutti i ruoli",
    seatT: "Hai confermato la presenza! Ora scegli il tuo posto", seatP: "Questa missione ha solo voli già preparati: scegli un posto libero, così l'editor sa con cosa voli.", seatGo: "Scegli il tuo ruolo", seatLater: "Più tardi", seatKept: "La presenza resta comunque segnata.", seatBar: "Hai confermato la presenza, ma non hai ancora un posto.", seatBy: "Sceglilo entro {d}.",
    rsvp: ["Ci sono", "Forse", "Non ci sono"], answered: "Chi ha risposto", login: "Accedi con Discord per iscriverti",
    coalT: "Conferma la coalizione", coalQ: "Stai scegliendo il ruolo {r} per la coalizione {c}. Confermi?", coalNote: "Una volta scelta la coalizione non potrai più passare all'altra.", yes: "Confermo", no: "Annulla",
    leaveT: "Lasci il posto?", leaveQ: "C'è qualcuno in riserva su {f}: il posto passa a lui e perderai la priorità.", leaveOk: "Lascia il posto",
    dyn: "Voli dinamici", openFl: "Apri un volo", openD: "Scegli aereo e callsign: gli altri si uniscono ai posti liberi.", aircraft: "Aereo", callsign: "Callsign", number: "N°", size: "Aerei", task: "Ruolo", task2: "Ruolo secondario (facoltativo)", objective: "Obiettivo (facoltativo)", pos: "Il tuo posto", create: "Apri e prendi il posto {p}", maxReached: "Numero massimo di voli raggiunto.", noLimit: "senza limite",
    err: { reserved: "Posto riservato a un altro gruppo.", taken: "Posto già preso.", held: "Posto tenuto per chi era in riserva.", coal: "Sei già nell'altra coalizione.", full: "Voli al completo.", access: "Questo evento non è aperto al tuo ruolo.", closed: "Iscrizioni chiuse.", dks: "I posti si prendono su DKS.", bad: "Dati non validi.", source: "Non riesco a salvare: riprova." } as Record<string, string>,
    yourCoal: "La tua coalizione:", objectiveL: "Obiettivo", tgt: { h: "Target", ed: "assegnato dall'editor", cmd: "assegnato dal Commander", by: "scelto da {n}" },
    fe: { btn: "✎ Modifica volo", title: "Modifica {f}", sizeMin: "Minimo {n}: i posti già presi", lock: "Volo con altri piloti: il cambio di aereo o task richiede l'approvazione dell'editor.", why: "Perché (facoltativo)", ask: "Salva e chiedi all'editor", save: "Salva", was: "Cambiato: era {x}", pending: "In attesa dell'editor: {x}", reqT: "Richieste di modifica dei voli", reqBy: "chiesta da {n}", ok: "Approva", no: "Rifiuta", noMod: "{n}: non ha l'{a} tra i moduli.", asked: "Richiesta inviata all'editor.", taken: "Callsign e numero già usati da un altro volo.", size: "Non puoi scendere sotto i posti già presi.", forbidden: "Solo chi ha aperto il volo, l'editor, gli officer e i warrant." },
    kept: "riservato a {g}", notForYou: "Riservato a {g}", jointWith: "Evento congiunto con {g}", guestsFrom: "Aperto a {g}", collabs: "Collaboratori", you: "Tu", full: "Pieno", inRes: "in riserva", openedBy: "aperto da", opened: "aperti", opened1: "aperto", nOf: "{n} di {m} aperti", nOf1: "{n} di {m} aperto", allowed: "Ammessi", anyAc: "Qualsiasi aereo", left: "Ancora {n} voli disponibili.",
    otherSide: "Sei già nella coalizione {c}: qui vedi i posti ma non puoi prenderli.", signedAs: "Sei iscritto come", resOn: "In riserva su", change: "Cambia posto", edit: "Modifica evento", editNote: "solo per chi l'ha creato, i collaboratori, officer e warrant", manage: "Gestisci iscritti", manageD: "Sposta qualcuno in un altro posto (anche nell'altra coalizione) o toglilo dal posto. Riceve un DM.", noSeat: "senza posto", moveTo: "Sposta in…", move: "Sposta", remove: "Togli dal posto", repost: "Ripubblica su Discord", reposted: "Annuncio pubblicato nel canale eventi.", repostErr: "Non riuscito: riprova più tardi.", apollo: "Importa risposte da Apollo", apolloD: "Incolla il link del messaggio dell'evento Apollo (tasto destro sul messaggio › Copia link messaggio). Ci sono / Non ci sono / Forse passano qui per chi è nel Discord e può partecipare; chi ha già risposto sul sito resta com'è.", apolloGo: "Importa", apolloDone: "Importati", apolloAlready: "Già risposto sul sito", apolloDenied: "Non ammessi a questo evento", apolloNone: "Non trovati nel Discord", apolloErr: "Non riesco a leggere quel messaggio: dev'essere un evento del bot Apollo.", seeAll: "Vede tutto", seeAllT: "Vede i briefing e i file di entrambe le coalizioni (lo vedi solo tu come editor)", seeAllAlso: "Vedono tutto anche",
    clsNote: "Classified: file riservati alla coalizione {c}, si aprono per tutti a fine missione.", guide: "Guida", filter: "Filtra", jets: "Aerei", helos: "Elicotteri", all: "tutti", onlyFree: "Solo posti liberi", modsFrom: "I tuoi moduli vengono dal profilo", haveSeat: "{n} con un posto", allowedMine: "solo quelli ammessi, prima i tuoi",
  },
  en: {
    files: "Mission files", forAll: "For everyone", only: "{c} coalition only", classified: "CLASSIFIED", soloBand: "CLASSIFIED // {C} COALITION ONLY", opensIn: "Declassified in", open: "Open", download: "Download", newTab: "Open in a new tab", close: "Close", noFiles: "No files.",
    flights: "Flights and roles", seats: "seats", support: "Support roles", free: "Open", take: "Take", leave: "Leave", lead: "flight lead", reserve: "Reserve", inReserve: "In reserve ✓", reserveD: "When a seat frees up, the first reserve has {h} to confirm it.",
    held: "Held for {n} until {t}", heldMine: "Held for you until {t}", confirmSeat: "Confirm the seat", owned: "✓ IN HANGAR", notOwned: "✕ NOT OWNED", onlyOwned: "Only aircraft I own", allRoles: "All roles",
    seatT: "You confirmed you're coming! Now pick your seat", seatP: "This mission has only prepared flights: pick a free seat, so the editor knows what you fly.", seatGo: "Pick your flight", seatLater: "Later", seatKept: "Your attendance stays recorded anyway.", seatBar: "You confirmed you're coming, but you have no seat yet.", seatBy: "Pick it by {d}.",
    rsvp: ["Attending", "Maybe", "Not attending"], answered: "Who answered", login: "Sign in with Discord to sign up",
    coalT: "Confirm the coalition", coalQ: "You're picking {r} for the {c} coalition. Confirm?", coalNote: "Once you pick a coalition you can't move to the other one.", yes: "Confirm", no: "Cancel",
    leaveT: "Leave the seat?", leaveQ: "Someone is in reserve on {f}: the seat goes to them and you lose your priority.", leaveOk: "Leave the seat",
    dyn: "Dynamic flights", openFl: "Open a flight", openD: "Pick aircraft and callsign: the others join the open seats.", aircraft: "Aircraft", callsign: "Callsign", number: "No.", size: "Aircraft", task: "Role", task2: "Secondary role (optional)", objective: "Objective (optional)", pos: "Your seat", create: "Open and take seat {p}", maxReached: "Most flights already open.", noLimit: "no limit",
    err: { reserved: "Seat kept for another group.", taken: "Seat already taken.", held: "Seat held for the reserve.", coal: "You're already in the other coalition.", full: "No more flights.", access: "This event isn't open to your role.", closed: "Sign-ups closed.", dks: "Seats are taken on DKS.", bad: "Invalid data.", source: "Couldn't save: try again." } as Record<string, string>,
    yourCoal: "Your coalition:", objectiveL: "Objective", tgt: { h: "Targets", ed: "assigned by the editor", cmd: "assigned by the Commander", by: "chosen by {n}" },
    fe: { btn: "✎ Edit flight", title: "Edit {f}", sizeMin: "At least {n}: the seats already taken", lock: "Flight with other pilots: a change of aircraft or task needs the editor's approval.", why: "Why (optional)", ask: "Save and ask the editor", save: "Save", was: "Changed: was {x}", pending: "Waiting for the editor: {x}", reqT: "Flight change requests", reqBy: "asked by {n}", ok: "Approve", no: "Reject", noMod: "{n}: hasn't got the {a} among their modules.", asked: "Request sent to the editor.", taken: "Callsign and number already used by another flight.", size: "You can't go below the seats already taken.", forbidden: "Only who opened the flight, the editor, officers and warrants." },
    kept: "kept for {g}", notForYou: "Kept for {g}", jointWith: "Joint event with {g}", guestsFrom: "Open to {g}", collabs: "Collaborators", you: "You", full: "Full", inRes: "in reserve", openedBy: "opened by", opened: "open", opened1: "open", nOf: "{n} of {m} open", nOf1: "{n} of {m} open", allowed: "Allowed", anyAc: "Any aircraft", left: "{n} more flights available.",
    otherSide: "You're already in the {c} coalition: you can see these seats but not take them.", signedAs: "You're signed up as", resOn: "In reserve on", change: "Change seat", edit: "Edit event", editNote: "only for its creator, collaborators, officers and warrants", manage: "Manage sign-ups", manageD: "Move someone to another seat (also to the other coalition) or take them off their seat. They get a DM.", noSeat: "no seat", moveTo: "Move to…", move: "Move", remove: "Remove from seat", repost: "Repost on Discord", reposted: "Announcement posted in the events channel.", repostErr: "Failed: try again later.", apollo: "Import answers from Apollo", apolloD: "Paste the link of the Apollo event message (right click on the message › Copy Message Link). Attending / Not attending / Maybe come here for who is in the Discord and may join; who already answered on the site stays as is.", apolloGo: "Import", apolloDone: "Imported", apolloAlready: "Already answered on the site", apolloDenied: "Not allowed in this event", apolloNone: "Not found in the Discord", apolloErr: "Can't read that message: it must be an Apollo bot event.", seeAll: "Sees all", seeAllT: "Sees both coalitions' briefings and files (only you as the editor see this)", seeAllAlso: "Also seeing all",
    clsNote: "Classified: files for the {c} coalition only; they open for everyone when the mission ends.", guide: "Guide", filter: "Filter", jets: "Aircraft", helos: "Helicopters", all: "all", onlyFree: "Only open seats", modsFrom: "Your modules come from your profile", haveSeat: "{n} with a seat", allowedMine: "only the allowed ones, yours first",
  },
};
type Me = { id: string; name: string; level: string; modules: string[]; roles?: string[]; edit?: boolean };
type FlightReqView = { id: string; flight: string; by: string; at: string; aircraft: string; task: string; task2?: string; from: { aircraft: string; task: string; task2?: string }; why?: string; byName: string; label: string; missing?: string[] };
/** "CAS / SEAD": primary and secondary task of a flight. */
const tks = (f: { task: string; task2?: string }) => [f.task, f.task2].filter(Boolean).join(" / ");
/** Secondary task of an opened flight (Tommy 21/12): optional, same list as the wizard's. */
const task2Select = (v: string, set: (v: string) => void) =>
  <select className={v ? "" : "opt"} value={v} onChange={(e) => set(e.target.value)}><option value="">—</option>{TASKS.map((t) => <option key={t.id} value={t.id}>{t.id}</option>)}</select>;
type State = OpState & { tgts?: import("@/lib/db/targets").Tgt[]; reqs?: FlightReqView[]; me?: Me; allies?: { role: string; name: string; short: string; color?: string }[]; collab?: { id: string; name: string }[]; see?: { all: boolean; editor: boolean; list?: SeeAll; lab?: boolean } };
const hm = (iso: string) => new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
const ext = (n: string) => (n.split(".").pop() ?? "").toLowerCase();
const viewable = (n: string) => ["png", "jpg", "jpeg", "webp", "gif", "pdf"].includes(ext(n));

function Countdown({ to, lang, words }: { to: number; lang: Lang; words?: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((to - now) / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  if (words) return <b className="cdown" suppressHydrationWarning>{d ? `${d} ${lang === "en" ? "D" : "G"} ` : ""}{String(h).padStart(2, "0")} H {String(m).padStart(2, "0")} MIN</b>;
  return <b className="cdown" suppressHydrationWarning>{d ? `${d}${lang === "en" ? "d" : "g"} ` : ""}{String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}:{String(x).padStart(2, "0")}</b>;
}

export function OpEventBody({ ev, lang, initial, openAt = null }: { ev: SquadEvent; lang: Lang; initial: OpState; openAt?: number | null }) {
  const E = EV_TX[lang];
  const L = TX[lang], T = opsT(lang), DX = DKS_TX[lang];
  const op = ev.op!;
  // "Evento da DKS" (Tommy 8/12): flights, seats and answers come from DKS; every seat button opens the op there.
  const dks = op.dks;
  const [dksMsg, setDksMsg] = useState<"" | "busy" | "ok" | "err">("");
  const [intelSeen, setIntelSeen] = useState(false);
  const [unlinkAsk, setUnlinkAsk] = useState(false);
  const dksAct = async (act: "sync" | "unlink") => {
    setDksMsg("busy"); setUnlinkAsk(false);
    const r = await fetch("/api/zone/dks/event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id, act }) }).catch(() => null);
    if (!r?.ok) return setDksMsg("err");
    location.reload();
  };
  const dksLink = (label: string, cls = "btn s") => dks && <a className={cls} href={dks.link} target="_blank" rel="noopener noreferrer">{label}</a>;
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
  const [cat, setCat] = useState<"" | "jet" | "helo">("");
  const [onlyFree, setOnlyFree] = useState(false);
  const [repost, setRepost] = useState<"" | "busy" | "ok" | "err">("");
  const [moveTo, setMoveTo] = useState<Record<string, string>>({});
  const [apUrl, setApUrl] = useState("");
  const [apRep, setApRep] = useState<null | { done: string[]; already: string[]; denied: string[]; unmatched: string[] } | "err">(null);
  const importApollo = async () => {
    setBusy(true); setApRep(null);
    try {
      const r = await fetch("/api/zone/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id, act: "apollo", url: apUrl }) });
      const j = await r.json().catch(() => null);
      if (r.ok && j?.apollo) { setSt((s) => ({ ...s, ...j })); setApRep(j.apollo); setApUrl(""); } else setApRep("err");
    } catch { setApRep("err"); }
    setBusy(false);
  };
  const [form, setForm] = useState<null | { coal: Coal; aircraft: string; name: string; number: number; size: number; task: string; task2: string; objective: string; pos: number; pack?: string }>(null);
  // "Modifica volo" (Tommy 14/12): the flight being edited and the values in the form.
  const [fe, setFe] = useState<null | { key: string; coal: Coal; aircraft: string; name: string; number: number; size: number; task: string; task2: string; objective: string; why: string }>(null);
  const [feMsg, setFeMsg] = useState("");
  const end = endsAt(ev.date, op.hours);
  const [over, setOver] = useState(() => Date.now() >= end);
  useEffect(() => { if (over) return; const t = setTimeout(() => setOver(true), Math.min(2 ** 31 - 1, end - Date.now())); return () => clearTimeout(t); }, [end, over]);
  // PvP (Tommy 15/12): the other coalition's files, flights and roles open at openAt (end of mission by default).
  const [otherOpen, setOtherOpen] = useState(() => openAt != null && Date.now() >= openAt);
  useEffect(() => { if (otherOpen || openAt == null) return; const t = setTimeout(() => setOtherOpen(true), Math.min(2 ** 31 - 1, Math.max(0, openAt - Date.now()))); return () => clearTimeout(t); }, [openAt, otherOpen]);
  const [mods, setMods] = useState<string[]>([]);
  const [closedG, setClosedG] = useState<string[]>([]);
  const [atcShut, setAtcShut] = useState<string[]>([]);
  const [side, setSide] = useState<Coal | null>(null);          // "Solo la propria coalizione": the side chosen to look at
  const [sideAsk, setSideAsk] = useState<Coal | null>(null);
  const [confirmed, setConfirmed] = useState<null | { key: string; slot: number }>(null);
  const [closeAsk, setCloseAsk] = useState(false);
  // Annulla / Ripristina / Elimina (Tommy 21/12/2026): here in Strumenti dell'editor, always after a warning popup.
  const [evAsk, setEvAsk] = useState<"" | "cancel" | "restore" | "delete">("");
  const loadOp = () => fetch(`/api/zone/signup?op=1&event=${encodeURIComponent(ev.id)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setSt(j)).catch(() => {});
  useEffect(() => {
    if (!me) return;
    let last = Date.now();
    loadOp();
    // The board refreshes every 30 seconds only while the page is in view and the event is not over;
    // back on the tab it refreshes at once. Before, a tab left open in the background asked for it all
    // day long (Vercel Active CPU and Runtime Cache, 18/12/2026: 790 calls in 12 hours).
    const tick = () => {
      if (document.visibilityState !== "visible" || Date.now() >= end || Date.now() - last < 25_000) return;
      last = Date.now();
      loadOp();
    };
    const t = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    // A target assigned on the Intel map shows up at once in the flight (Tommy 19/12).
    const onTgt = () => loadOp();
    window.addEventListener("527th-tgt", onTgt);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); window.removeEventListener("527th-tgt", onTgt); };
  }, [me, ev.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const mine = st.rows.find((r) => r.id === me?.id);
  const myCoal = (mine?.coal as Coal | null) ?? null;
  const pvp = op.coals.length > 1;
  const staff = !!me && ["officer", "warrant"].includes(me.level);
  const modules = st.me?.modules ?? [];
  // «Tutti i moduli» in the wizard = every DCS module and mod (ALL_AIRCRAFT), the pilot's own first:
  // never only the modules ticked in the profile (Tommy 16/12, Silent Strait Day 10: a pilot with no ticks saw 4 aircraft).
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
      // seat or role changed: the Intel map reloads who may assign targets, without reloading the page (Tommy 20/12)
      if (r.ok) window.dispatchEvent(new Event("527th-seat"));
      // «Iscrizione confermata» (Tommy 16/12): after taking a seat for oneself.
      if (r.ok && !body.as && (body.act === "take" || body.act === "open")) {
        const m = (j?.rows as typeof st.rows | undefined)?.find((x) => x.id === me.id);
        if (m?.flight && !m.flight.startsWith("s:")) setConfirmed({ key: m.flight, slot: m.slot ?? 0 });
      }
      // "Posto da scegliere" (Tommy 11/12): "Ci sono" without a seat where only prepared seats exist → the popup.
      if (r.ok && body.act === "rsvp" && body.rsvp === "yes" && seatExpected(op)) {
        const m = (j?.rows as typeof st.rows | undefined)?.find((x) => x.id === me.id);
        if (m && seatless(m)) setSeatAsk(true);
      }
    } catch { setErr(L.err.source); }
    setBusy(false);
  };
  const [seatAsk, setSeatAsk] = useState(false);
  const goSeats = () => { setSeatAsk(false); document.getElementById("voli-posti")?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const fmtWhen = (t: number) => new Date(t).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
  const seatDl = mine && seatless(mine) && seatExpected(op) ? seatDeadline(op, ev.date, mine.at ?? Date.now()) : null;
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
    ...st.flights.map((f) => ({ id: f.key, key: f.key, coal: (f.coal as Coal) ?? "blue", aircraft: f.aircraft, name: f.name, number: f.number, size: f.size, task: f.task, task2: f.task2, objective: f.objective, pack: f.pack, opened: true })),
  ], [op.fixed, st.flights]);
  const label = (key: string) => {
    const f = allFlights.find((x) => x.key === key);
    if (f) return flightName(f);
    const s = op.support.find((x) => supportKey(x.id) === key);
    return s ? `${roleName(s.role, lang)} ${s.callsign}` : key;
  };
  const who = (key: string, slot: number) => st.rows.find((r) => r.flight === key && r.slot === slot);

  // ——— files ———
  const files = op.files;
  // PvP: both sides only for the editor and who is on "Vede tutto"; officers and warrants like everyone (Tommy 7/12).
  const visible = (f: EvFile) => canOpen(f, myCoal, pvp ? otherOpen : over, !!st.see?.all || (!pvp && staff && !myCoal));
  const omni = new Set(pvp ? st.see?.list?.users ?? [] : []);
  const eye = (id: string) => (omni.has(id) ? <span className="omni" title={L.seeAllT}>👁</span> : null);
  const tile = (f: EvFile) => (
    // The name is not a link (Tommy, 17/12/2026): Apri shows pictures and PDFs in the viewer, Scarica
    // gets the file; both from Google Drive (app/api/events/[id]/file), never through Vercel.
    <div key={f.id} className={`ftile v-${f.vis}${f.slot ? " slot" : ""}`}>
      <span className="fx" aria-hidden>{ext(f.name).toUpperCase()}</span>
      <span className="fn">{f.slot ? <b className={`s-${f.slot}`}>{T.slot[f.slot]}</b> : null}{f.name}</span>
      <small className="meta">{f.size ? `${(f.size / 1e6).toFixed(1)} MB` : ""}</small>
      {me && <span className="fact">{viewable(f.name) && <button type="button" className="btn s o" onClick={() => setView(f)}>{L.open}</button>}<a className="btn s o" href={fileUrl(f, false)}>{L.download}</a></span>}
    </div>
  );
  const fileUrl = (f: EvFile, inline: boolean) => `/api/events/${ev.id}/file?f=${encodeURIComponent(f.id)}${inline ? "&inline=1" : ""}`;
  const coalTab = (c: Coal) => {
    const list = files.filter((f) => f.vis === c);
    const locked = !list.every(visible) && list.length > 0;
    if (locked) return (<>
      <div className="classified">
        <div className="band-r">{L.soloBand.replace("{C}", T.coal[c].toUpperCase())}</div>
        <div className="folder">
          <div className="ftiles blur" aria-hidden>{list.map((f) => <span key={f.id} className="ftile"><span className="fx">{ext(f.name).toUpperCase()}</span><span className="fn">{f.name}</span><small className="meta">{f.size ? `${(f.size / 1e6).toFixed(1)} MB` : ""}</small></span>)}</div>
          <div className="stamp"><b>— {L.classified} —</b><span>{openAt != null ? <>{L.opensIn} <Countdown to={openAt} lang={lang} words /></> : op.unlock?.when === "never" ? E.neverOpen : E.campOpen}</span></div>
        </div>
        <div className="band-r">{L.soloBand.replace("{C}", T.coal[c].toUpperCase())}</div>
      </div>
      <p className="clsnote">{(op.unlock && op.unlock.when !== "mission" ? E.clsNote : L.clsNote).replace("{c}", T.coal[c].toLowerCase())}</p>
    </>);
    return list.length ? <div className="ftiles">{list.map(tile)}</div> : <p className="meta">{L.noFiles}</p>;
  };

  // ——— flights (layout of the approved preview pagina-evento-v2) ———
  const byName = (id: string) => st.rows.find((r) => r.id === id)?.name ?? "";
  const isHelo = (a: string) => /AH-64|UH-1|CH-47|Mi-8|Mi-24|Ka-50|SA342|OH-58|UH-60|Gazelle/i.test(a);
  const canAct = (coal: Coal) => open && (!pvp || !myCoal || myCoal === coal);
  // Seats kept for the squadron or for one allied group (cooperation v2): who else sees them, can't take them.
  const allies = st.allies ?? [];
  const forOf = (key: string): string | undefined => {
    const f = op.fixed.find((x) => x.id === key);
    if (f) return f.for;
    const o = st.flights.find((x) => x.key === key);
    if (o) return (ruleOf(op, (o.coal as Coal) ?? "blue", o.pack) ?? op.dyn.find((r) => r.coal === ((o.coal as Coal) ?? "blue")))?.for;
    return op.support.find((x) => supportKey(x.id) === key)?.for;
  };
  const fits = (key: string) => staff || fitsSeat(forOf(key), { level: me?.level, roles: st.me?.roles });
  const keptTag = (key: string) => { const g = seatForLabel(forOf(key), allies); return g ? <small className="kept">{L.kept.replace("{g}", g)}</small> : null; };
  const takeBtn = (key: string, slot: number, coal: Coal, roleName: string, mineHold: boolean) =>
    <button type="button" className="btn s" disabled={busy} onClick={() => guard(coal, roleName, () => (mine?.flight ? leaveGuard(() => send({ act: "take", flight: key, slot })) : send({ act: "take", flight: key, slot })))}>{mineHold ? L.confirmSeat : L.take}</button>;
  const seatRow = (key: string, slot: number, coal: Coal, name: string, roleName: string) => {
    const r = who(key, slot);
    const h = holds.find((x) => x.target === key && x.slot === slot);
    const isMe = !!r && r.id === me?.id;
    const mineHold = !!h && h.user === me?.id;
    return (
      <div key={slot} className={`sl${isMe ? " you" : r ? "" : " free"}${h && !r ? " held" : ""}${r && omni.has(r.id) ? " omni-n" : ""}`}>
        <span>{name}</span>
        <b>{isMe ? <>{r!.name} <i className="tu">({E.you})</i></> : r ? <>{r.name}{eye(r.id)}</> : h ? (mineHold ? L.heldMine : L.held).replace("{n}", st.reserves.find((x) => x.user === h.user)?.name ?? "—").replace("{t}", hm(h.until)) : E.freeSeat}</b>
        {dks ? open && !r && dksLink(DX.take) : canAct(coal) && fits(key) && !isMe && !r && (!h || mineHold) && takeBtn(key, slot, coal, roleName, mineHold)}
      </div>
    );
  };
  const reserveLine = (key: string, coal: Coal, full: boolean) => {
    if (dks) return null;   // DKS has no reserves
    const list = st.reserves.filter((r) => r.target === key);
    const on = list.some((r) => r.user === me?.id);
    if (!full && !list.length) return null;
    const txt = list.length ? `${full ? L.full + " · " : ""}${list.length} ${L.inRes} (${list.map((r) => r.name).join(", ")})` : L.full;
    return (
      <div className="res" data-guide="event/reserve"><span>{txt}</span>
        {canAct(coal) && fits(key) && <button type="button" className={`btn s o${on ? " on" : ""}`} disabled={busy} title={L.reserveD.replace("{h}", `${Math.round(op.holdMin / 6) / 10} h`)} onClick={() => guard(coal, label(key), () => send({ act: "reserve", target: key, on: !on }))}>{on ? L.inReserve : L.reserve}</button>}
      </div>
    );
  };
  type Fl = OpFlight & { key: string; opened: boolean };
  // ——— packages, Mode 1 and squawk (Tommy 16/12, anteprima pagina-evento-pacchetti-v13) ———
  const openedSq = st.flights.map((f) => ({ key: f.key, coal: f.coal, pack: f.pack }));
  const sqm = useMemo(() => squawks(op, openedSq), [op, st.flights]);   // eslint-disable-line react-hooks/exhaustive-deps
  const m1 = useMemo(() => modes1(op, st.flights.map((f) => ({ key: f.key, task: f.task })), (t) => TASKS.some((x) => x.id.toLowerCase() === t.trim().toLowerCase())), [op, st.flights]);
  const packs = op.packs ?? [];
  const packOf = (f: { pack?: string; coal: Coal }) => (f.pack && packs.some((k) => k.id === f.pack && k.coal === f.coal) ? f.pack : undefined);
  const mcOf = (k: Pack) => allFlights.find((f) => f.key === k.mc);
  const yel = (code: string) => { const i = code.indexOf("X"); return i < 0 ? <b>{code}</b> : <b>{code.slice(0, i)}<span className="ylw">{code.slice(i)}</span></b>; };
  // "Assegna target" (Tommy 19/12): the targets of the flight, closed by default, with who chose them.
  const tgtList = (key: string) => {
    const list = (st.tgts ?? []).filter((x) => x.flight === key); if (!list.length) return null;
    return <details className="ftgt"><summary>{L.tgt.h} · {list.length}</summary><ul>{list.map((x) => <li key={x.id}><b>{x.name}</b><small> · {x.kind === "ed" ? L.tgt.ed : x.kind === "cmd" ? L.tgt.cmd : L.tgt.by.replace("{n}", x.byName)}</small></li>)}</ul></details>;
  };
  const flightCard = (f: Fl) => {
    const full = Array.from({ length: f.size }).every((_, i) => who(f.key, i));
    const mineHere = mine?.flight === f.key;
    const by = f.opened ? st.flights.find((x) => x.key === f.key)?.by : undefined;
    const pend = f.opened ? st.reqs?.find((x) => x.flight === f.key) : undefined;
    const pk = packs.find((k) => k.id === packOf(f));
    const isMc = !!pk && pk.mc === f.key;
    const sq = flightMask(sqm, f.key);
    return (
      <article key={f.key} className={`flc${f.opened ? " dyn" : ""}${mineHere ? " mine" : ""}`}>
        <h4><span>{flightName(f)}{isMc && <span className="mctag on">MC</span>}{keptTag(f.key)}</span><span className={`kindtag ${f.opened ? "dy" : "fx"}`}>{f.opened ? E.dynamic : E.fixed}</span></h4>
        <p className="ac">{f.aircraft} · <span title={taskText(f.task, lang)}>{f.task}</span>{f.task2 ? <> / <span title={taskText(f.task2, lang)}>{f.task2}</span></> : null}{by ? <span className="by"> · {L.openedBy} {byName(by)}</span> : ""}</p>
        {f.objective && <p className="obj">{L.objectiveL}: {f.objective}</p>}
        {tgtList(f.key)}
        {(m1[f.key] || sq) && <p className="iff">Mode 1: <b>{m1[f.key] ?? "—"}</b>{sq && <> · Squawk: {yel(sq)}</>}</p>}
        {Array.from({ length: f.size }, (_, i) => seatRow(f.key, i, f.coal, `${f.number}-${i + 1}`, `${flightName(f)}-${i + 1}`))}
        {reserveLine(f.key, f.coal, full)}
        {pend && <p className="fepend">⏳ {L.fe.pending.replace("{x}", `${pend.aircraft} · ${tks(pend)}`)}</p>}
        {f.opened && open && me && (by === me.id || st.me?.edit) && <button type="button" className="btn s o fedit" onClick={() => { setFeMsg(""); setFe({ key: f.key, coal: f.coal, aircraft: f.aircraft, name: f.name, number: f.number, size: f.size, task: f.task, task2: f.task2 ?? "", objective: f.objective ?? "", why: "" }); }}>{L.fe.btn}</button>}
      </article>
    );
  };
  // Filters (Tommy 15/12): only open seats, modules (multiple choice, "Nessuno" on top), role.
  const roles = [...new Set(allFlights.map((f) => f.task))];
  const acList = [...new Set(allFlights.map((f) => f.aircraft))].sort();
  const acOk = (a: string) => !mods.length || mods.includes(a) || (mods.includes("@mine") && ownsAircraft(a, modules));
  const shown = (f: Fl) => acOk(f.aircraft) && (!role || f.task === role) && (!onlyFree || Array.from({ length: f.size }).some((_, i) => !who(f.key, i)));
  const openCard = (c: Coal, rule: DynRule, pack: string | undefined, nOpen: number, where?: string) => {
    const can = canAct(c) && (staff || fitsSeat(rule.for, { level: me?.level, roles: st.me?.roles })) && (rule.max == null || nOpen < rule.max);
    if (!can) return open && rule.max != null && nOpen >= rule.max ? <p key="max" className="openf">{L.maxReached}</p> : null;
    return <div key="open" className="openf">
      <b>{E.openDyn}</b>
      <span>{rule.max == null ? L.openD : (where ? E.leftIn.replace("{p}", where) : L.left).replace("{n}", String(rule.max - nOpen))}{rule.aircraft.length ? <><br />{L.allowed}: {rule.aircraft.join(", ")}</> : null}</span>
      <button type="button" className="btn s" onClick={() => { const list = rule.aircraft.length ? rule.aircraft : ALL_AIRCRAFT; const a = list.find((x) => ownsAircraft(x, modules)) ?? list[0]; setForm({ coal: c, aircraft: a, name: dcsDefaults(a)[0], number: 1, size: rule.perFlight, task: "CAS", task2: "", objective: "", pos: 1, pack }); }}>+ {L.openFl}</button>
    </div>;
  };
  const group = (c: Coal, key: string, title: React.ReactNode, list: Fl[], rule: DynRule | undefined, pack: string | undefined, extra?: React.ReactNode, where?: string) => {
    const nOpen = st.flights.filter((f) => (f.coal ?? "blue") === c && (packOf({ pack: f.pack, coal: c }) ?? "") === (pack ?? "")).length;
    const cards = list.filter(shown);
    if (!list.length && !rule) return null;
    return <details key={key} className="fold pkf" open={!closedG.includes(key)} onToggle={(e) => { const o = (e.target as HTMLDetailsElement).open; setClosedG((x) => (o ? x.filter((y) => y !== key) : [...new Set([...x, key])])); }}>
      <summary>{title} <span className="fold-n">{list.length}</span>{extra}</summary>
      <div className="fl">
        {cards.map(flightCard)}
        {rule && openCard(c, rule, pack, nOpen, where)}
      </div>
      {!cards.length && list.length > 0 && <p className="meta">{E.noMatch}</p>}
    </details>;
  };
  const supTable = (c: Coal) => {
    const sup = op.support.filter((x) => x.coal === c && (!mods.length || mods.includes("@sup")) && (!onlyFree || !who(supportKey(x.id), 0)));
    if (!op.support.some((x) => x.coal === c)) return null;
    return <details key={`sup-${c}`} className="fold pkf" open>
      <summary>{L.support} <span className="fold-n">{op.support.filter((x) => x.coal === c).length}</span></summary>
      <div className="suptw"><table className="suptab">
        <thead><tr><th>{E.type}</th><th>{L.callsign}</th><th>{E.pack}</th><th>{E.position}</th><th>{E.operator}</th><th>{E.notes}</th><th /></tr></thead>
        <tbody>{sup.map((x) => {
          const key = supportKey(x.id), r = who(key, 0), isMe = !!r && r.id === me?.id;
          const h = holds.find((y) => y.target === key);
          const nr = st.reserves.filter((y) => y.target === key);
          const onR = nr.some((y) => y.user === me?.id);
          const pk = packs.find((k) => k.id === x.pack);
          return <tr key={x.id} className={isMe ? "you" : ""}>
            <td><span className="roletag">{roleName(x.role, lang).toUpperCase()}</span></td>
            <td><b>{x.callsign}{x.number ? ` ${x.number}` : ""}</b>{keptTag(key)}</td>
            <td>{pk ? pk.name : "—"}</td>
            <td>{x.station || "—"}</td>
            <td>{isMe ? <b>{r!.name} <i className="tu">({E.you})</i></b> : r ? <b>{r.name}</b> : <span className="free">{E.freeSeat}</span>}{nr.length ? <small className="rq"> · {nr.length} {L.inRes}</small> : null}</td>
            <td className="meta">{x.note ?? ""}</td>
            <td>{dks ? open && !r && dksLink(DX.take) : canAct(c) && fits(key) && !isMe && (!r ? (!h || h.user === me?.id) && takeBtn(key, 0, c, `${roleName(x.role, lang)} ${x.callsign}`, h?.user === me?.id)
              : <button type="button" className={`btn s o${onR ? " on" : ""}`} disabled={busy} onClick={() => guard(c, `${roleName(x.role, lang)} ${x.callsign}`, () => send({ act: "reserve", target: key, on: !onR }))}>{onR ? L.inReserve : L.reserve}</button>)}</td>
          </tr>;
        })}</tbody>
      </table></div>
    </details>;
  };
  // Pannello ATC (Tommy 16/12): ATC, Commander and editor; one table, packages as group rows, only occupied seats.
  const atcPanel = (c: Coal) => {
    const rows = (fl: Fl[]) => fl.flatMap((f) => Array.from({ length: f.size }, (_, i) => ({ f, i, r: who(f.key, i) })).filter((x) => x.r));
    const grp = [...packs.filter((k) => k.coal === c).map((k) => ({ key: k.id, k, fl: allFlights.filter((f) => f.coal === c && packOf(f) === k.id) })),
      { key: `_${c}`, k: undefined as Pack | undefined, fl: allFlights.filter((f) => f.coal === c && !packOf(f)) }].map((g) => ({ ...g, seats: rows(g.fl) })).filter((g) => g.seats.length);
    return <details key={`atc-${c}`} className="fold pkf" data-guide="event/atc">
      <summary>{E.atc} <span className="meta nocap">{E.atcD}</span></summary>
      {grp.length ? <div className="suptw"><table className="atctab">
        <colgroup><col style={{ width: "20%" }} /><col style={{ width: "24%" }} /><col style={{ width: "16%" }} /><col style={{ width: "16%" }} /><col style={{ width: "12%" }} /><col style={{ width: "12%" }} /></colgroup>
        <thead><tr><th>{L.callsign}</th><th>{E.pilot}</th><th>{L.aircraft}</th><th>Task</th><th>Mode 1</th><th>Mode 3/A</th></tr></thead>
        {grp.map((g) => {
          const shut = atcShut.includes(g.key), mc = g.k ? mcOf(g.k) : undefined;
          return <tbody key={g.key}>
            <tr className="grh"><td colSpan={6}><button type="button" className={`pkarw${shut ? " shut" : ""}`} aria-expanded={!shut} onClick={() => setAtcShut((x) => (shut ? x.filter((y) => y !== g.key) : [...x, g.key]))} />
              <b>{g.k ? `${E.pack} ${g.k.name}` : E.noPack}</b> <span className="meta">{g.seats.length}</span>{mc && <> <span className="mctag on">MC</span> <b>{flightName(mc)}-1</b></>}</td></tr>
            {!shut && g.seats.map(({ f, i, r }) => <tr key={`${f.key}-${i}`}><td>{flightName(f)}-{i + 1}</td><td>{r!.name}</td><td>{f.aircraft}</td><td>{f.task}</td><td>{m1[f.key] ?? "—"}</td><td>{seatSquawk(sqm, f.key, i) || "—"}</td></tr>)}
          </tbody>;
        })}
      </table></div> : <p className="meta">{E.atcNone}</p>}
    </details>;
  };
  const coalCol = (c: Coal) => {
    const all = allFlights.filter((f) => f.coal === c);
    const taken = st.rows.filter((r) => r.flight && (allFlights.find((f) => f.key === r.flight)?.coal ?? op.support.find((s) => supportKey(s.id) === r.flight)?.coal) === c).length;
    const s = seats(op, c, st.flights.map((f) => ({ ...f, id: f.key, coal: (f.coal as Coal) ?? "blue", by: f.by })), taken);
    const supTotal = op.support.filter((x) => x.coal === c).length;
    const label2 = s.total ? `${taken} / ${s.total + supTotal}` : `${taken}`;
    const nRes = st.reserves.filter((r) => (allFlights.find((f) => f.key === r.target)?.coal ?? op.support.find((x) => supportKey(x.id) === r.target)?.coal) === c).length;
    const other = pvp && myCoal && myCoal !== c;
    const pks = packs.filter((k) => k.coal === c);
    const sup = (k: Pack) => op.support.filter((x) => x.pack === k.id);
    return (
      <div key={c} className={`oside ${c === "blue" ? "b" : "r"}`}>
        <h3 data-guide={pvp ? "event/pvp" : undefined}><span>{pvp && <span className={`opl ${c === "blue" ? "b" : "r"}`}>{T.coal[c].toUpperCase()}</span>} {pvp ? T.coalLong[c] : L.flights}</span><small>{label2} {L.seats}{nRes ? ` · ${nRes} ${L.inRes}` : ""}</small></h3>
        <div className="pkgs" data-guide="event/dyn">
          {pks.length > 0 ? <>
            {pks.map((k) => { const mc = mcOf(k), js = sup(k); return group(c, k.id, <>{E.pack} {k.name}</>, all.filter((f) => packOf(f) === k.id), ruleOf(op, c, k.id), k.id,
              <span className="pkx">{mc && <><span className="mctag on">MC</span> <b>{flightName(mc)}-1</b></>}{js.length > 0 && <span className="meta"> · {js.map((x) => `${roleName(x.role, lang)} ${x.callsign}${x.number ? ` ${x.number}` : ""}`).join(", ")}</span>}
                {packMask(sqm, k.id) && <span className="meta"> · {E.packSq} </span>}{packMask(sqm, k.id) && yel(packMask(sqm, k.id))}</span>, k.name); })}
            {group(c, `_${c}`, E.noPack, all.filter((f) => !packOf(f)), ruleOf(op, c), undefined)}
          </> : <>
            {group(c, `fx-${c}`, E.fixedH, all.filter((f) => !f.opened), undefined, undefined)}
            {(ruleOf(op, c) || all.some((f) => f.opened)) && group(c, `dy-${c}`, L.dyn, all.filter((f) => f.opened), ruleOf(op, c), undefined)}
          </>}
          {supTable(c)}
          {(canEdit || (!!mySup && /^(atc|commander)$/i.test(mySup.role.trim()))) && atcPanel(c)}
        </div>
        {other && <p className="meta hint">{L.otherSide.replace("{c}", T.coal[myCoal!])}</p>}
      </div>
    );
  };

  const rsvp = (["yes", "maybe", "no"] as const).map((k, i) => ({ k, label: L.rsvp[i], names: st.rows.filter((r) => r.rsvp === k).map((r) => r.name), rows: st.rows.filter((r) => r.rsvp === k) }));
  const nameList = (rows: { id: string; name: string }[]) => rows.map((r, i) => <span key={r.id} className={omni.has(r.id) ? "omni-n" : undefined}>{i ? ", " : ""}{r.name}{eye(r.id)}</span>);
  const myFl = mine?.flight ? allFlights.find((f) => f.key === mine.flight) : undefined;
  const mySup = mine?.flight ? op.support.find((x) => supportKey(x.id) === mine.flight) : undefined;
  const myRes = st.reserves.filter((r) => r.user === me?.id);
  const canEdit = !!me && (st.me?.edit ?? mayEdit(op, me));
  const [isTest, setIsTest] = useState(!!ev.test);
  const canRepost = !!me && (staff || op.editor === me.id);
  // The guide: only for who may sign up to this event or edit it (Tommy 8/12).
  const guideOk = !!me && (canEdit || !!mine || mayJoin(ev, me.level));
  const formRule = form ? ruleOf(op, form.coal, form.pack) ?? op.dyn.find((r) => r.coal === form.coal) : undefined;
  const groups = allies.filter((g) => ev.access?.includes(g.role) && !g.role.startsWith("-")).map((g) => g.name);
  const collabNames = (st.collab ?? []).map((x) => x.name);
  // "Solo la propria coalizione" (Tommy 15/12): until the other side opens, each pilot sees only their coalition.
  const ownOnly = pvp && !!op.ownSide && !otherOpen && !st.see?.all && !canEdit;
  const visCoals = ownOnly ? (myCoal ? [myCoal] : side ? [side] : []) : op.coals;
  const freeSeats = allFlights.filter((f) => visCoals.includes(f.coal)).reduce((a, f) => a + Array.from({ length: f.size }).filter((_, i) => !who(f.key, i)).length, 0)
    + op.support.filter((x) => visCoals.includes(x.coal) && !who(supportKey(x.id), 0)).length;
  const nResAll = st.reserves.length;
  return (
    <>
      {((op.joint && groups.length > 0) || (collabNames.length > 0 && canEdit)) && <p className="opgroups meta">
        {op.joint && groups.length > 0 && <span>{L.jointWith.replace("{g}", groups.join(", "))}</span>}
        {collabNames.length > 0 && canEdit && <span>{L.collabs}: {collabNames.join(", ")}</span>}
      </p>}
      {((mine?.flight || myRes.length > 0) || canEdit) && <div className="opbar">
      {(mine?.flight || myRes.length > 0) && <div className={`opme c-${myCoal ?? "blue"}`}>
        {pvp && myCoal && <span className={`opl ${myCoal === "blue" ? "b" : "r"}`}>{T.coal[myCoal].toUpperCase()}</span>}
        <span>{mine?.flight ? <>✓ {L.signedAs} <b>{myFl ? `${flightName(myFl)}-${(mine.slot ?? 0) + 1} · ${myFl.aircraft} · ${tks(myFl)}` : mySup ? `${roleName(mySup.role, lang)} ${mySup.callsign}${mySup.number ? ` ${mySup.number}` : ""}` : label(mine.flight)}</b>
          {myFl && (() => { const k = packs.find((x) => x.id === packOf(myFl)); const sq = seatSquawk(sqm, myFl.key, mine.slot ?? 0); return <>
            {k && <> · {E.pack} {k.name}{k.mc === myFl.key && <> <span className="mctag on">MC</span></>}</>}
            {m1[myFl.key] && <> · Mode 1: <b>{m1[myFl.key]}</b></>}{sq && <> · Squawk: <b>{sq}</b></>}</>; })()}</> : null}
          {myRes.length > 0 && <>{mine?.flight ? " · " : ""}{L.resOn} <b>{myRes.map((r) => label(r.target)).join(", ")}</b></>}</span>
        {open && (dks ? <span className="wrow">{dksLink(DX.changeSeat, "btn s o")}{dksLink(DX.leave, "btn s o")}</span>
          : <span className="wrow"><a className="btn s o" href="#voli">{L.change}</a>{mine?.flight && <button type="button" className="btn s o" disabled={busy} onClick={() => leaveGuard(() => send({ act: "leave" }))}>{L.leave}</button>}</span>)}
      </div>}
      {canEdit && <details className="foldh boxh optools"><summary>{E.tools} <span className="meta nocap">{E.toolsD}</span></summary>
      <p className="opedit" data-guide="event-edit/manage">{guideOk && <GuideButton topic="event-edit" lang={lang} label={L.guide} />}<a className="btn s o" href={`/${lang}/operazioni/nuovo?id=${encodeURIComponent(ev.id)}`}>✎ {L.edit}</a>
        {dks && <button type="button" className="btn s o" disabled={dksMsg === "busy"} onClick={() => dksAct("sync")}>{DX.resync}</button>}
        {dks && <button type="button" className="btn s o" disabled={dksMsg === "busy"} onClick={() => setUnlinkAsk(true)}>{DX.unlink}</button>}
        {canRepost && (!dks || dks.announce) && <button type="button" className="btn s o" disabled={repost === "busy"} onClick={() => { setRepost("busy"); fetch(`/api/events/${encodeURIComponent(ev.id)}/discord`, { method: "POST" }).then((r) => setRepost(r.ok ? "ok" : "err")).catch(() => setRepost("err")); }}>↻ {L.repost}</button>}
        {op.campaign && !op.campaignClosed && <button type="button" className="btn s o" onClick={() => setCloseAsk(true)}>{E.closeCamp}</button>}
        {staff && <button type="button" className="btn s o" onClick={() => setEvAsk(ev.cancelled ? "restore" : "cancel")}>{ev.cancelled ? E.restoreEv : E.cancelEv}</button>}
        {staff && <button type="button" className="btn s o dz" onClick={() => setEvAsk("delete")}>{E.delEv}</button>}
        <span className="meta">{dksMsg === "err" ? DX.resyncErr : repost === "ok" ? L.reposted : repost === "err" ? L.repostErr : L.editNote}</span></p>
      {staff && <p className="opedit"><label className="meta" title={lang === "en" ? "Stays on the site but does not count for statistics, attendance, medals or medal announcements" : "Resta sul sito ma non conta per statistiche, presenze, medagliere e annunci medaglie"}><input type="checkbox" checked={isTest} disabled={busy} onChange={(e) => { const v = e.target.checked; setIsTest(v); fetch("/api/zone/stats", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ act: "test", event: ev.id, on: v }) }).then((r) => { if (!r.ok) setIsTest(!v); }).catch(() => setIsTest(!v)); }} /> {lang === "en" ? "Test event (excluded from statistics, attendance and medals)" : "Evento di test (escluso da statistiche, presenze e medagliere)"}</label></p>}
      {canEdit && !over && st.see?.lab && <details className="opmanage fold" data-guide="event-edit/manage"><summary>{L.apollo}</summary><p className="meta">{L.apolloD}</p>
        <div className="opmod"><input value={apUrl} placeholder="https://discord.com/channels/…" onChange={(e) => setApUrl(e.target.value)} /><button type="button" className="btn s" disabled={busy || !apUrl.trim()} onClick={importApollo}>{busy ? "…" : L.apolloGo}</button></div>
        {apRep === "err" && <p className="warn">{L.apolloErr}</p>}
        {apRep && apRep !== "err" && <ul className="meta">{([["done", L.apolloDone], ["already", L.apolloAlready], ["denied", L.apolloDenied], ["unmatched", L.apolloNone]] as const).map(([k, t]) => apRep[k].length > 0 && <li key={k}><b>{t} ({apRep[k].length}):</b> {apRep[k].join(", ")}</li>)}</ul>}
      </details>}
      {canEdit && !over && dks && (() => {
        const people = st.rows.filter((r) => r.flight || r.rsvp === "yes" || r.rsvp === "maybe");
        const seatName = (r: { flight: string | null; slot: number | null }) => { const x = seatsOf(op, st).find((y) => y.key === r.flight); return x ? (x.size > 1 ? `${x.label}-${(r.slot ?? 0) + 1}` : x.label) : L.noSeat; };
        return people.length > 0 && <details className="opmanage fold" data-guide="event-edit/manage"><summary>{DX.manageRo} <span className="fold-n">{people.length}</span></summary><p className="meta">{DX.manageRoD}</p>
          <ul>{people.map((r) => <li key={r.id}><b>{r.name}</b> <span className="meta">{seatName(r)}{r.rsvp === "maybe" ? ` · ${L.rsvp[1]}` : ""}</span></li>)}</ul></details>;
      })()}
      {canEdit && !over && !dks && (() => {
        // Editor, officers and warrants: move or remove anyone who answered (Tommy 6/12).
        const seats = seatsOf(op, st);
        const label = (key: string | null, slot: number | null) => { const x = seats.find((y) => y.key === key); return x ? (x.size > 1 ? `${x.label}-${(slot ?? 0) + 1}` : x.label) : L.noSeat; };
        const free = seats.flatMap((x) => Array.from({ length: x.size }, (_, i) => i).filter((i) => !st.rows.some((r) => r.flight === x.key && r.slot === i)).map((i) => ({ v: `${x.key}|${i}`, t: `${pvp ? `${T.coal[x.coal]} · ` : ""}${x.size > 1 ? `${x.label}-${i + 1}` : x.label}` })));
        const people = st.rows.filter((r) => r.flight || r.rsvp === "yes" || r.rsvp === "maybe");
        return people.length > 0 && <details className="opmanage fold" data-guide="event-edit/manage"><summary>{L.manage} <span className="fold-n">{people.length}</span></summary><p className="meta">{L.manageD}</p>
          {pvp && st.see?.editor && st.see.list && (st.see.list.staff || !!st.see.list.roles?.length) && <p className="meta">👁 {L.seeAllAlso}: {[st.see.list.staff ? "officer + warrant" : "", ...(st.see.list.roles ?? []).map((id) => PARTICIPANT_ROLES.find((x) => x[0] === id)?.[lang === "en" ? 2 : 1] ?? id)].filter(Boolean).join(", ")}</p>}
          <ul>{people.map((r) => <li key={r.id} className={omni.has(r.id) ? "omni-n" : undefined}><b>{r.name}{eye(r.id)}</b> <span className="meta">{r.coal && pvp ? `${T.coal[r.coal as Coal]} · ` : ""}{label(r.flight, r.slot)}</span>
            <span className="wrow"><select value={moveTo[r.id] ?? ""} onChange={(e) => setMoveTo({ ...moveTo, [r.id]: e.target.value })}><option value="">{L.moveTo}</option>{free.map((f) => <option key={f.v} value={f.v}>{f.t}</option>)}</select>
              <button type="button" className="btn s" disabled={busy || !moveTo[r.id]} onClick={() => { const [flight, slot] = moveTo[r.id].split("|"); send({ act: "take", as: r.id, flight, slot: Number(slot) }); setMoveTo({ ...moveTo, [r.id]: "" }); }}>{L.move}</button>
              {r.flight && <button type="button" className="btn s o" disabled={busy} onClick={() => send({ act: "leave", as: r.id })}>{L.remove}</button>}
              {pvp && st.see?.editor && r.id !== me?.id && <label className="omni-t" title={L.seeAllT}><input type="checkbox" checked={omni.has(r.id)} disabled={busy} onChange={(e) => send({ act: "seeall", user: r.id, on: e.target.checked })} /> 👁 {L.seeAll}</label>}</span></li>)}</ul></details>;
      })()}
      </details>}
      </div>}

      {files.length > 0 && <details className="foldh boxh opfiles-sec" id="file" data-guide="event/files" open>
        <summary>{L.files} <span className="fold-n">{files.length}</span>{guideOk && <GuideButton topic="event" section="files" lang={lang} label={L.guide} />}</summary>
        {files.some((f) => f.vis === "all") && <><p className="wlab">{L.forAll}</p><div className="ftiles">{files.filter((f) => f.vis === "all").map(tile)}</div></>}
        {pvp && files.some((f) => f.vis !== "all") && <>
          <div className="ctabs" role="tablist">{op.coals.map((c) => <button type="button" role="tab" key={c} aria-selected={tab === c} className={`c-${c}${tab === c ? " on" : ""}`} onClick={() => setTab(c)}>{T.coal[c]} · {files.filter((f) => f.vis === c).length} file</button>)}</div>
          {coalTab(tab)}
        </>}
      </details>}

      {/* Closed by default (Tommy 19/12): the map loads when the section is opened. */}
      {op.map?.on && me && <details className="foldh boxh opintel-sec" id="intel" data-guide="event/intel" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open) setIntelSeen(true); }}>
        <summary>Intel{guideOk && <GuideButton topic="intel-map" lang={lang} label={L.guide} />}
          {intelSeen && <button type="button" className="ghelp" onClick={(e) => { e.preventDefault(); e.stopPropagation(); const d = e.currentTarget.closest("details"); if (d) d.open = true; window.dispatchEvent(new Event("527th-intel-expand")); }}><span className="gq" aria-hidden>⛶</span> {lang === "en" ? "Expand" : "Espandi"}</button>}</summary>
        {intelSeen && <EventIntel ev={ev} lang={lang} />}
      </details>}

      <section className="opboard" id="voli">
        <details className="foldh boxh" open>
        <summary>{L.flights} {visCoals.length > 0 && <span className="meta nocap">{one(E.freeN.replace("{n}", String(freeSeats)))}{nResAll ? ` · ${nResAll} ${L.inRes}` : ""}</span>}{guideOk && <GuideButton topic="event" section="seats" lang={lang} label={L.guide} />}</summary>
        {dks && <div className="dks-banner"><span className="dks-tag">DKS</span><span>{DX.banner}</span></div>}
        {dks && open && mine?.rsvp === "yes" && !dks.answers?.includes(mine.id) && <p className="meta dks-pend">🎯 {DX.pendingMe} {dksLink(DX.take)}</p>}
        {dks && open && mine?.rsvp === "no" && dks.answers?.includes(mine.id) && <p className="warn">{DX.noToo}</p>}
        <div className="oprsvp big" data-guide="event/answers">
          {rsvp.map((x) => <button type="button" key={x.k} className={`${x.k}${mine?.rsvp === x.k ? " on" : ""}`} disabled={!open || busy} onClick={() => send({ act: "rsvp", rsvp: x.k })}>{mine?.rsvp === x.k ? "✓ " : ""}{x.label} <b>{x.names.length}</b></button>)}
          {me === null && !ev.cancelled && !over && <button type="button" className="btn s" onClick={() => login(`/${lang}/operazioni/${ev.id}`)}>{L.login}</button>}
        </div>
        {open && mine && seatless(mine) && seatExpected(op) && <div className="seatbar" data-guide="event/seatbar">
          <span>⚠ {L.seatBar}{seatDl ? ` ${L.seatBy.replace("{d}", fmtWhen(seatDl))}` : ""}</span>
          <button type="button" className="btn s" onClick={goSeats}>{L.seatGo}</button>
        </div>}
        <div className="filt">
          <span className="lbl">{L.filter}</span>
          <button type="button" className={`chip${onlyFree ? " on" : ""}`} onClick={() => setOnlyFree(!onlyFree)}>{L.onlyFree}</button>
          <details className="msel">
            <summary className={`chip${mods.length ? " on" : ""}`}>{E.modules}: {mods.length ? mods.map((m) => (m === "@mine" ? E.myMods : m === "@sup" ? L.support : m)).join(", ") : E.allMods} ▾</summary>
            <div className="mselp">
              <button type="button" className="mnone" onClick={() => setMods([])}>{E.noneFilter}</button>
              {me && <label><input type="checkbox" checked={mods.includes("@mine")} onChange={() => setMods((x) => (x.includes("@mine") ? x.filter((y) => y !== "@mine") : [...x, "@mine"]))} /> {E.myMods}</label>}
              {acList.map((a) => <label key={a}><input type="checkbox" checked={mods.includes(a)} onChange={() => setMods((x) => (x.includes(a) ? x.filter((y) => y !== a) : [...x, a]))} /> {a} <span className="meta">{allFlights.filter((f) => f.aircraft === a).length}</span></label>)}
              {op.support.length > 0 && <label><input type="checkbox" checked={mods.includes("@sup")} onChange={() => setMods((x) => (x.includes("@sup") ? x.filter((y) => y !== "@sup") : [...x, "@sup"]))} /> {L.support}</label>}
            </div>
          </details>
          {roles.length > 1 && <select className="chip fr" value={role} onChange={(e) => setRole(e.target.value)} aria-label={E.role}><option value="">{E.role}: {L.all}</option>{roles.map((r) => <option key={r}>{r}</option>)}</select>}
        </div>
        {err && <p className="warn">{err}</p>}
        {st.me?.edit && !!st.reqs?.length && <div className="fereq" data-guide="event/flightreq">
          <h3>{L.fe.reqT} · {st.reqs.length}</h3>
          {st.reqs.map((q) => <div key={q.id} className="fereqi">
            <span><b>{q.label}</b> · {L.fe.reqBy.replace("{n}", q.byName)}, {fmtWhen(Date.parse(q.at))}</span>
            <span className="arr">{[q.aircraft !== q.from.aircraft ? `${q.from.aircraft} → ${q.aircraft}` : "", tks(q) !== tks(q.from) ? `${tks(q.from)} → ${tks(q)}` : ""].filter(Boolean).join(" · ")}</span>
            {q.why && <span className="meta">«{q.why}»</span>}
            {q.missing?.map((n) => <span key={n} className="warnx">⚠ {L.fe.noMod.replace("{n}", n).replace("{a}", q.aircraft)}</span>)}
            <div className="wrow"><button type="button" className="btn s" disabled={busy} onClick={() => void send({ act: "flight-req", id: q.id, ok: true }).then(loadOp)}>{L.fe.ok}</button><button type="button" className="btn s o" disabled={busy} onClick={() => void send({ act: "flight-req", id: q.id, ok: false }).then(loadOp)}>{L.fe.no}</button></div>
          </div>)}
        </div>}
        {ownOnly && !myCoal && !side ? <div className="sidepick" data-guide="event/pvp">
          <p className="meta">{E.pickSide}</p>
          <div className="sidecards">{op.coals.map((c) => <button type="button" key={c} className={`sidec c-${c}`} onClick={() => setSideAsk(c)}>
            <span className={`opl ${c === "blue" ? "b" : "r"}`}>{T.coal[c].toUpperCase()}</span><b>{T.coalLong[c]}</b>
            <span className="meta">{E.signedN.replace("{n}", String(st.rows.filter((r) => r.coal === c && r.flight).length))}</span></button>)}</div>
        </div> : <div id="voli-posti" className={`sides${pvp && !ownOnly ? "" : " one"}${pvp ? " pvp" : ""}`} data-guide="event/seats">{(ownOnly ? [myCoal ?? side!] : op.coals).map(coalCol)}</div>}
        {ownOnly && !myCoal && side && <p className="meta"><button type="button" className="lnk" onClick={() => setSide(null)}>{E.otherSide}</button></p>}
        </details>
        <details className="foldh boxh opwho-sec" open={!over}>
        <summary>{L.answered} <span className="meta nocap">{E.answeredS.replace("{y}", String(rsvp[0].names.length)).replace("{m}", String(rsvp[1].names.length)).replace("{n}", String(rsvp[2].names.length))}</span></summary>
        <div className="opwho" data-guide="event/answers">
          {rsvp.map((x) => <div key={x.k} className={x.k}><b>{x.label} · {x.names.length}</b>{x.k === "yes" && dks ? (() => {
            const onDks = x.rows.filter((r) => dks.answers?.includes(r.id)), toTake = x.rows.filter((r) => !dks.answers?.includes(r.id));
            const withSeat = onDks.filter((r) => r.flight || dks.seated?.includes(r.id));
            return <>{DX.withSeat.replace("{n}", String(withSeat.length))}{onDks.length ? ": " : ""}{nameList(onDks)}
              {toTake.length > 0 && <><br /><span className="dks-take">{DX.toTake.replace("{n}", String(toTake.length))} {nameList(toTake)}</span></>}</>;
          })() : x.k === "yes" ? <>{L.haveSeat.replace("{n}", String(st.rows.filter((r) => r.rsvp === "yes" && r.flight).length))}{x.names.length ? ": " : ""}{nameList(x.rows)}</> : x.names.length ? nameList(x.rows) : "—"}</div>)}
        </div>
        </details>
      </section>

      {sideAsk && (
        <div className="opmodal" role="dialog" aria-modal>
          <div className="opmodal-box">
            <h3>{E.sideT}</h3>
            <p>{E.sideQ.replace("{c}", T.coal[sideAsk].toLowerCase())}</p>
            <div className="wrow"><button type="button" className="btn s o" onClick={() => setSideAsk(null)}>{L.no}</button><button type="button" className="btn s" onClick={() => { setSide(sideAsk); setSideAsk(null); }}>{L.yes}</button></div>
          </div>
        </div>
      )}
      {evAsk && (
        <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && !busy && setEvAsk("")}>
          <div className="opmodal-box evwarn">
            <h3>⚠ {{ cancel: E.cancelT, restore: E.restoreT, delete: E.delT }[evAsk]}</h3>
            <p>{{ cancel: E.cancelQ, restore: E.restoreQ, delete: E.delQ }[evAsk].replace("{t}", ev.title)}</p>
            {evAsk !== "restore" && <p className="warn">{evAsk === "cancel" ? E.cancelNote : E.delNote}</p>}
            <div className="wrow"><button type="button" className="btn s o" disabled={busy} onClick={() => setEvAsk("")}>{lang === "en" ? "Back" : "Indietro"}</button>
              <button type="button" className={evAsk === "restore" ? "btn s" : "btn s danger"} disabled={busy} onClick={async () => {
                setBusy(true);
                const r = evAsk === "delete"
                  ? await fetch(`/api/zone/events?id=${encodeURIComponent(ev.id)}`, { method: "DELETE" }).catch(() => null)
                  : await fetch("/api/zone/events", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: ev.id, cancelled: evAsk === "cancel" }) }).catch(() => null);
                setBusy(false);
                if (!r?.ok) { setEvAsk(""); setErr(L.err.source); return; }
                if (evAsk === "delete") location.href = `/${lang}/operazioni`; else location.reload();
              }}>{{ cancel: E.cancelEv, restore: E.restoreEv, delete: E.delEv }[evAsk]}</button></div>
          </div>
        </div>
      )}
      {closeAsk && (
        <div className="opmodal" role="dialog" aria-modal>
          <div className="opmodal-box">
            <h3>{E.closeT}</h3>
            <p>{E.closeQ.replace("{c}", op.campaign?.name ?? "")}</p>
            <p className="warn">⚠ {E.closeNote}</p>
            <div className="wrow"><button type="button" className="btn s o" onClick={() => setCloseAsk(false)}>{L.no}</button><button type="button" className="btn s" disabled={busy} onClick={async () => { setBusy(true); const r = await fetch("/api/zone/campaign", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id }) }).catch(() => null); setBusy(false); setCloseAsk(false); if (r?.ok) location.reload(); else setErr(L.err.source); }}>{E.closeOk}</button></div>
          </div>
        </div>
      )}
      {confirmed && <ConfirmPopup ev={ev} lang={lang} flights={st.flights} flightKey={confirmed.key} slot={confirmed.slot} pilot={mine?.name ?? me?.name ?? ""} onClose={() => setConfirmed(null)} />}
      {seatAsk && (
        <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && setSeatAsk(false)}>
          <div className="opmodal-box seatask">
            <h3>{L.seatT}</h3>
            <p className="meta">{L.seatP}</p>
            <div className="seatgo"><button type="button" className="btn" onClick={goSeats}>{L.seatGo}</button></div>
            <div className="seatfoot"><span className="meta">{L.seatKept}</span><button type="button" className="later" onClick={() => setSeatAsk(false)}>{L.seatLater}</button></div>
          </div>
        </div>
      )}
      {fe && (() => {
        const f = st.flights.find((x) => x.key === fe.key);
        if (!f) return null;
        const rule = ruleOf(op, fe.coal, f.pack) ?? op.dyn.find((r) => r.coal === fe.coal) ?? op.dyn[0];
        const others = st.rows.some((r) => r.flight === f.key && r.id !== me?.id);
        const staffHere = !!st.me?.edit;
        const lockAc = others && !staffHere;
        const used = Math.max(1, ...st.rows.filter((r) => r.flight === f.key && r.slot != null).map((r) => r.slot! + 1));
        const changed = fe.aircraft !== f.aircraft || fe.task !== f.task || fe.task2 !== (f.task2 ?? "");
        const acs = [...new Set([f.aircraft, ...(rule?.aircraft.length ? rule.aircraft : ALL_AIRCRAFT)])];
        const save = async () => {
          setBusy(true); setFeMsg("");
          const r = await fetch("/api/zone/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id, act: "flight-edit", flight: f.key, why: fe.why, patch: { name: fe.name, number: fe.number, size: fe.size, objective: fe.objective, aircraft: fe.aircraft, task: fe.task, task2: fe.task2 } }) }).catch(() => null);
          const j = await r?.json().catch(() => null);
          setBusy(false);
          if (!r?.ok) return setFeMsg((L.fe as Record<string, string>)[j?.error] ?? L.err[j?.error] ?? L.err.source);
          setFe(null); void loadOp();
        };
        return <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && setFe(null)}>
          <div className="opmodal-box opopen feedit">
            <h3>{L.fe.title.replace("{f}", flightName(f))}</h3>
            <div className="wgrid2 two">
              <label>{L.callsign}<CallsignMenu aircraft={fe.aircraft} access={ev.access ?? []} value={fe.name} lang={lang} used={allFlights.filter((x) => x.key !== f.key).map((x) => x.name)} onChange={(name) => setFe({ ...fe, name })} /></label>
              <label>{L.number}<select value={fe.number} onChange={(e) => setFe({ ...fe, number: +e.target.value })}>{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} disabled={allFlights.some((x) => x.key !== f.key && x.name === fe.name && x.number === n)}>{n}</option>)}</select></label>
              <label className="full">{L.objective}<input value={fe.objective} onChange={(e) => setFe({ ...fe, objective: e.target.value })} /></label>
              <label>{L.size}<select value={fe.size} onChange={(e) => setFe({ ...fe, size: +e.target.value })}>{Array.from({ length: rule?.perFlight ?? 4 }, (_, i) => <option key={i} disabled={i + 1 < used}>{i + 1}</option>)}</select>{used > 1 && <small className="meta">{L.fe.sizeMin.replace("{n}", String(used))}</small>}</label>
            </div>
            <div className="fld"><span>{L.aircraft}</span>
              <div className="acs">{acs.map((a) => <button type="button" key={a} className={`chip${fe.aircraft === a ? " on" : ""}`} onClick={() => setFe({ ...fe, aircraft: a })}>{a}{ownsAircraft(a, modules) ? " ✓" : ""}</button>)}</div>
              {fe.aircraft !== f.aircraft && <small className="chg">{L.fe.was.replace("{x}", f.aircraft)}</small>}</div>
            <div className="wgrid2 two">
              <label>{L.task}<TaskPicker value={fe.task} lang={lang} onChange={(task) => setFe({ ...fe, task })} />{fe.task !== f.task && <small className="chg">{L.fe.was.replace("{x}", f.task)}</small>}</label>
              <label>{L.task2}{task2Select(fe.task2, (task2) => setFe({ ...fe, task2 }))}{fe.task2 !== (f.task2 ?? "") && <small className="chg">{L.fe.was.replace("{x}", f.task2 || "—")}</small>}</label>
              {lockAc && changed && <label>{L.fe.why}<input value={fe.why} maxLength={200} onChange={(e) => setFe({ ...fe, why: e.target.value })} /></label>}
            </div>
            {lockAc && <p className="felock">⚠ {L.fe.lock}</p>}
            {feMsg && <p className="warn">{feMsg}</p>}
            <div className="wrow"><button type="button" className="btn s o" onClick={() => setFe(null)}>{L.no}</button>
              <button type="button" className="btn s" disabled={busy || !fe.name} onClick={() => void save()}>{lockAc && changed ? L.fe.ask : L.fe.save}</button></div>
          </div>
        </div>;
      })()}
      {form && formRule && (
        <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && setForm(null)}>
          <div className="opmodal-box opopen">
            <h3>{L.openFl}{pvp ? ` · ${T.coalLong[form.coal].toLowerCase()}` : ""}</h3>
            <p className="meta">{L.openD}</p>
            <div className="fld"><span>{L.aircraft} <small className="meta">({L.allowedMine})</small></span>
              <div className="acs">{[...(formRule.aircraft.length ? formRule.aircraft : ALL_AIRCRAFT)].sort((x, y) => Number(ownsAircraft(y, modules)) - Number(ownsAircraft(x, modules))).map((a) =>
                <button type="button" key={a} className={`chip${form.aircraft === a ? " on" : ""}`} onClick={() => setForm({ ...form, aircraft: a, name: dcsDefaults(a)[0] })}>{a}{ownsAircraft(a, modules) ? " ✓" : ""}</button>)}</div></div>
            <div className="wgrid2">
              <label>{L.callsign}<CallsignMenu aircraft={form.aircraft} access={ev.access ?? []} value={form.name} lang={lang} used={allFlights.map((f) => f.name)} onChange={(name) => setForm({ ...form, name })} /></label>
              <label>{L.number}<select value={form.number} onChange={(e) => setForm({ ...form, number: +e.target.value })}>{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} disabled={allFlights.some((f) => f.name === form.name && f.number === n)}>{n}</option>)}</select></label>
              <label>{L.task}<TaskPicker value={form.task} lang={lang} onChange={(task) => setForm({ ...form, task })} /></label>
              <label>{L.task2}{task2Select(form.task2, (task2) => setForm({ ...form, task2 }))}</label>
              <label>{L.size}<select value={form.size} onChange={(e) => setForm({ ...form, size: +e.target.value, pos: Math.min(form.pos, +e.target.value) })}>{Array.from({ length: formRule.perFlight }, (_, i) => <option key={i}>{i + 1}</option>)}</select></label>
              <label>{L.objective}<input value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} /></label>
              <label>{L.pos}<select value={form.pos} onChange={(e) => setForm({ ...form, pos: +e.target.value })}>{Array.from({ length: form.size }, (_, i) => <option key={i} value={i + 1}>{form.name} {form.number}-{i + 1}</option>)}</select></label>
            </div>
            <div className="wrow"><button type="button" className="btn s o" onClick={() => setForm(null)}>{L.no}</button>
              <button type="button" className="btn s" disabled={busy} onClick={() => guard(form.coal, `${form.name} ${form.number}`, () => { send({ act: "open", coal: form.coal, open: form }); setForm(null); })}>{L.create.replace("{p}", String(form.pos))}</button></div>
          </div>
        </div>
      )}
      {view && (
        <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && setView(null)}>
          <div className="opmodal-box wide viewer">
            <div className="vh"><b>{view.name}</b><span className="wrow"><a className="btn s o" href={fileUrl(view, true)} target="_blank" rel="noopener noreferrer">{L.newTab} ↗</a><a className="btn s o" href={fileUrl(view, false)}>{L.download}</a><button type="button" className="x" onClick={() => setView(null)} aria-label={L.close}>×</button></span></div>
            {ext(view.name) === "pdf" ? <iframe src={fileUrl(view, true)} title={view.name} /> : <img src={fileUrl(view, true)} alt={view.name} />}
          </div>
        </div>
      )}
      {unlinkAsk && (
        <div className="opmodal" role="dialog" aria-modal>
          <div className="opmodal-box">
            <h3>{DX.unlinkQ}</h3>
            <p>{DX.unlinkD}</p>
            <div className="wrow"><button type="button" className="btn s o" onClick={() => setUnlinkAsk(false)}>{DX.cancel}</button><button type="button" className="btn s" onClick={() => dksAct("unlink")}>{DX.unlinkOk}</button></div>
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
