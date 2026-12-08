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
import { RUNWAY_AIM } from "../lib/runways-aim.ts";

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
export function staticsOf(mission: Lua): { x: number; z: number; type: string }[] {
  const out: { x: number; z: number; type: string }[] = [];
  for (const side of Object.values(obj(obj(mission).coalition)))
    for (const country of Object.values(obj(obj(side).country)))
      for (const g of Object.values(obj(obj(obj(country).static).group)))
        for (const u of Object.values(obj(obj(g).units))) {
          const o = obj(u);
          if (typeof o.x === "number" && typeof o.y === "number") out.push({ x: o.x, z: o.y, type: String(o.type ?? "") });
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

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = process.argv[2];
  if (!file) { console.error("uso: scripts/miz-aim.ts <file.miz> [--write]"); process.exit(1); }
  const zip = await JSZip.loadAsync(readFileSync(file));
  const mission = parseLua(await zip.file("mission")!.async("string"));
  const map = String(obj(mission).theatre ?? "");
  const st = staticsOf(mission);
  const { aim, ends, lost } = measure(map, st);
  console.log(`${map}: ${st.length} statiche, ${ends.size} testate misurate, ${lost.length} non su una pista nota`);
  const side = (c: number) => `${Math.abs(c).toFixed(1)} m ${c >= 0 ? "a destra" : "a sinistra"} della centerline`;
  for (const [k, e] of [...ends].sort()) console.log(`  ${k}:${e.thr ? ` soglia ${Math.round(e.thr.along)} m rispetto a quella reale, ${side(e.thr.cross)};` : ""}${aim[k].aim !== undefined ? ` aiming point a ${aim[k].aim} m dalla soglia` : " aiming point mancante (resta ICAO)"}${e.aim ? `, ${side(e.aim.cross)}` : ""}${aim[k].thr ? " → soglia corretta" : ""}`);
  for (const s of lost) console.log(`  statica non abbinata: x ${Math.round(s.x)} z ${Math.round(s.z)}`);
  if (process.argv.includes("--write")) {
    const all = { ...RUNWAY_AIM, ...aim };
    const body = Object.keys(all).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(all[k])},`).join("\n");
    const p = new URL("../lib/runways-aim.ts", import.meta.url);
    const src = readFileSync(p, "utf8");
    writeFileSync(p, src.replace(/= \{[\s\S]*\};\s*$/, `= {\n${body}\n};\n`));
    console.log(`scritto lib/runways-aim.ts (${Object.keys(all).length} testate)`);
  }
}
