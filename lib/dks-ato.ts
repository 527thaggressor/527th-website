// The DKS ATO, read for "Evento da DKS" (Tommy, 8/12/2026). An event made from
// a DKS op takes from DKS everything that is planned there: date, duration, map,
// server, flights and seats, support roles, who answered and who sits where.
// The site adds what DKS doesn't know (type, campaign, files, mods, debrief…).
//
// DKS has no public API: we read it like the DKS web app does (tRPC) with the
// session of the squadron's own account "Joshua Falken", a Viewer in the wing,
// pasted once in Pannello admin > Integrazioni (lib/dks-session.ts). The site
// never writes on DKS. Every shape here is read defensively: DKS can change
// its internal API, and then the event keeps its last copy.

import { DKS_ORIGIN, dksAircraft, dksTheater } from "./dks.ts";
import type { Flight } from "./data.ts";
import type { OpFlight, Support } from "./ops.ts";
import type { PlannerOp, PlannerAnswer } from "./planners/types.ts";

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
  campaign?: { name?: string } | null; series?: unknown; debrief?: unknown;
};

const TASK: [RegExp, string][] = [
  [/^(CAP|BARCAP|DCA)$/, "CAP"], [/^SWEEP$/, "Sweep"], [/^ESC(ORT)?$/, "Escort"], [/^SEAD$/, "SEAD"], [/^DEAD$/, "DEAD"], [/^(STRIKE|INT|AI)$/, "Strike"],
  [/^CAS$/, "CAS"], [/^(CSAR|SAR)$/, "CSAR"], [/^(RECCE|RECON)$/, "Recce"], [/^(TANKER|AAR)$/, "Tanker"], [/^(AWACS|AEW)$/, "AWACS"], [/^(TRAINING|BFM|ACM)$/, "Training"],
];
// The site's mission tasks (lib/ops.ts TASKS) for the DKS ones.
const SITE_TASK: Record<string, string> = { CAP: "BARCAP", Sweep: "SWEEP", Escort: "ESCORT", SEAD: "SEAD", DEAD: "DEAD", Strike: "STRIKE", CAS: "CAS", CSAR: "CSAR", Recce: "RECON", Tanker: "Tanker", AWACS: "AWACS", Training: "Training" };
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

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 40) || "x";
/** A support role from a DKS category ("💻 ATC" → "ATC"). */
const roleOf = (name: string) => name.replace(/[^\p{L}\p{N} /()-]/gu, "").trim() || name.trim();
const STATUS: Record<Attendance["status"], PlannerAnswer["status"]> = { attending: "yes", maybe: "maybe", declined: "no" };

/** One ATO entry in the site's own shape (lib/planners/types.ts): flights and seats keyed so they stay the same at every read. */
export function atoToOp(e: AtoEntry, wing = DKS_WING): PlannerOp {
  const used = new Map<string, number>();
  const key = (base: string) => { const n = (used.get(base) ?? 0) + 1; used.set(base, n); return n > 1 ? `${base}-${n}` : base; };
  const fixed: OpFlight[] = [], seats: PlannerOp["seats"] = [], seated = new Set<string>();
  const bySeatName = new Map<string, { key: string; slot: number }>();
  for (const f of e.flights ?? []) {
    const fl = atoFlight(f);
    const id = key(`dk-${slug(f.callsign)}`);
    fixed.push({ id, coal: "blue", aircraft: fl.aircraft, name: fl.name, number: fl.number, size: fl.size, task: SITE_TASK[fl.task] ?? "" });
    const pilots = f.seats.filter((s) => s.crewSlot === "pilot").sort((a, b) => a.position - b.position);
    pilots.forEach((s, slot) => {
      bySeatName.set(`${f.callsign}-${s.position}`.toUpperCase(), { key: id, slot });
      if (s.pilotLabel?.trim()) seats.push({ key: id, slot, label: s.pilotLabel.trim() });
    });
    for (const s of f.seats) if (s.crewSlot !== "pilot" && s.pilotLabel?.trim()) seated.add(s.pilotLabel.trim());   // back seat: has a place on DKS
  }
  const support: Support[] = [];
  for (const c of e.categories ?? []) {
    const role = roleOf(c.name);
    const n = Math.max(1, c.signups.length);
    for (let i = 0; i < n; i++) {
      const id = key(`dk-r-${slug(role)}`);
      support.push({ id, coal: "blue", role, callsign: "", station: "" });
      const who = c.signups[i]?.label?.trim();
      if (who) seats.push({ key: `s:${id}`, slot: 0, label: who });
    }
  }
  for (const s of seats) seated.add(s.label);
  const answers: PlannerAnswer[] = (e.attendance ?? []).filter((a) => a.label?.trim()).map((a) => {
    const label = a.label.trim();
    const seat = a.seats?.map((x) => bySeatName.get(x.toUpperCase())).find(Boolean);
    return { label, status: STATUS[a.status] ?? "yes", seated: seated.has(label) || !!seat, note: a.note?.trim() || undefined };
  });
  // Someone in a seat who never answered: attending.
  for (const s of seats) if (!answers.some((a) => a.label === s.label)) answers.push({ label: s.label, status: "yes", seated: true });
  const squadrons = [e.squadronName, e.coalitionName].filter((x): x is string => !!x);
  return {
    planner: "dks", id: e.id, title: e.name.replace(/_/g, " ").trim(), date: e.scheduledAt, minutes: e.durationMinutes || null,
    theatre: dksTheater(e.theater), server: e.serverName || undefined, image: e.coverImageUrl || undefined, brief: e.briefingNotes?.trim() || undefined,
    from: squadrons.join(" · ") || undefined, squadron: e.squadronName || undefined, link: dksBoard(wing), view: e.publishedSlug ? `${DKS_ORIGIN}/view/${e.publishedSlug}` : undefined,
    repeat: repeatOf(e.series), fixed, support, seats, answers, cancelled: e.status === "cancelled" || undefined,
    debriefId: debriefIdOf(e.debrief),
  };
}

/** "ogni 2 settimane" from the op's series, when DKS says (shape not documented: read loosely). */
function repeatOf(series: unknown): string | undefined {
  if (!series || typeof series !== "object") return undefined;
  const s = series as Record<string, unknown>;
  const every = Number(s.interval ?? s.every ?? 1) || 1;
  const unit = String(s.frequency ?? s.unit ?? s.kind ?? s.rule ?? "").toLowerCase();
  if (/week/.test(unit)) return every > 1 ? `every ${every} weeks` : "weekly";
  if (/month/.test(unit)) return "monthly";
  return undefined;
}
/** The debrief DKS linked to the op (Exporter), when the entry carries it. */
function debriefIdOf(d: unknown): string | undefined {
  if (!d || typeof d !== "object") return undefined;
  const o = d as Record<string, unknown>;
  const v = o.missionId ?? o.debriefMissionId ?? (typeof o.mission === "object" && o.mission ? (o.mission as Record<string, unknown>).id : undefined) ?? o.id;
  return typeof v === "string" && v ? v : undefined;
}

// ——— tRPC with the squadron account's session ———

const batch = (proc: string, input: unknown) =>
  `${DKS_ORIGIN}/api/trpc/${proc}?batch=1&input=${encodeURIComponent(JSON.stringify({ 0: { json: input } }))}`;

/** One tRPC query; throws when DKS refuses or answers something else. */
export async function trpc<T = unknown>(proc: string, input: unknown, cookie?: string | null): Promise<T> {
  cookie ??= await (await import("./dks-session.ts")).dksCookie();
  if (!cookie) throw new Error("DKS non collegato (Pannello admin › Integrazioni)");
  const r = await fetch(batch(proc, input), { headers: { cookie, accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(12_000) });
  if (!r.ok) throw new Error(`DKS ${proc}: HTTP ${r.status}`);
  const j = (await r.json()) as { result?: { data?: { json?: T } }; error?: unknown }[];
  if (!j[0]?.result) throw new Error(`DKS ${proc}: risposta senza dati (sessione scaduta?)`);
  return j[0].result.data?.json as T;
}
const tryTrpc = async <T,>(proc: string, inputs: unknown[]): Promise<T | null> => {
  for (const i of inputs) { try { return await trpc<T>(proc, i); } catch { /* next shape */ } }
  return null;
};

/** Upcoming ops on the wing's ATO (own and shared by the coalition), live. Throws when DKS can't be read. */
export async function dksOpsLive(): Promise<PlannerOp[]> {
  const j = await trpc<{ entries?: AtoEntry[] }>("ato.list", { squadronId: DKS_WING, scope: "upcoming", campaign: "all" });
  return (j?.entries ?? []).filter((e) => !e.isDraft).map((e) => atoToOp(e));
}

/** Ops already flown (for the Tacview of an event whose op left the "upcoming" list). Empty if DKS doesn't know the scope. */
export async function dksOpsPast(): Promise<PlannerOp[]> {
  const j = await tryTrpc<{ entries?: AtoEntry[] }>("ato.list", [{ squadronId: DKS_WING, scope: "past", campaign: "all" }, { squadronId: DKS_WING, scope: "recent", campaign: "all" }]);
  return (j?.entries ?? []).filter((e) => !e.isDraft).map((e) => atoToOp(e));
}

// ——— who is who: DKS names → Discord ids ———

const AVATAR = /cdn\.discordapp\.com\/(?:avatars|users)\/(\d{15,21})\//;
const NAME_KEYS = ["label", "displayName", "callsign", "name", "nickname", "username", "discordName", "pilotLabel"];

/** Every roster entry with a Discord avatar gives its names → Discord id (the avatar URL carries the id). */
export function rosterIds(json: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (x: unknown, depth: number) => {
    if (!x || typeof x !== "object" || depth > 6) return;
    if (Array.isArray(x)) { for (const y of x) walk(y, depth + 1); return; }
    const o = x as Record<string, unknown>;
    // the id: an avatar URL or a discordId, here or one level down (user / member)
    const idIn = (r: Record<string, unknown>) => {
      for (const v of Object.values(r)) if (typeof v === "string") { const m = v.match(AVATAR); if (m) return m[1]; }
      for (const k of ["discordId", "discordUserId"]) if (typeof r[k] === "string" && /^\d{15,21}$/.test(r[k] as string)) return r[k] as string;
      return undefined;
    };
    let id = idIn(o);
    if (!id) for (const v of Object.values(o)) if (v && typeof v === "object" && !Array.isArray(v)) { id = idIn(v as Record<string, unknown>); if (id) break; }
    if (id) {
      for (const k of NAME_KEYS) if (typeof o[k] === "string" && (o[k] as string).trim()) out[(o[k] as string).trim().toLowerCase()] = id;
      // the names are sometimes one level down (user / member)
      for (const v of Object.values(o)) if (v && typeof v === "object" && !Array.isArray(v)) for (const k of NAME_KEYS) {
        const n = (v as Record<string, unknown>)[k];
        if (typeof n === "string" && n.trim() && !out[n.trim().toLowerCase()]) out[n.trim().toLowerCase()] = id;
      }
    }
    for (const v of Object.values(o)) if (v && typeof v === "object") walk(v, depth + 1);
  };
  walk(json, 0);
  return out;
}

export async function dksPeople(): Promise<Record<string, string>> {
  const j = await tryTrpc<unknown>("records.roster", [{ squadronId: DKS_WING }, { wingId: DKS_WING }, {}]);
  return j ? rosterIds(j) : {};
}

// ——— the Tacview of a flown op ———

const TIME_KEYS = ["startedAt", "missionStartedAt", "startTime", "start", "recordedAt", "missionDate", "date", "createdAt", "uploadedAt"];
type Mission = Record<string, unknown> & { id: string };
const missionsOf = (j: unknown): Mission[] => {
  const out: Mission[] = [];
  const walk = (x: unknown, depth: number) => {
    if (!x || typeof x !== "object" || depth > 4) return;
    if (Array.isArray(x)) { for (const y of x) { if (y && typeof y === "object" && typeof (y as Mission).id === "string" && TIME_KEYS.some((k) => k in (y as object))) out.push(y as Mission); else walk(y, depth + 1); } return; }
    for (const v of Object.values(x)) walk(v, depth + 1);
  };
  walk(j, 0);
  return out;
};
const timeOf = (m: Mission) => { for (const k of TIME_KEYS) { const t = Date.parse(String(m[k] ?? "")); if (!isNaN(t)) return t; } return NaN; };
/** The DKS debrief of an op: the one linked to it, else the one recorded in the op's time window. */
export function pickMission(list: Mission[], op: { id: string; date: string; minutes?: number | null }): Mission | undefined {
  const linked = list.find((m) => Object.values(m).some((v) => v === op.id || (v && typeof v === "object" && (v as { id?: unknown }).id === op.id)));
  if (linked) return linked;
  const start = Date.parse(op.date), end = start + ((op.minutes ?? 180) + 120) * 60_000;
  return list.filter((m) => { const t = timeOf(m); return t >= start - 3600_000 && t <= end; }).sort((a, b) => Math.abs(timeOf(a) - start) - Math.abs(timeOf(b) - start))[0];
}
const findKey = (x: unknown, key: string, depth = 0): unknown => {
  if (!x || typeof x !== "object" || depth > 5) return undefined;
  if (!Array.isArray(x) && key in (x as object)) return (x as Record<string, unknown>)[key];
  for (const v of Object.values(x)) { const r = findKey(v, key, depth + 1); if (r !== undefined) return r; }
  return undefined;
};

/** The original Tacview DKS keeps for the op (debrief.mission.get → rawFileUrl), or null when there is none yet. */
export async function dksTacview(op: { id: string; date: string; minutes?: number | null; debriefId?: string }): Promise<{ url: string; name: string; mission: string } | null> {
  let mission = op.debriefId;
  if (!mission) {
    const list = await tryTrpc<unknown>("debrief.mission.list", [{ squadronId: DKS_WING }, { wingId: DKS_WING }, {}]);
    mission = list ? pickMission(missionsOf(list), op)?.id : undefined;
  }
  if (!mission) return null;
  const m = await trpc<unknown>("debrief.mission.get", { missionId: mission });
  const url = findKey(m, "rawFileUrl");
  if (typeof url !== "string" || !/^https:\/\//.test(url)) return null;
  const name = decodeURIComponent(url.split("?")[0].split("/").pop() || "tacview.zip.acmi");
  return { url, name: /\.acmi$/i.test(name) ? name : `${name}.zip.acmi`, mission };
}

// ——— channels where the DKS bot already announces ———

/** Discord channel ids found in the wing's and squadrons' settings (keys with "channel" in the name). */
export function channelIds(j: unknown): string[] {
  const out = new Set<string>();
  const walk = (x: unknown, depth: number) => {
    if (!x || typeof x !== "object" || depth > 6) return;
    for (const [k, v] of Object.entries(x)) {
      if (typeof v === "string" && /channel/i.test(k) && /^\d{17,21}$/.test(v) && /ato|announce|event|op/i.test(k)) out.add(v);
      else if (v && typeof v === "object") walk(v, depth + 1);
    }
  };
  walk(j, 0);
  return [...out];
}

/** Where the DKS bot posts the ops: read from DKS where it can, plus the ids set by hand in the admin panel. */
export async function dksBotChannels(): Promise<string[]> {
  const found = new Set<string>();
  for (const [proc, inputs] of [["squadronUnit.list", [{ squadronId: DKS_WING }, {}]], ["squadron.get", [{ squadronId: DKS_WING }, { id: DKS_WING }]], ["squadron.settings", [{ squadronId: DKS_WING }]]] as const) {
    const j = await tryTrpc<unknown>(proc, [...inputs]);
    for (const c of channelIds(j)) found.add(c);
  }
  try {
    if (process.env.DATABASE_URL) for (const c of await (await import("./db/settings.ts")).getSetting<string[]>("dks.channels", [])) found.add(c);
  } catch { /* database down */ }
  return [...found];
}
