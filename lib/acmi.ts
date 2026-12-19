// Reader of Tacview .acmi files (text format 2.x, the one DCS writes), for the
// pilot statistics (design of 8/12/2026 with Tommy). It keeps, for every object,
// what the statistics need: type, name, pilot, coalition, its positions in time
// and the few extra numbers DCS may write (G, fuel, AoA, IAS, gear). Weapons get
// their launcher from Parent= or, when DCS doesn't write it, from the nearest
// aircraft at launch (lib/tacstats.ts).
//
// Format (Tacview docs, "ACMI flight recordings 2.2"): header lines, then
// "#<seconds>" time frames and lines "<hex id>,Key=Value,…"; "-<id>" removes an
// object; "0,Event=Type|id|…|text" are events; T= is
// lon|lat|alt[|roll|pitch|yaw][|u|v|heading] with empty fields = unchanged, lon
// and lat relative to ReferenceLongitude/Latitude. Commas in text are "\,"; a
// line ending with "\" continues on the next one.

export type Kind = "plane" | "helo" | "weapon" | "ship" | "ground" | "chute" | "other";
export type Obj = {
  id: string; type: string; kind: Kind; name: string; pilot: string; group: string; coal: string; color: string; parent?: string;
  /** First and last time seen (seconds from the reference time). */
  t0: number; t1: number;
  /** Removed ("-id") or destroyed (Event=Destroyed) at t1. */
  removed: boolean; destroyed: boolean;
  /** Samples: time, x/y metres from the reference point (east/north), altitude (m), heading (deg, NaN if unknown). */
  t: number[]; x: number[]; y: number[]; z: number[]; hdg: number[]; yaw?: number[];
  /** Aircraft only, for the landings (Landing Board, Tommy 8/12): pitch (deg) and DCS's flat
   *  coordinates U/V (m) of each sample, NaN where the file doesn't write them. */
  pitch?: number[]; roll?: number[]; u?: number[]; v?: number[];
  /** Extra telemetry when the file has it: name → [time, value][]. */
  props: Record<string, [number, number][]>;
};
export type AcmiEvent = { t: number; type: string; ids: string[]; text: string };
export type Acmi = { ref: string; refLon: number; refLat: number; title: string; duration: number; objects: Map<string, Obj>; events: AcmiEvent[] };

const PROPS = ["IAS", "TAS", "Mach", "AOA", "VerticalGForce", "LandingGear", "FuelWeight", "FuelVolume", "OnGround", "AGL", "WindSpeed", "WindDirection"];
const air = (o: Obj) => o.kind === "plane" || o.kind === "helo";
const M_PER_DEG = 111_320;

export function kindOf(type: string): Kind {
  if (/\bWeapon\b/.test(type) && /(Missile|Bomb|Rocket|Torpedo)/.test(type)) return "weapon";
  if (/\bWeapon\b/.test(type)) return "other";   // shells and bullets: the gun is left out (Tommy 8/12)
  if (/Parachutist|Human/.test(type)) return "chute";
  if (/\bAir\b/.test(type) && /Rotorcraft/.test(type)) return "helo";
  if (/\bAir\b/.test(type)) return "plane";
  if (/\bSea\b|Watercraft/.test(type)) return "ship";
  if (/\bGround\b/.test(type)) return "ground";
  return "other";
}

/** Splits "a,b\,c,d" on the unescaped commas. */
function fields(line: string): string[] {
  const out: string[] = [];
  let cur = "", i = 0;
  for (; i < line.length; i++) {
    const c = line[i];
    if (c === "\\" && i + 1 < line.length) { cur += line[i + 1]; i++; continue; }
    if (c === ",") { out.push(cur); cur = ""; continue; }
    cur += c;
  }
  out.push(cur);
  return out;
}

/** Parses the text of an .acmi file. Objects that never move (buildings) keep one sample. */
export function parseAcmi(text: string): Acmi {
  const objects = new Map<string, Obj>();
  const events: AcmiEvent[] = [];
  const last = new Map<string, number[]>();   // id → last [lon, lat, alt, roll, pitch, yaw, u, v, heading] (raw)
  let refLon = 0, refLat = 0, ref = "", title = "", t = 0, cosLat = 1, tMax = 0;
  let pending = "";
  let pos = 0;
  const n = text.length;
  while (pos < n) {
    let e = text.indexOf("\n", pos);
    if (e < 0) e = n;
    let line = text.slice(pos, e);
    pos = e + 1;
    if (line.endsWith("\r")) line = line.slice(0, -1);
    if (line.endsWith("\\")) { pending += line.slice(0, -1) + "\n"; continue; }
    if (pending) { line = pending + line; pending = ""; }
    if (!line || line.startsWith("//")) continue;
    if (line.charCodeAt(0) === 0xfeff) line = line.slice(1);
    const c0 = line[0];
    if (c0 === "#") { t = Number(line.slice(1)) || t; if (t > tMax) tMax = t; continue; }
    if (c0 === "-") {
      const o = objects.get(line.slice(1).trim().toLowerCase());
      if (o) { o.removed = true; o.t1 = t; }
      continue;
    }
    if (line.startsWith("FileType") || line.startsWith("FileVersion")) continue;
    const comma = line.indexOf(",");
    if (comma < 0) continue;
    const id = line.slice(0, comma).toLowerCase();
    if (id === "0") {
      for (const f of fields(line.slice(comma + 1))) {
        const eq = f.indexOf("=");
        const k = f.slice(0, eq), v = f.slice(eq + 1);
        if (k === "ReferenceLongitude") refLon = Number(v) || 0;
        else if (k === "ReferenceLatitude") { refLat = Number(v) || 0; cosLat = Math.cos((refLat * Math.PI) / 180); }
        else if (k === "ReferenceTime") ref = v;
        else if (k === "Title") title = v;
        else if (k === "Event") {
          const p = v.split("|");
          const ev: AcmiEvent = { t, type: p[0], ids: p.slice(1, -1).map((x) => x.toLowerCase()).filter(Boolean), text: p[p.length - 1] ?? "" };
          if (p.length === 2) { const x = p[1].toLowerCase(); if (objects.has(x)) { ev.ids = [x]; ev.text = ""; } else { ev.ids = []; ev.text = p[1]; } }
          events.push(ev);
          if (ev.type === "Destroyed") for (const x of ev.ids) { const o = objects.get(x); if (o) { o.destroyed = true; o.t1 = t; } }
        }
      }
      continue;
    }
    let o = objects.get(id);
    const fs = fields(line.slice(comma + 1));
    let tpos: string | null = null;
    for (const f of fs) {
      const eq = f.indexOf("=");
      if (eq < 0) continue;
      const k = f.slice(0, eq), v = f.slice(eq + 1);
      if (k === "T") { tpos = v; continue; }
      if (!o) { o = { id, type: "", kind: "other", name: "", pilot: "", group: "", coal: "", color: "", t0: t, t1: t, removed: false, destroyed: false, t: [], x: [], y: [], z: [], hdg: [], props: {} }; objects.set(id, o); }
      if (k === "Type") { o.type = v; o.kind = kindOf(v); }
      else if (k === "Name") o.name = v;
      else if (k === "Pilot") o.pilot = v.trim();
      else if (k === "Group") o.group = v;
      else if (k === "Coalition") o.coal = v;
      else if (k === "Color") o.color = v;
      else if (k === "Parent") o.parent = v.toLowerCase();
      else if (PROPS.includes(k) && (k !== "AGL" || air(o))) { const num = Number(v); if (isFinite(num)) (o.props[k] ??= []).push([t, num]); }
    }
    if (!o) { o = { id, type: "", kind: "other", name: "", pilot: "", group: "", coal: "", color: "", t0: t, t1: t, removed: false, destroyed: false, t: [], x: [], y: [], z: [], hdg: [], props: {} }; objects.set(id, o); }
    if (t > o.t1) o.t1 = t;
    if (tpos !== null) {
      const parts = tpos.split("|");
      // prev[9] = how many fields this object writes (3, 6 or 9): later lines may write fewer.
      const prev = last.get(id) ?? [NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, 0];
      // Kept in one layout whatever the form: lon, lat, alt, roll, pitch, yaw, U, V, heading.
      const slot = parts.length === 5 ? [0, 1, 2, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
      for (let i = 0; i < parts.length && i < 9; i++) if (parts[i] !== "") prev[slot[i]] = Number(parts[i]);
      prev[9] = Math.max(prev[9], parts.length);
      last.set(id, prev);
      const lon = prev[0], lat = prev[1], alt = prev[2];
      if (!isFinite(lon) || !isFinite(lat)) continue;
      const hdg = isFinite(prev[8]) ? prev[8] : prev[9] >= 6 ? prev[5] : NaN;
      const x = lon * M_PER_DEG * cosLat, y = lat * M_PER_DEG;
      const k = o.t.length;
      // Same time twice: keep the newest values.
      const pit = prev[4], rol = prev[3], u = prev[6], vv = prev[7];
      if (k && o.t[k - 1] === t) { o.x[k - 1] = x; o.y[k - 1] = y; o.z[k - 1] = alt; o.hdg[k - 1] = hdg; if (o.yaw) o.yaw[k - 1] = prev[5]; if (o.pitch) { o.pitch[k - 1] = pit; o.roll![k - 1] = rol; o.u![k - 1] = u; o.v![k - 1] = vv; } }
      else {
        (o.yaw ??= new Array(k).fill(NaN)).push(prev[5]); o.t.push(t); o.x.push(x); o.y.push(y); o.z.push(isFinite(alt) ? alt : (k ? o.z[k - 1] : 0)); o.hdg.push(hdg);
        if (air(o)) { if (!o.pitch) { o.pitch = new Array(k).fill(NaN); o.roll = new Array(k).fill(NaN); o.u = new Array(k).fill(NaN); o.v = new Array(k).fill(NaN); } o.pitch.push(pit); o.roll!.push(rol); o.u!.push(u); o.v!.push(vv); }
      }
    }
  }
  for (const o of objects.values()) if (!o.t.length) o.t0 = o.t1;
  return { ref, refLon, refLat, title, duration: tMax, objects, events };
}

/** Index of the last sample at or before time t (−1 if none). */
export function idxAt(o: Obj, t: number): number {
  let lo = 0, hi = o.t.length - 1, r = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (o.t[m] <= t) { r = m; lo = m + 1; } else hi = m - 1; }
  return r;
}
/** Position at time t, linear between samples. */
export function posAt(o: Obj, t: number): { x: number; y: number; z: number } | null {
  if (!o.t.length) return null;
  const i = idxAt(o, t);
  if (i < 0) return t >= o.t0 - 1 ? { x: o.x[0], y: o.y[0], z: o.z[0] } : null;
  if (i >= o.t.length - 1) return { x: o.x[i], y: o.y[i], z: o.z[i] };
  const f = (t - o.t[i]) / (o.t[i + 1] - o.t[i] || 1);
  return { x: o.x[i] + (o.x[i + 1] - o.x[i]) * f, y: o.y[i] + (o.y[i + 1] - o.y[i]) * f, z: o.z[i] + (o.z[i + 1] - o.z[i]) * f };
}
/** Velocity (m/s, east/north/up) around time t, from the samples about `span` seconds apart. */
export function velAt(o: Obj, t: number, span = 1): { vx: number; vy: number; vz: number; gs: number; tas: number } {
  const a = posAt(o, t - span / 2), b = posAt(o, t + span / 2);
  if (!a || !b) return { vx: 0, vy: 0, vz: 0, gs: 0, tas: 0 };
  const vx = (b.x - a.x) / span, vy = (b.y - a.y) / span, vz = (b.z - a.z) / span;
  const gs = Math.hypot(vx, vy);
  return { vx, vy, vz, gs, tas: Math.hypot(gs, vz) };
}
/** Load factor at time t (Tommy 9/12: physics, as Tacview computes it): n = (a − g)/g, with a the second derivative
 *  of the position (east/north/up) and g = 9.81 m/s² down. Projected on the aircraft's vertical axis (roll, pitch,
 *  heading) it is the G the pilot reads; without the attitude, the magnitude. The file's VerticalGForce wins if written. */
export function gAt(o: Obj, t: number, span = 1): number {
  const rec = o.props.VerticalGForce ? propAt(o, "VerticalGForce", t) : undefined;
  if (rec !== undefined) return rec;
  const a = velAt(o, t - span / 2, span), b = velAt(o, t + span / 2, span);
  const fx = (b.vx - a.vx) / span, fy = (b.vy - a.vy) / span, fz = (b.vz - a.vz) / span + 9.81;
  const k = idxAt(o, t), th = o.pitch?.[k], ph = o.roll?.[k], ps = o.hdg[k];
  if (k < 0 || th === undefined || ph === undefined || !isFinite(th) || !isFinite(ph) || !isFinite(ps)) return Math.hypot(fx, fy, fz) / 9.81;
  const r = Math.PI / 180, sT = Math.sin(th * r), cT = Math.cos(th * r), sP = Math.sin(ps * r), cP = Math.cos(ps * r), sR = Math.sin(ph * r), cR = Math.cos(ph * r);
  // Up axis: level up (−sinψ sinθ, −cosψ sinθ, cosθ) turned toward the right wing (cosψ, −sinψ, 0) by the roll.
  const ux = cR * -sP * sT + sR * cP, uy = cR * -cP * sT - sR * sP, uz = cR * cT;
  return (fx * ux + fy * uy + fz * uz) / 9.81;
}
/** Value of an extra property at time t (last written before t), or undefined. */
export function propAt(o: Obj, k: string, t: number): number | undefined {
  const s = o.props[k];
  if (!s?.length) return undefined;
  let r: number | undefined;
  for (const [tt, v] of s) { if (tt > t) break; r = v; }
  return r;
}
export const dist3 = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const dist2 = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** A player, not an AI unit. DCS2ACMI writes no "client" flag: the only sign is the name.
 *  AI pilots carry the unit name from the mission editor ("KC135 - Arco 1-1", "AutoCAP CAP 839-1",
 *  "MiG-29A No.1_AID-71-01", "CAT Airline Traffic … Unit 01", "Enfield-1-1"); players carry their
 *  nick, often after the callsign ("STING 1-4 - ELGRI") or with "|", "{527th}", "[FD]".
 *  ac = the aircraft (Name=): AWACS, tankers and airliners nobody flies are always AI.
 *  Checked on the 12 Tacview of the site (11/12/2026). Unsure names still go to the matching. */
const AI_TYPES = /^(E-3A|E-2C|A-50|KJ-2000|KC-?135|KC135MPRS|KC-?130|S-3B Tanker|IL-78M|[AB]_\d{3})$/i;
const AI_CALLSIGN = /^(Texaco|Arco|Shell|Darkstar|Magic|Wizard|Overlord|Focus)(\b|_)/i;
/** Surely AI: nobody flies these aircraft, or the name is a generator's (AutoCAP, CAT Airline, Unit 01, _AID-). */
export const isSureAi = (name: string, ac = "") =>
  !name || /^(Pilot|AI)\b/i.test(name) || (!!ac && AI_TYPES.test(ac)) || (!/[|{}[\]]/.test(name) && (/(^|\s)(AutoCAP|CAT Airline)|Unit \d+$|_AID-\d+-\d+$/i.test(name) || AI_CALLSIGN.test(name)));
/** known = names already matched to a member (by hand or remembered): always players, whatever the name looks like. */
export const isHumanName = (name: string, ac = "", known?: Set<string>) => {
  if (name && known?.has(name)) return true;
  if (isSureAi(name, ac)) return false;
  if (/[|{}[\]]/.test(name)) return true;
  if (/^[A-Za-z]+[ _-]?\d[-\d. ]*\s+-\s+[A-Za-z]/.test(name)) return true;   // "STING 1-4 - ELGRI"
  return !/^[A-Za-z]+[- ]?\d[-\d ]*$|\d+-\d+\s*$|\s\d+-\d+\s+-\s|^[A-Za-z]+ [A-Za-z]+-\d+$/i.test(name);
};

/** Text of a Tacview file in the browser or in Node: plain .acmi, or zipped (first entry, deflate). */
export async function acmiText(buf: Uint8Array): Promise<string> {
  if (buf[0] !== 0x50 || buf[1] !== 0x4b) return new TextDecoder().decode(buf);
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const method = dv.getUint16(8, true), csize = dv.getUint32(18, true), nlen = dv.getUint16(26, true), xlen = dv.getUint16(28, true);
  const start = 30 + nlen + xlen;
  const data = buf.slice(start, csize ? start + csize : undefined);
  if (method === 0) return new TextDecoder().decode(data);
  const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return await new Response(ds).text();
}
