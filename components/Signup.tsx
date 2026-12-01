"use client";
import { useState } from "react";
import type { Flight, SquadEvent } from "@/lib/data";
import { flightNumber } from "@/lib/data";
import { listsFor, randomCallsign } from "@/lib/callsigns";
import { useMe } from "./Zone";
import { AircraftOptions } from "./AircraftOptions";

type T = ReturnType<typeof import("@/lib/zone").zt>;
type Slot = { pilot: string | null; aircraft?: string };
type F = Omit<Flight, "pilots"> & { slots: Slot[] };
const TASKS = ["CAP", "Sweep", "Escort", "SEAD", "DEAD", "Strike", "CAS", "Anti-ship", "Recce", "CSAR", "Tanker", "AWACS", "Training"];
const HELO = /AH-64|UH-1|Ka-50|Mi-24|Mi-8|Gazelle|OH-58|CH-47/;

// Event sign-up (members' area). Attendance first, then a position in a flight:
// fixed ATO = take a free slot; dynamic = join a flight or create one (callsign
// from the list, number by the squadron rules). Kept in the page until the database.
export function Signup({ ev, t, aircraft }: { ev: SquadEvent; t: T; aircraft: string[] }) {
  const me = useMe();
  const name = me?.name ?? "ienatom";
  const [flights, setFlights] = useState<F[]>(() => ev.flights.map((f) => ({ ...f, slots: Array.from({ length: f.size }, (_, i) => ({ pilot: f.pilots[i] ?? null })) })));
  const [rsvp, setRsvp] = useState(ev.rsvp ?? { yes: [], maybe: [], no: [] });
  const [reserves, setReserves] = useState(ev.reserves ?? []);
  const [form, setForm] = useState({ aircraft: aircraft[0], task: "CAP", size: 4, pos: 1, cs: "" });
  const dynamic = ev.mode === "dynamic";
  const inFlight = flights.some((f) => f.slots.some((s) => s.pilot === name));
  const answer = (k: "yes" | "maybe" | "no") => setRsvp((r) => ({ yes: r.yes.filter((x) => x !== name), maybe: r.maybe.filter((x) => x !== name), no: r.no.filter((x) => x !== name), [k]: [...r[k].filter((x) => x !== name), name] }));
  const free = (fs: F[]) => fs.map((f) => ({ ...f, slots: f.slots.map((s) => (s.pilot === name ? { pilot: null } : s)) }));
  const take = (fi: number, si: number, ac?: string) => {
    setFlights((fs) => free(fs).map((f, i) => (i !== fi ? f : { ...f, slots: f.slots.map((s, j) => (j === si ? { pilot: name, aircraft: ac } : s)) })));
    setReserves((r) => r.filter((x) => x !== name));
    if (!rsvp.yes.includes(name)) answer("yes");
  };
  const create = () => setFlights((fs) => {
    const base = free(fs);
    const cs = form.cs || randomCallsign(form.aircraft, base.map((f) => f.name));
    const number = flightNumber({ training: ev.type === "training", helo: HELO.test(form.aircraft) || form.task === "CSAR", used: base.filter((f) => f.name === cs).map((f) => f.number) });
    const slots: Slot[] = Array.from({ length: form.size }, (_, i) => ({ pilot: i === form.pos - 1 ? name : null }));
    if (!rsvp.yes.includes(name)) answer("yes");
    return [...base, { name: cs, number, aircraft: form.aircraft, task: form.task, size: form.size, slots }];
  });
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
          <button key={k} className={rsvp[k].includes(name) ? `on ${k}` : k} onClick={() => answer(k)}>{l} <b>{rsvp[k].length}</b></button>
        ))}
        <span className="meta">{rsvp.yes.join(", ")}</span>
      </div>
      <div className="flights">
        {flights.map((f, fi) => (
          <div className="fl" key={`${f.name}${f.number}`}>
            <div className="fh"><b>{f.name} {f.number}</b><span>{f.aircraft}</span><span className="task">{f.task}</span></div>
            {f.slots.map((s, si) => (
              <div className={s.pilot === name ? "sl mine" : s.pilot ? "sl" : "sl free"} key={si}>
                <span className="n">{f.name} {f.number}-{si + 1}</span>
                <span className="who">{s.pilot ?? t.free}{s.aircraft && s.aircraft !== f.aircraft ? ` · ${s.aircraft}` : ""}{si === 0 && <em> {t.lead}</em>}</span>
                {s.pilot === name
                  ? <button className="btn s o" onClick={() => setFlights(free)}>{t.leave}</button>
                  : !s.pilot && (dynamic && ev.mixed
                    ? <select defaultValue="" onChange={(e) => e.target.value && take(fi, si, e.target.value)}><option value="" disabled>{t.join}…</option><AircraftOptions /></select>
                    : <button className="btn s" onClick={() => take(fi, si)}>{t.join}</button>)}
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
          <button className="btn s" onClick={create}>{t.create}</button>
          <p className="meta">{t.note}</p>
        </div>
      )}
      <div className="res">
        <span className="meta">{t.reserve}: {reserves.length ? reserves.join(", ") : "—"}</span>
        {!inFlight && <button className="btn s o" onClick={() => setReserves((r) => (r.includes(name) ? r.filter((x) => x !== name) : [...r, name]))}>{reserves.includes(name) ? t.outReserve : t.toReserve}</button>}
      </div>
    </div>
  );
}
