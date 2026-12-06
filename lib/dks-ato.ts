// The DKS ATO board on the site. When an event has an op on DKS, DKS is the
// source of truth (Tommy, 1/12/2026): date, server, flights, seats and sign-ups
// come from DKS, and every sign-up button sends the pilot to DKS. Events made
// only on the site keep their own sign-ups.
//
// DKS has no public API for the ATO: we read it like the DKS web app does
// (tRPC "ato.list") with the session of the squadron's own Google account,
// a Viewer in the wing. Env: DKS_COOKIE (the "name=value" session cookie, a
// secret), optional DKS_WING_ID. Without the cookie the site just shows its
// own events.

import { DKS_ORIGIN, dksAircraft, dksTheater } from "./dks.ts";
import { dksCookie } from "./dks-session.ts";
import type { Flight, SquadEvent, EventType } from "./data.ts";

export const DKS_WING = process.env.DKS_WING_ID || "cmpf8sp1q0003l504naeggvm5";
export const dksBoard = (wing = DKS_WING) => `${DKS_ORIGIN}/?ato=${wing}`;

type Seat = { position: number; crewSlot: string; pilotLabel: string | null };
type AtoFlight = { callsign: string; plane: string | null; missionType?: string | null; seats: Seat[] };
type Attendance = { label: string; status: "attending" | "maybe" | "declined"; seats: string[]; note?: string | null };
export type AtoEntry = {
  id: string; kind: string; name: string; scheduledAt: string; serverName?: string | null; durationMinutes?: number | null;
  briefingNotes?: string | null; coverImageUrl?: string | null; status?: string; isDraft?: boolean; theater?: string | null;
  publishedSlug?: string | null; squadronName?: string | null; coalitionName?: string | null; createdByLabel?: string | null;
  flights?: AtoFlight[]; attendance?: Attendance[]; categories?: { name: string; signups: { label: string }[] }[];
  campaign?: { name?: string } | null; series?: unknown;
};

const TASK: [RegExp, string][] = [
  [/^(CAP|BARCAP|DCA)$/, "CAP"], [/^SWEEP$/, "Sweep"], [/^ESC(ORT)?$/, "Escort"], [/^SEAD$/, "SEAD"], [/^DEAD$/, "DEAD"], [/^(STRIKE|INT|AI)$/, "Strike"],
  [/^CAS$/, "CAS"], [/^(CSAR|SAR)$/, "CSAR"], [/^(RECCE|RECON)$/, "Recce"], [/^(TANKER|AAR)$/, "Tanker"], [/^(AWACS|AEW)$/, "AWACS"], [/^(TRAINING|BFM|ACM)$/, "Training"],
];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/** "STRIKE_STING_F18" → Sting 1 · Strike; "CSAR_PEDRO_1_2" → Pedro 2 (the 1-x is the flight, the last digit the element). */
export function atoFlight(f: AtoFlight): Flight {
  const words = f.callsign.toUpperCase().split(/[\s_-]+/).filter(Boolean);
  const tag = (f.missionType || words[0] || "").toUpperCase().replace(/[^A-Z]/g, "");
  const task = TASK.find(([r]) => r.test(tag))?.[1] ?? "";
  const nameWord = words.find((w, i) => /^[A-Z]{3,}$/.test(w) && !(i === 0 && task)) ?? words[0] ?? "Flight";
  const digits = words.filter((w) => /^\d$/.test(w)).map(Number);
  const pilotSeats = f.seats.filter((s) => s.crewSlot === "pilot").sort((a, b) => a.position - b.position);
  return {
    name: cap(nameWord), number: digits.length ? digits[digits.length - 1] : 1, aircraft: dksAircraft(f.plane), task: task || "—",
    size: Math.max(1, pilotSeats.length), pilots: pilotSeats.map((s) => s.pilotLabel ?? "").map((p) => p.trim()),
  };
}

const typeOf = (e: AtoEntry): EventType => (e.campaign ? "campaign" : /training|addestr|tactical school|bfm|aar\b/i.test(e.name) ? "training" : "operation");
const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 50);

/** One ATO entry as a site event, read-only: sign-ups live on DKS. */
export function atoToEvent(e: AtoEntry, wing = DKS_WING): SquadEvent {
  const att = e.attendance ?? [];
  const by = (s: Attendance["status"]) => att.filter((a) => a.status === s).map((a) => a.label.trim());
  const flights = (e.flights ?? []).map(atoFlight).filter((f) => f.size > 0);
  const roles = (e.categories ?? []).filter((c) => c.signups.length).map((c) => `${c.name}: ${c.signups.map((s) => s.label).join(", ")}`);
  return {
    id: `dks-${slug(e.name)}-${e.id.slice(-6)}`, dksId: e.id, title: e.name.replace(/_/g, " ").trim(), type: typeOf(e), date: e.scheduledAt,
    theatre: dksTheater(e.theater), mode: "fixed", flights, image: e.coverImageUrl || undefined,
    brief: e.briefingNotes?.trim() || undefined, server: e.serverName || undefined, minutes: e.durationMinutes || undefined,
    rsvp: { yes: by("attending"), maybe: by("maybe"), no: by("declined") },
    notes: roles.length ? roles.join(" · ") : undefined,
    dks: e.publishedSlug ? `${DKS_ORIGIN}/view/${e.publishedSlug}` : undefined,
    dksOp: dksBoard(wing), dksFrom: [e.squadronName, e.coalitionName].filter(Boolean).join(" · ") || undefined,
  };
}

const batch = (proc: string, input: unknown) =>
  `${DKS_ORIGIN}/api/trpc/${proc}?batch=1&input=${encodeURIComponent(JSON.stringify({ 0: { json: input } }))}`;

/** Upcoming ops on the wing's ATO (own and shared by the coalition), live. Throws when DKS can't be read. */
export async function dksOpsLive(): Promise<SquadEvent[]> {
  const cookie = await dksCookie();
  if (!cookie) return [];
  const r = await fetch(batch("ato.list", { squadronId: DKS_WING, scope: "upcoming", campaign: "all" }), {
    headers: { cookie, accept: "application/json" }, next: { revalidate: 600 }, signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`DKS HTTP ${r.status}`);
  const j = (await r.json()) as { result?: { data?: { json?: { entries?: AtoEntry[] } } }; error?: unknown }[];
  if (!j[0]?.result) throw new Error("DKS non ha restituito l'ATO (sessione scaduta?)");
  const entries = j[0].result.data?.json?.entries ?? [];
  return entries.filter((e) => !e.isDraft && e.status !== "cancelled").map((e) => atoToEvent(e));
}

/** Upcoming ops for the pages: live, else the last copy saved by the sync, else none. */
export async function dksOps(now = Date.now()): Promise<SquadEvent[]> {
  try {
    return await dksOpsLive();
  } catch {
    if (!process.env.DATABASE_URL) return [];
    try {
      const s = await (await import("./db/snapshots.ts")).readSnapshot("planner-dks");
      const list = s ? (JSON.parse(s.data) as SquadEvent[]) : [];
      return list.filter((e) => Date.parse(e.date) > now - 6 * 3600_000);
    } catch { return []; }
  }
}

/** Site events plus DKS ops. A site event whose DKS link points to an op's kneeboard takes the op's data (DKS wins). */
export function mergeEvents(site: SquadEvent[], dks: SquadEvent[]): SquadEvent[] {
  const used = new Set<string>();
  const merged = site.map((s) => {
    const op = dks.find((d) => (s.dksId && d.dksId === s.dksId) || (s.dks && d.dks && d.dks === s.dks));
    if (!op) return s;
    used.add(op.id);
    return { ...s, ...op, id: s.id, type: s.type, image: op.image ?? s.image, brief: op.brief ?? s.brief };
  });
  return [...merged, ...dks.filter((d) => !used.has(d.id))].sort((a, b) => a.date.localeCompare(b.date));
}
