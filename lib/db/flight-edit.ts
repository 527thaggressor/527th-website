// Database side of "Modifica volo" (rules in lib/flight-edit.ts): used by the sign-up API
// (site) and by the Discord buttons of the editor's DM (Approva / Rifiuta).
import type { SquadEvent } from "../data.ts";
import type { FlightPatch, FlightReq, FlightEditError } from "../flight-edit.ts";

const label = (f: { name: string; number: number }) => `${f.name} ${f.number}`;
/** "CAS / SEAD": primary and secondary task, for the DMs. */
const tasks = (f: { task: string; task2?: string }) => [f.task, f.task2].filter(Boolean).join(" / ");

/** Who in the list hasn't got the aircraft among their modules (for the DM). */
async function missing(users: string[], aircraft: string, names: Record<string, string>) {
  const [{ modulesOf }, { ownsAircraft }] = await Promise.all([import("../modules-store.ts"), import("../ops.ts")]);
  const out: string[] = [];
  for (const u of users) { const m = await modulesOf({ discordId: u, callsign: names[u] ?? "" }).catch(() => null); if (m && !ownsAircraft(aircraft, m)) out.push(u); }
  return out;
}

export async function editFlight(ev: SquadEvent, who: { id: string; name: string; staff: boolean }, key: string, p: FlightPatch, why?: string):
  Promise<{ ok: true; asked: boolean } | { ok: false; error: FlightEditError }> {
  const op = ev.op!;
  if (ev.cancelled || Date.parse(ev.date) + (op.hours ?? 6) * 3600_000 < Date.now()) return { ok: false, error: "closed" };
  const [{ planFlightEdit }, { readSignups, updateFlight }, it] = await Promise.all([import("../flight-edit.ts"), import("./signups.ts"), import("./items.ts")]);
  const st = await readSignups(ev.id);
  const r = planFlightEdit(op, st, who.id, who.staff, key, p);
  if (!r.ok) return r;
  await updateFlight(ev.id, key, r.now);
  const f = { ...r.flight, ...r.now };
  if (r.ask) {
    const req: FlightReq = { ...r.ask, from: { aircraft: r.flight.aircraft, task: r.flight.task, ...(r.flight.task2 ? { task2: r.flight.task2 } : {}) }, why: typeof why === "string" ? why.replace(/[\x00-\x1f]/g, " ").trim().slice(0, 200) || undefined : undefined, byName: who.name, label: label(f) };
    await it.deleteItems(ev.id, ["flightreq"], undefined, key);
    const { id } = await it.addItem(ev.id, "flightreq", who.id, req, key);
    if (op.editor) { try { await (await import("../notify.ts")).notifyFlightReq(op.editor, ev, id, req); } catch { /* bot down: the request is on the site */ } }
  } else if (r.now.name || r.now.number) {
    // A request already waiting keeps the flight's new name.
    const old = (await it.items<FlightReq>(ev.id, ["flightreq"])).find((x) => x.ref === key);
    if (old) await it.updateItem(old.id, { ...old.data, label: label(f) });
  }
  if (r.told.length) {
    const names = Object.fromEntries(st.rows.map((x) => [x.id, x.name]));
    try { await (await import("../notify.ts")).notifyFlightChanged(r.told, ev, label(f), { aircraft: r.flight.aircraft, task: tasks(r.flight) }, { aircraft: f.aircraft, task: tasks(f) }, await missing(r.told, f.aircraft, names)); } catch { /* bot down */ }
  }
  return { ok: true, asked: !!r.ask };
}

/** The editor (or an officer/warrant) approves or rejects a request. */
export async function answerFlightReq(ev: SquadEvent, reqId: string, ok: boolean, by: { id: string; name: string }): Promise<{ ok: true } | { ok: false; error: "gone" | "taken" }> {
  const [{ readSignups, updateFlight }, it] = await Promise.all([import("./signups.ts"), import("./items.ts")]);
  const req = await it.getItem<FlightReq>(reqId);
  if (!req || req.event !== ev.id || req.kind !== "flightreq") return { ok: false, error: "gone" };
  await it.deleteItem(req.id);
  const st = await readSignups(ev.id);
  const f = st.flights.find((x) => x.key === req.ref);
  if (!f) return { ok: false, error: "gone" };
  const n = await import("../notify.ts");
  if (ok) {
    await updateFlight(ev.id, f.key, { aircraft: req.data.aircraft, task: req.data.task, task2: req.data.task2 ?? "" });
    const others = st.rows.filter((r) => r.flight === f.key && r.id !== req.owner && r.id !== by.id).map((r) => r.id);
    const names = Object.fromEntries(st.rows.map((x) => [x.id, x.name]));
    try { await n.notifyFlightChanged(others, ev, label(f), { aircraft: f.aircraft, task: tasks(f) }, { aircraft: req.data.aircraft, task: tasks(req.data) }, await missing(others, req.data.aircraft, names)); } catch { /* bot down */ }
  }
  if (req.owner && req.owner !== by.id) { try { await n.notifyFlightReqDone(req.owner, ev, label(f), ok, by.name); } catch { /* bot down */ } }
  return { ok: true };
}
