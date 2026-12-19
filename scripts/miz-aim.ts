// Aiming points from Tommy's .miz (Landing Board, 8/12/2026): one static per runway end, on the
// centreline at the start of the aiming-point marks nearest the threshold (any type, no name);
// optionally one more on the centre of the threshold, where DCS's runway starts elsewhere.
//   node --experimental-strip-types scripts/miz-aim.ts <file.miz> [--write]
// Prints what it found and, with --write, adds it to lib/runways-aim.ts:
//   aim = metres from the threshold to the static;
//   thr (and hdg, with both ends) moved so the centreline passes through the statics, where DCS's
//   runway isn't exactly where the real one is (runways-data.ts comes from the real airfields).
import { readFileSync, writeFileSync } from "node:fs";
import JSZip from "jszip";
import { RUNWAYS, runwayKey, onAxis, type Runway } from "../lib/runways.ts";
import { RUNWAY_AIM, RUNWAY_NEW } from "../lib/runways-aim.ts";
import { RUNWAY_DCS } from "../lib/runways-dcs.ts";
import { marksOf } from "../lib/runway-marks.ts";

type Lua = string | number | boolean | null | { [k: string]: Lua };

/** A Lua table constructor, as DCS writes the mission file. */
export function parseLua(src: string): Lua {
  let i = 0;
  const ws = () => { for (;;) { while (/\s/.test(src[i] ?? "")) i++; if (src.startsWith("--", i)) { while (i < src.length && src[i] !== "\n") i++; } else return; } };
  const str = (): string => { const q = src[i++]; let o = ""; while (src[i] !== q) { if (src[i] === "\\") { i++; const c = src[i++]; o += c === "n" ? "\n" : c; } else o += src[i++]; } i++; return o; };
  const val = (): Lua => {
    ws();
    const c = src[i];
    if (c === "{") {
      i++; const t: { [k: string]: Lua } = {}; let n = 1;
      for (;;) {
        ws(); if (src[i] === "}") { i++; return t; }
        let k: string | undefined;
        if (src[i] === "[") { i++; const kv = val(); ws(); i++; ws(); i++; k = String(kv); }
        else { const m = /^[A-Za-z_]\w*\s*=(?!=)/.exec(src.slice(i, i + 80)); if (m) { k = m[0].replace(/\s*=$/, ""); i += m[0].length; } }
        const v = val(); t[k ?? String(n++)] = v;
        ws(); if (src[i] === "," || src[i] === ";") i++;
      }
    }
    if (c === '"' || c === "'") return str();
    const m = /^(-?\d+(\.\d+)?([eE][-+]?\d+)?|true|false|nil)/.exec(src.slice(i, i + 40));
    if (!m) throw new Error(`Lua: unexpected "${src.slice(i, i + 20)}"`);
    i += m[0].length;
    return m[0] === "true" ? true : m[0] === "false" ? false : m[0] === "nil" ? null : Number(m[0]);
  };
  const eq = src.indexOf("=");
  i = /^\s*\w+\s*=/.test(src) ? eq + 1 : 0;
  return val();
}

const obj = (v: Lua | undefined) => (v && typeof v === "object" ? v : {}) as { [k: string]: Lua };

/** The statics of a mission: [x north, z east, type]. */
export function staticsOf(mission: Lua): { x: number; z: number; type: string; name: string }[] {
  const out: { x: number; z: number; type: string; name: string }[] = [];
  for (const side of Object.values(obj(obj(mission).coalition)))
    for (const country of Object.values(obj(obj(side).country)))
      for (const g of Object.values(obj(obj(obj(country).static).group)))
        for (const u of Object.values(obj(obj(g).units))) {
          const o = obj(u);
          if (typeof o.x === "number" && typeof o.y === "number") out.push({ x: o.x, z: o.y, type: String(o.type ?? ""), name: String(obj(g).name ?? o.name ?? "") });
        }
  return out;
}

/** Each static on the runway end it marks: on the runway (±half width + 60 m). Under 100 m from
 *  the threshold (or up to 300 m before it) it marks the threshold itself (optional: where DCS's
 *  runway starts elsewhere than the real one); further on, up to half the runway, the aiming point. */
export function measure(map: string, statics: { x: number; z: number }[], list: Runway[] = RUNWAYS) {
  type Hit = { r: Runway; along: number; cross: number; s: { x: number; z: number } };
  const ends = new Map<string, { r: Runway; thr?: Hit; aim?: Hit }>();
  const lost: { x: number; z: number }[] = [];
  for (const s of statics) {
    let best: Hit | undefined;
    for (const r of list) {
      if (r.map !== map) continue;
      const { along, cross } = onAxis(r, s.z, s.x);
      if (along < -300 || along > r.len / 2 || Math.abs(cross) > r.wid / 2 + 60) continue;
      // a static near one threshold is also deep past the other one: the nearer end wins
      if (!best || Math.abs(along) < Math.abs(best.along)) best = { r, along, cross, s };
    }
    if (!best) { lost.push(s); continue; }
    const k = runwayKey(best.r), e = ends.get(k) ?? { r: best.r };
    if (best.along < 100) e.thr = best; else if (!e.aim || best.along < e.aim.along) e.aim = best;
    ends.set(k, e);
  }
  const aim: typeof RUNWAY_AIM = {};
  for (const [k, e] of ends) {
    const r = e.r, out: (typeof RUNWAY_AIM)[string] = {};
    // the course: through the statics of this end and of the other end of the same runway
    const opp = [...ends.values()].find((g) => g.r !== r && g.r.ab === r.ab && Math.abs(((g.r.hdg - r.hdg + 540) % 360) - 180) > 170 && Math.abs(onAxis(r, (g.aim ?? g.thr)!.s.z, (g.aim ?? g.thr)!.s.x).cross) < r.wid);
    const mine = (e.thr ?? e.aim)!.s, theirs = opp && (opp.thr ?? opp.aim)!.s;
    let hdg = r.hdg;
    if (theirs) { hdg = (Math.atan2(theirs.z - mine.z, theirs.x - mine.x) * 180) / Math.PI; hdg = Math.round(((hdg + 360) % 360) * 10) / 10; }
    const h = (hdg * Math.PI) / 180;
    if (e.thr) {
      out.thr = { x: Math.round(e.thr.s.x), z: Math.round(e.thr.s.z) };
      out.len = Math.round(r.len - e.thr.along);
      if (e.aim) out.aim = Math.round(e.aim.along - e.thr.along);
    } else if (e.aim) {
      out.aim = Math.round(e.aim.along);
      if (Math.abs(e.aim.cross) > 3 || Math.abs(hdg - r.hdg) > 0.2)   // onto the statics' centreline
        out.thr = { x: Math.round(e.aim.s.x - e.aim.along * Math.cos(h)), z: Math.round(e.aim.s.z - e.aim.along * Math.sin(h)) };
    }
    if (hdg !== r.hdg) out.hdg = hdg;
    aim[k] = out;
  }
  return { aim, ends, lost };
}

/** A static named as in the guide (Tommy 19/12): "Base Pista tipo" in any order ("Incirlik 05 aim", "Akrotiri aim 10",
 *  "bassel soglia 35l"); DCS's "-1" copies suffix is dropped. tipo: aim (centre of the aiming point), soglia (centre of the
 *  threshold), bordo (edge of the asphalt at the threshold). */
export function parseName(n: string): { base: string; rwy: string; kind: "aim" | "soglia" | "bordo" } | undefined {
  const t = n.toLowerCase().replace(/-\d+$/, "").split(/[\s_]+/).filter(Boolean);
  const kind = t.find((w) => w === "aim" || w === "soglia" || w === "bordo") as "aim" | "soglia" | "bordo" | undefined;
  const rw = t.find((w) => /^\d{1,2}[lrc]?$/.test(w));
  if (!kind || !rw) return undefined;
  const base = t.filter((w) => w !== kind && w !== rw).join(" ");
  return base ? { base, rwy: String(Number(rw.replace(/[lrc]$/, ""))) + rw.replace(/^\d+/, "").toUpperCase(), kind } : undefined;
}
const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const sameBase = (ab: string, base: string) => { const a = flat(ab), b = flat(base); return !!b && (a.includes(b) || b.includes(a) || a.slice(0, 5) === b.slice(0, 5)); };

/** Runway ends from named statics: for a runway of the table its aim/threshold/length/width; for one the table hasn't
 *  (Bassel Al-Assad…) a new runway on the axis of the Runway Export. The aim static is the CENTRE of the aiming point. */
export function measureNamed(map: string, statics: { x: number; z: number; name: string }[], list: Runway[] = RUNWAYS) {
  type P = { x: number; z: number };
  const groups = new Map<string, { base: string; rwy: string; aim?: P; soglia?: P; bordo?: P }>();
  const skipped: string[] = [];
  for (const s of statics) {
    const p = parseName(s.name); if (!p) { if (s.name) skipped.push(s.name); continue; }
    const k = `${flat(p.base)}|${p.rwy}`, g = groups.get(k) ?? { base: p.base, rwy: p.rwy };
    g[p.kind] = { x: s.x, z: s.z }; groups.set(k, g);
  }
  // DCS axis through a point (within 60 m of its line, up to 1 km past its ends: at Bassel the DCS rectangle is
  // 2 km long, the painted runways 2.5 and 2.8 km): unit vector and its base name.
  const axisAt = (q: P) => {
    for (const [m, ab, ax, az, bx, bz] of RUNWAY_DCS) {
      if (m !== map) continue;
      const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      const al = (q.x - ax) * ux + (q.z - az) * uz, cr = (q.z - az) * ux - (q.x - ax) * uz;
      if (Math.abs(cr) < 60 && al > -1000 && al < L + 1000) return { ab, ax, az, ux, uz };
    }
    return undefined;
  };
  const aim: typeof RUNWAY_AIM = {}, added: Runway[] = [], report: string[] = [];
  for (const g of groups.values()) {
    const ref = g.soglia ?? g.aim; if (!ref) { skipped.push(`${g.base} ${g.rwy} (solo bordo)`); continue; }
    const r = list.find((x) => x.map === map && x.name.toUpperCase() === g.rwy && sameBase(x.ab, g.base));
    const ax = axisAt(ref);
    const opp = [...groups.values()].find((o) => o !== g && flat(o.base) === flat(g.base) && (o.soglia ?? o.aim) && axisAt((o.soglia ?? o.aim)!)?.ax === ax?.ax && Math.abs(Number(o.rwy.replace(/\D/g, "")) - Number(g.rwy.replace(/\D/g, ""))) === 18);
    // landing direction: towards the aim, else towards the other end, else the table's course
    let ux: number, uz: number;
    const far = g.aim && g.soglia ? g.aim : opp ? (opp.soglia ?? opp.aim)! : undefined;
    if (ax) { const sg = far ? Math.sign((far.x - ref.x) * ax.ux + (far.z - ref.z) * ax.uz) || 1 : r ? Math.sign(Math.cos((r.hdg * Math.PI) / 180) * ax.ux + Math.sin((r.hdg * Math.PI) / 180) * ax.uz) || 1 : 1; ux = ax.ux * sg; uz = ax.uz * sg; }
    else if (far) { const L = Math.hypot(far.x - ref.x, far.z - ref.z); ux = (far.x - ref.x) / L; uz = (far.z - ref.z) / L; }
    else if (r) { ux = Math.cos((r.hdg * Math.PI) / 180); uz = Math.sin((r.hdg * Math.PI) / 180); }
    else { skipped.push(`${g.base} ${g.rwy} (nessun asse)`); continue; }
    const hdg = Math.round((((Math.atan2(uz, ux) * 180) / Math.PI + 360) % 360) * 100) / 100;
    const onLine = (q: P) => (ax ? { x: ax.ax + ((q.x - ax.ax) * ax.ux + (q.z - ax.az) * ax.uz) * ax.ux, z: ax.az + ((q.x - ax.ax) * ax.ux + (q.z - ax.az) * ax.uz) * ax.uz } : q);
    const along = (q: P, o: P) => (q.x - o.x) * ux + (q.z - o.z) * uz;
    const thr = g.soglia ? onLine(g.soglia) : r ? r.thr : undefined;
    if (!thr) { skipped.push(`${g.base} ${g.rwy} (manca la soglia)`); continue; }
    const os = opp?.soglia ? onLine(opp.soglia) : undefined;
    const len = os ? Math.round(along(os, thr)) : r ? Math.round(r.len - (g.soglia ? along(thr, r.thr) : 0)) : undefined;
    if (!len) { skipped.push(`${g.base} ${g.rwy} (manca la soglia opposta: lunghezza)`); continue; }
    // width = twice the edge static's distance from the axis; with an edge at both ends, their mean (one physical runway)
    const half = (bw: P) => Math.abs((bw.z - thr.z) * ux - (bw.x - thr.x) * uz);
    const bws = [g.bordo, opp?.bordo].filter((b): b is P => !!b);
    const wid = bws.length ? Math.round((2 * bws.reduce((a, b) => a + half(b), 0)) / bws.length) : r?.wid ?? 45;
    const aimStart = g.aim ? Math.round(along(g.aim, thr) - marksOf(len).aL / 2) : undefined;
    const out = { thr: { x: Math.round(thr.x), z: Math.round(thr.z) }, hdg, len, wid, ...(aimStart !== undefined ? { aim: aimStart } : {}) };
    if (r) aim[runwayKey(r)] = out;
    else added.push({ map, ab: ax?.ab ?? g.base, name: g.rwy, ...out });
    report.push(`  ${r ? runwayKey(r) : `NUOVA ${map}|${ax?.ab ?? g.base}|${g.rwy}`}: rotta ${hdg}°, lunghezza ${len} m, larghezza ${wid} m${g.aim ? `, centro aiming point a ${Math.round(along(g.aim, thr))} m dalla soglia` : ", aiming point ICAO"}${r && g.soglia ? `, soglia ${Math.round(along(thr, r.thr))} m rispetto alla tabella` : ""}`);
  }
  return { aim, added, report, skipped };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = process.argv[2];
  if (!file) { console.error("uso: scripts/miz-aim.ts <file.miz> [--write]"); process.exit(1); }
  const zip = await JSZip.loadAsync(readFileSync(file));
  const mission = parseLua(await zip.file("mission")!.async("string"));
  const map = String(obj(mission).theatre ?? "");
  const all0 = staticsOf(mission);
  const named = measureNamed(map, all0.filter((s) => parseName(s.name)));
  console.log(`${map}: statiche con nome → ${named.report.length} testate`); named.report.forEach((l) => console.log(l));
  if (named.skipped.length) console.log("  scartate: " + named.skipped.join(", "));
  const st = all0.filter((s) => !parseName(s.name));
  const { aim: aim0, ends, lost } = measure(map, st);
  const aim = { ...aim0, ...named.aim };
  console.log(`${map}: ${st.length} statiche, ${ends.size} testate misurate, ${lost.length} non su una pista nota`);
  const side = (c: number) => `${Math.abs(c).toFixed(1)} m ${c >= 0 ? "a destra" : "a sinistra"} della centerline`;
  for (const [k, e] of [...ends].sort()) console.log(`  ${k}:${e.thr ? ` soglia ${Math.round(e.thr.along)} m rispetto a quella reale, ${side(e.thr.cross)};` : ""}${aim[k].aim !== undefined ? ` aiming point a ${aim[k].aim} m dalla soglia` : " aiming point mancante (resta ICAO)"}${e.aim ? `, ${side(e.aim.cross)}` : ""}${aim[k].thr ? " → soglia corretta" : ""}`);
  for (const s of lost) console.log(`  statica non abbinata: x ${Math.round(s.x)} z ${Math.round(s.z)}`);
  if (process.argv.includes("--write")) {
    const all = { ...RUNWAY_AIM, ...aim };
    const body = Object.keys(all).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(all[k])},`).join("\n");
    const p = new URL("../lib/runways-aim.ts", import.meta.url);
    const src = readFileSync(p, "utf8");
    const keep = RUNWAY_NEW.filter((x) => !named.added.some((y) => y.map === x.map && y.ab === x.ab && y.name === x.name));
    const nw = [...keep, ...named.added].map((x) => `  ${JSON.stringify(x)},`).join("\n");
    writeFileSync(p, src.replace(/RUNWAY_AIM[^=]*= \{[\s\S]*?\n\};\n/, (m) => m.replace(/= \{[\s\S]*\};\n$/, `= {\n${body}\n};\n`)).replace(/RUNWAY_NEW: Runway\[\] = \[[\s\S]*?\n?\];/, `RUNWAY_NEW: Runway[] = [\n${nw}\n];`));
    console.log(`scritto lib/runways-aim.ts (${Object.keys(all).length} testate)`);
  }
}
