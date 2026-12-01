"use client";
import { useEffect, useState } from "react";
import type { SquadEvent } from "@/lib/data";
import { flightNumber } from "@/lib/data";
import { listsFor, randomCallsign } from "@/lib/callsigns";
import { useMe } from "./Zone";
import { compose, type SignupState as State, type ComposedFlight as F } from "@/lib/signup-view";
import { AircraftOptions } from "./AircraftOptions";

type T = ReturnType<typeof import("@/lib/zone").zt>;
const TASKS = ["CAP", "Sweep", "Escort", "SEAD", "DEAD", "Strike", "CAS", "Anti-ship", "Recce", "CSAR", "Tanker", "AWACS", "Training"];
const HELO = /AH-64|UH-1|Ka-50|Mi-24|Mi-8|Gazelle|OH-58|CH-47/;

// Event sign-up (members' area). Attendance first, then a position in a flight:
// fixed ATO = take a free slot; dynamic = join a flight or create one (callsign
// from the list, number by the squadron rules). Saved in the database for everyone.
export function Signup({ ev, t, aircraft }: { ev: SquadEvent; t: T; aircraft: string[] }) {
  const me = useMe();
  const name = me?.name ?? "";
  const [st, setSt] = useState<State>({ rows: [], flights: [] });
  const [off, setOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [form, setForm] = useState({ aircraft: aircraft[0], task: "CAP", size: 4, pos: 1, cs: "" });
  useEffect(() => {
    if (!me || ev.dksOp) return;
    fetch(`/api/zone/signup?event=${encodeURIComponent(ev.id)}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setSt).catch(() => setOff(true));
  }, [me, ev.id, ev.dksOp]);
  const { flights, rsvp, reserves } = compose(ev, st, me);
  const dynamic = ev.mode === "dynamic";
  const inFlight = flights.some((f) => f.slots.some((s) => s.mine));
  const send = async (body: Record<string, unknown>) => {
    if (!me || off || busy) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/zone/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id, ...body }) });
      const j = await r.json().catch(() => null);
      if (j?.rows) setSt({ rows: j.rows, flights: j.flights });
      if (!r.ok) setErr(r.status === 409 ? t.db.taken : t.db.failed);
    } catch { setErr(t.db.failed); }
    setBusy(false);
  };
  const answer = (k: "yes" | "maybe" | "no") => send({ act: "rsvp", rsvp: k });
  const take = (f: F, si: number, ac?: string) => send({ act: "take", flight: f.key, slot: si, aircraft: ac });
  const leave = () => send({ act: "leave" });
  const create = () => {
    const cs = form.cs || randomCallsign(form.aircraft, flights.map((f) => f.name));
    const number = flightNumber({ training: ev.type === "training", helo: HELO.test(form.aircraft) || form.task === "CSAR", used: flights.filter((f) => f.name === cs).map((f) => f.number) });
    send({ act: "create", create: { name: cs, number, aircraft: form.aircraft, task: form.task, size: form.size, pos: form.pos } });
  };
  const labels: ["yes" | "maybe" | "no", string][] = [["yes", t.rsvp[0]], ["maybe", t.rsvp[1]], ["no", t.rsvp[2]]];
  if (ev.dksOp) return (
    // DKS is the source: show what DKS says, sign up there.
    <div className="signup dks">
      <div className="rsvp">
        {labels.map(([k, l]) => <span key={k} className={`tag ${k}`}>{l} <b>{rsvp[k].length}</b></span>)}
        <a className="btn s" href={ev.dksOp} target="_blank" rel="noopener noreferrer">{t.onDks} ↗</a>
        <span className="meta">{rsvp.yes.join(", ")}</span>
      </div>
      <div className="flights">
        {ev.flights.map((f) => (
          <div className="fl" key={`${f.name}${f.number}${f.aircraft}`}>
            <div className="fh"><b>{f.name} {f.number}</b><span>{f.aircraft}</span><span className="task">{f.task}</span></div>
            {Array.from({ length: f.size }, (_, si) => (
              <div className={f.pilots[si] ? "sl" : "sl free"} key={si}>
                <span className="n">{f.name} {f.number}-{si + 1}</span>
                <span className="who">{f.pilots[si] || t.free}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="meta">{t.dksManaged}</p>
    </div>
  );
  return (
    <div className="signup">
      <div className="tags">
        <span className="tag">{dynamic ? t.dynamic : t.fixed}</span>
        {dynamic && <span className="tag">{ev.mixed ? t.mixed : t.same}</span>}
        {ev.dks && <a className="tag link" href={ev.dks} target="_blank" rel="noopener noreferrer">{t.ato} ↗</a>}
      </div>
      <div className="rsvp">
        {labels.map(([k, l]) => (
          <button key={k} className={rsvp[k].includes(name) ? `on ${k}` : k} disabled={busy || off} onClick={() => answer(k)}>{l} <b>{rsvp[k].length}</b></button>
        ))}
        <span className="meta">{rsvp.yes.join(", ")}</span>
      </div>
      <div className="flights">
        {flights.map((f) => (
          <div className="fl" key={f.key}>
            <div className="fh"><b>{f.name} {f.number}</b><span>{f.aircraft}</span><span className="task">{f.task}</span></div>
            {f.slots.map((s, si) => (
              <div className={s.mine ? "sl mine" : s.pilot ? "sl" : "sl free"} key={si}>
                <span className="n">{f.name} {f.number}-{si + 1}</span>
                <span className="who">{s.pilot ?? t.free}{s.aircraft && s.aircraft !== f.aircraft ? ` · ${s.aircraft}` : ""}{si === 0 && <em> {t.lead}</em>}</span>
                {s.mine
                  ? <button className="btn s o" disabled={busy || off} onClick={leave}>{t.leave}</button>
                  : !s.pilot && (dynamic && ev.mixed
                    ? <select defaultValue="" disabled={busy || off} onChange={(e) => e.target.value && take(f, si, e.target.value)}><option value="" disabled>{t.join}…</option><AircraftOptions /></select>
                    : <button className="btn s" disabled={busy || off} onClick={() => take(f, si)}>{t.join}</button>)}
              </div>
            ))}
          </div>
        ))}
      </div>
      {dynamic && (
        <div className="newfl">
          <b>{t.newT}</b>
          <p className="meta lead">{t.newD}</p>
          <label>{t.aircraft}<select value={form.aircraft} onChange={(e) => setForm({ ...form, aircraft: e.target.value, cs: "" })}><AircraftOptions /></select></label>
          <label>{t.task}<select value={form.task} onChange={(e) => setForm({ ...form, task: e.target.value })}>{TASKS.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>{t.callsign}<select value={form.cs} onChange={(e) => setForm({ ...form, cs: e.target.value })}>
            <option value="">{t.random}</option>
            {listsFor(form.aircraft).map((l) => <optgroup key={l.key} label={l.label}>{l.names.map((n) => <option key={n} value={n} disabled={flights.some((f) => f.name === n)}>{n}</option>)}</optgroup>)}
          </select></label>
          <label>{t.size}<select value={form.size} onChange={(e) => setForm({ ...form, size: +e.target.value, pos: Math.min(form.pos, +e.target.value) })}>{[2, 3, 4].map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>{t.pos}<select value={form.pos} onChange={(e) => setForm({ ...form, pos: +e.target.value })}>{Array.from({ length: form.size }, (_, i) => <option key={i} value={i + 1}>-{i + 1}</option>)}</select></label>
          <button className="btn s" disabled={busy || off} onClick={create}>{t.create}</button>
          <p className="meta">{t.note}</p>
        </div>
      )}
      <div className="res">
        <span className="meta">{t.reserve}: {reserves.length ? reserves.join(", ") : "—"}</span>
        {!inFlight && <button className="btn s o" disabled={busy || off} onClick={() => send({ act: "reserve", reserve: !reserves.includes(name) })}>{reserves.includes(name) ? t.outReserve : t.toReserve}</button>}
      </div>
      {err && <p className="warn">{err}</p>}
      {off && <p className="meta">{t.db.off}</p>}
    </div>
  );
}
