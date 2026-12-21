// Import of drawings into the event Intel map (Tommy 8/12/2026): from the mission editor of DCS
// (.miz: the "drawings" of the mission, layers Blue / Red / Neutral / Common / Author) and from
// Google Earth (.kmz / .kml). Everything imported stays editable and remembers its file.
import { fromDcs, type Theatre } from "./dcs-maps.ts";
import type { Asset, LL, MEl, MVis, Own, ThreatEl } from "./intel-map.ts";
import { GROUND_CAT, SHIP_CLASS, SUPPORT_AIR } from "./dcs-units.ts";
import type { AirRole, ShipCls, UnitCat } from "./nato.ts";

// ---------- a small Lua table reader (the .miz "mission" file is one Lua assignment) ----------
type LuaV = string | number | boolean | null | LuaT;
export type LuaT = { [k: string]: LuaV };
export function parseLua(src: string): LuaT {
  let i = src.indexOf("{"); if (i < 0) throw new Error("lua");
  const ws = () => { for (;;) { while (i < src.length && /\s/.test(src[i])) i++; if (src.startsWith("--", i)) { const e = src.indexOf("\n", i); i = e < 0 ? src.length : e; } else break; } };
  const str = (): string => {
    const q = src[i++]; let out = "";
    while (i < src.length && src[i] !== q) {
      if (src[i] === "\\") { const c = src[i + 1]; out += c === "n" ? "\n" : c === "t" ? "\t" : c === "\n" ? "\n" : c; i += 2; } else out += src[i++];
    }
    i++; return out;
  };
  const val = (): LuaV => {
    ws(); const c = src[i];
    if (c === "{") return table();
    if (c === '"' || c === "'") return str();
    if (src.startsWith("[[", i)) { const e = src.indexOf("]]", i); const s = src.slice(i + 2, e); i = e + 2; return s; }
    const m = /^(-?(?:0x[0-9a-f]+|\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|true|false|nil)/i.exec(src.slice(i, i + 40));
    if (!m) throw new Error(`lua@${i}`);
    i += m[0].length;
    return m[0] === "true" ? true : m[0] === "false" ? false : m[0] === "nil" ? null : Number(m[0]);
  };
  const table = (): LuaT => {
    i++; const t: LuaT = {}; let n = 1;
    for (;;) {
      ws(); if (src[i] === "}") { i++; return t; }
      let k: string;
      if (src[i] === "[") { i++; ws(); const kv = val(); ws(); i++; ws(); i++; k = String(kv); }
      else { const m = /^[A-Za-z_]\w*\s*=(?!=)/.exec(src.slice(i, i + 80)); if (m) { k = m[0].replace(/\s*=$/, ""); i += m[0].length; } else k = String(n++); }
      t[k] = val(); ws(); if (src[i] === "," || src[i] === ";") i++;
    }
  };
  return table();
}
const arr = (t: LuaV | undefined): LuaT[] => (t && typeof t === "object" ? Object.keys(t).sort((a, b) => +a - +b).map((k) => t[k]).filter((v): v is LuaT => !!v && typeof v === "object") : []);
/** DCS colour "0xRRGGBBAA" → "#rrggbb" and alpha 0-1. */
export const dcsColor = (s: unknown): { c: string; a: number } | null => {
  if (typeof s !== "string" || !/^0x[0-9a-f]{8}$/i.test(s)) return null;
  return { c: "#" + s.slice(2, 8).toLowerCase(), a: parseInt(s.slice(8, 10), 16) / 255 };
};
const nid = () => "im" + Math.random().toString(36).slice(2, 9);
const NMm = 1852;

/** The drawings of a mission → elements of the Intel map. */
export function fromMission(T: Theatre, mission: LuaT, file: string): MEl[] {
  const out: MEl[] = [];
  const layers = arr((mission.drawings as LuaT | undefined)?.layers as LuaV);
  for (const layer of layers) {
    const ln = String(layer.name ?? "").toLowerCase();
    const vis: MVis = ln === "blue" ? "blue" : ln === "red" ? "red" : "all";
    for (const o of arr(layer.objects as LuaV)) {
      const mx = Number(o.mapX), my = Number(o.mapY); if (!Number.isFinite(mx) || !Number.isFinite(my)) continue;
      const at = (dx = 0, dy = 0): LL => { const [la, lo] = fromDcs(T, mx + dx, my + dy); return [la, lo]; };
      const col = dcsColor(o.colorString), fill = dcsColor(o.fillColorString);
      const base = { id: nid(), vis, name: typeof o.name === "string" ? o.name.slice(0, 80) : undefined, color: col?.c, c0: col?.c, w: Math.min(4, Math.max(0.5, Number(o.thickness) / 8 || 1)), src: file };
      const dash = o.style === "dash" || o.style === "dot2" ? "dash" : o.style === "dot" ? "dot" : "solid";
      const fillOf = { fill: (fill && fill.a > 0.02 ? "solid" : "none") as "solid" | "none", fo: fill ? Math.min(0.6, fill.a) : 0 };
      const pts = arr(o.points as LuaV).map((p) => at(Number(p.x) || 0, Number(p.y) || 0));
      const type = String(o.primitiveType);
      if (type === "Line") {
        if (pts.length < 2) continue;
        if (o.closed === true && pts.length >= 3) out.push({ ...base, t: "area", shape: "poly", pts, dash, fill: "none" });
        else out.push({ ...base, t: "line", pts, style: dash === "solid" ? "solid" : dash });
      } else if (type === "Polygon") {
        const mode = String(o.polygonMode);
        if (mode === "circle") out.push({ ...base, t: "area", shape: "circle", pts: [at()], r: (Number(o.radius) || 1000) / NMm, dash, ...fillOf });
        else if (mode === "oval") out.push({ ...base, t: "area", shape: "ellipse", pts: [at()], r: (Number(o.r1) || 1000) / NMm, ry: (Number(o.r2) || 500) / NMm, rot: Number(o.angle) || 0, dash, ...fillOf });
        else if (mode === "rect") {
          const w = Number(o.width) || 1000, h = Number(o.height) || 1000, a = (Number(o.angle) || 0) * Math.PI / 180;
          const c4 = [[-h / 2, -w / 2], [-h / 2, w / 2], [h / 2, w / 2], [h / 2, -w / 2]].map(([x, y]) => at(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)));
          out.push({ ...base, t: "area", shape: "poly", pts: c4, dash, ...fillOf });
        } else if (pts.length >= 3) out.push({ ...base, t: "area", shape: "poly", pts, dash, ...fillOf });
      } else if (type === "TextBox" && typeof o.text === "string" && o.text.trim()) {
        out.push({ ...base, t: "note", at: at(), text: o.text.slice(0, 300), off: [0, 0] });
      } else if (type === "Icon") {
        out.push({ ...base, t: "point", at: at(), kind: "pt" });
      }
    }
  }
  return out;
}

// ---------- Google Earth ----------
const kmlColor = (s: string | null | undefined) => (s && /^[0-9a-f]{8}$/i.test(s.trim()) ? "#" + s.trim().slice(6, 8) + s.trim().slice(4, 6) + s.trim().slice(2, 4) : undefined);
export function fromKml(xml: string, file: string): MEl[] {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const styles = new Map<string, string>();
  for (const st of Array.from(doc.getElementsByTagName("Style"))) { const c = st.getElementsByTagName("color")[0]?.textContent; if (st.getAttribute("id") && c) styles.set("#" + st.getAttribute("id"), kmlColor(c) ?? ""); }
  const coords = (s: string | null | undefined): LL[] => (s ?? "").trim().split(/\s+/).map((c) => c.split(",").map(Number)).filter((c) => c.length >= 2 && c.every(Number.isFinite)).map((c) => [c[1], c[0]]);
  const out: MEl[] = [];
  for (const pm of Array.from(doc.getElementsByTagName("Placemark"))) {
    const name = pm.getElementsByTagName("name")[0]?.textContent?.trim().slice(0, 80) || undefined;
    const color = styles.get(pm.getElementsByTagName("styleUrl")[0]?.textContent?.trim() ?? "") || kmlColor(pm.getElementsByTagName("color")[0]?.textContent) || undefined;
    const base = { id: nid(), vis: "all" as MVis, name, color, c0: color, src: file };
    const poly = pm.getElementsByTagName("Polygon")[0], ls = pm.getElementsByTagName("LineString")[0], pt = pm.getElementsByTagName("Point")[0];
    if (poly) { const p = coords(poly.getElementsByTagName("coordinates")[0]?.textContent); if (p.length >= 3) out.push({ ...base, t: "area", shape: "poly", pts: p.slice(0, -1).length >= 3 ? p.slice(0, -1) : p, fill: "solid", fo: 0.1 }); }
    else if (ls) { const p = coords(ls.getElementsByTagName("coordinates")[0]?.textContent); if (p.length >= 2) out.push({ ...base, t: "line", pts: p, style: "solid" }); }
    else if (pt) { const p = coords(pt.getElementsByTagName("coordinates")[0]?.textContent); if (p[0]) out.push({ ...base, t: "point", at: p[0], kind: "pt" }); }
  }
  return out;
}

// ---------- zip (the .miz and .kmz are zip files): the browser's own inflate ----------
export async function unzip(buf: ArrayBuffer, want: (name: string) => boolean): Promise<Map<string, string>> {
  const v = new DataView(buf), out = new Map<string, string>();
  let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("zip");
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
  for (let k = 0; k < n; k++) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl)); p += 46 + nl + xl + cl;
    if (!want(name)) continue;
    const lnl = v.getUint16(off + 26, true), lxl = v.getUint16(off + 28, true), data = new Uint8Array(buf, off + 30 + lnl + lxl, size);
    let bytes: Uint8Array;
    if (method === 0) bytes = data;
    else { const s = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw")); bytes = new Uint8Array(await new Response(s).arrayBuffer()); }
    out.set(name, new TextDecoder().decode(bytes));
  }
  return out;
}
/** A file chosen by the editor → elements (empty when it has no drawings). */
export async function importFile(T: Theatre, f: File): Promise<MEl[]> {
  const low = f.name.toLowerCase();
  if (low.endsWith(".kml")) return fromKml(await f.text(), f.name);
  const z = await unzip(await f.arrayBuffer(), (n) => (low.endsWith(".miz") ? n === "mission" : n.toLowerCase().endsWith(".kml")));
  if (low.endsWith(".miz")) { const m = z.get("mission"); return m ? fromMission(T, parseLua(m), f.name) : []; }
  return [...z.values()].flatMap((x) => fromKml(x, f.name));
}

// ---------- groups of a mission (Tommy 19/12/2026) ----------
// One marker per group, never every unit: ground groups at the median position of their units with the
// category of what they hold (SAM > AAA > radar > missiles > artillery > armour > infantry > logistics);
// ships one each, joined in a fleet by their group (they merge into one marker when close on screen);
// tankers, AWACS and drones on the first point of their orbit. Statics and the other aircraft stay out.
// Units of mods that are not in the DCS list are recognised by the type name (modGroundCat / modAirRole).

export type MizUnit = { type: string; name: string; at: LL; hdg?: number };
export type MizGroup = {
  key: string; name: string; own: Own; kind: "ground" | "ship" | "air"; cat?: UnitCat; role?: AirRole;
  at: LL; hdg?: number; units: { type: string; n: number }[]; ships?: (MizUnit & { cls: ShipCls })[];
  late: boolean; hidden: boolean; orbit?: { crs: number; leg: number };
};
const RANK: Record<UnitCat, number> = { sam: 0, aaa: 1, radar: 2, ssm: 3, mlrs: 4, spa: 4, art: 4, mortar: 4, armor: 5, mech: 5, recon: 5, inf: 6, tacp: 6, sof: 6, sf: 6, seal: 6, log: 7, farp: 8 };
/** The category shown for a group: the highest by priority, the most numerous among equals. */
/** Ground types of mods, not in the DCS list (Tommy 20/12: e.g. the Shahed): a guess from the type name. */
const MOD_GROUND: [RegExp, UnitCat][] = [
  [/shahed|geran|drone|uav|kamikaze|loitering|cruise|ballistic|scud|iskander|missile|ssm|srbm|tel\b/i, "ssm"],
  [/sam|sa-?\d|hq-?\d|s-?[1-5]00|patriot|nasams|iris|pantsir|tor\b|buk|kub|hawk|manpad|igla|stinger|bavar|khordad|raad|sayyad/i, "sam"],
  [/aaa|flak|zu-?23|zsu|gun|vulcan|phalanx|c-ram|oerlikon|skyguard|gepard/i, "aaa"],
  [/radar|ewr|\bsr\b|\bstr\b|dome/i, "radar"],
  [/mlrs|rocket|grad|smerch|uragan|himars|fajr|tos-?1/i, "mlrs"],
  [/howitzer|artillery|sph|\bspa\b|mortar|\bfh\b/i, "spa"],
  [/tank|mbt|t-\d\d|abrams|leopard|merkava|challenger|zulfiqar/i, "armor"],
  [/apc|ifv|bmp|btr|bradley|stryker|mrap|armou?red/i, "mech"],
  [/soldier|infantry|troop|rifle|marine/i, "inf"],
  [/technical|pickup|jeep|hmmwv|humvee|recon|scout/i, "recon"],
];
export const modGroundCat = (t: string): UnitCat => MOD_GROUND.find(([r]) => r.test(t))?.[1] ?? "log";
/** Aircraft of mods: drones (e.g. Shahed, MQ-9 mods), tankers and AWACS recognised by the type name. */
export const modAirRole = (t: string): AirRole | undefined =>
  /shahed|geran|drone|uav|ucav|mq-?\d|rq-?\d|reaper|predator|wing ?loong|bayraktar|tb-?2|akinci|hermes|heron|orion|mohajer|ababil|kamikaze|loitering/i.test(t) ? "UAV"
    : /tanker|kc-?\d|il-?78|a330 ?mrtt|voyager/i.test(t) ? "K"
    : /awacs|aew|e-?[237]\b|e-?3[a-z]?\b|a-?50|kj-?\d|wedgetail|erieye|hawkeye/i.test(t) ? "AEW" : undefined;

export function groupCat(types: string[]): UnitCat | null {
  const count = new Map<UnitCat, number>();
  for (const t of types) { const c = GROUND_CAT[t] ?? (t ? modGroundCat(t) : undefined); if (c) count.set(c, (count.get(c) ?? 0) + 1); }
  let best: UnitCat | null = null;
  for (const [c, n] of count) if (!best || RANK[c] < RANK[best] || (RANK[c] === RANK[best] && n > (count.get(best) ?? 0))) best = c;
  return best;
}
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const deg = (r: unknown) => (typeof r === "number" && Number.isFinite(r) ? Math.round(((r * 180) / Math.PI + 360) % 360) : undefined);
/** Course between two DCS points (x north, y east). */
const crsOf = (a: LuaT, b: LuaT) => Math.round((Math.atan2(Number(b.y) - Number(a.y), Number(b.x) - Number(a.x)) * 180 / Math.PI + 360) % 360);
const countTypes = (types: string[]) => [...types.reduce((m, t) => m.set(t, (m.get(t) ?? 0) + 1), new Map<string, number>())].map(([type, n]) => ({ type, n }));

export function groupsFromMission(T: Theatre, mission: LuaT): MizGroup[] {
  const out: MizGroup[] = [];
  const coals = (mission.coalition ?? {}) as LuaT;
  for (const [ck, own] of [["blue", "blue"], ["red", "red"], ["neutrals", "neutral"]] as const) {
    for (const country of arr((coals[ck] as LuaT | undefined)?.country as LuaV)) {
      for (const cat of ["vehicle", "ship", "plane", "helicopter"] as const) {
        for (const g of arr((country[cat] as LuaT | undefined)?.group as LuaV)) {
          const units = arr(g.units as LuaV).map((u) => ({ type: String(u.type ?? ""), name: String(u.name ?? ""), at: fromDcs(T, Number(u.x), Number(u.y)) as LL, hdg: deg(u.heading), x: Number(u.x), y: Number(u.y) }))
            .filter((u) => Number.isFinite(u.x) && Number.isFinite(u.y));
          if (!units.length) continue;
          const name = String(g.name ?? `Group ${g.groupId ?? out.length + 1}`).slice(0, 80);
          const base = { key: `${ck}:${cat}:${name}`, name, own: own as Own, late: g.lateActivation === true, hidden: g.hidden === true || g.hiddenOnMap === true, units: countTypes(units.map((u) => u.type)) };
          const pts = arr((g.route as LuaT | undefined)?.points as LuaV);
          if (cat === "vehicle") {
            const c = groupCat(units.map((u) => u.type)); if (!c) continue;
            out.push({ ...base, kind: "ground", cat: c, at: fromDcs(T, median(units.map((u) => u.x)), median(units.map((u) => u.y))) as LL });
          } else if (cat === "ship") {
            const ships = units.map((u) => ({ type: u.type, name: u.name, at: u.at, hdg: pts.length > 1 ? crsOf(pts[0], pts[1]) : u.hdg, cls: SHIP_CLASS[u.type] ?? "FF" }));
            out.push({ ...base, kind: "ship", at: ships[0].at, hdg: ships[0].hdg, ships });
          } else {
            const role = SUPPORT_AIR[units[0].type] ?? modAirRole(units[0].type); if (!role) continue;
            const oi = pts.findIndex((p) => JSON.stringify(p.task ?? {}).includes('"Orbit"'));
            const p0 = pts[oi >= 0 ? oi : 0], p1 = pts[(oi >= 0 ? oi : 0) + 1];
            const at = p0 ? (fromDcs(T, Number(p0.x), Number(p0.y)) as LL) : units[0].at;
            const orbit = p0 && p1 && oi >= 0 ? { crs: crsOf(p0, p1), leg: Math.max(2, Math.min(80, Math.round(Math.hypot(Number(p1.x) - Number(p0.x), Number(p1.y) - Number(p0.y)) / NMm))) } : undefined;
            out.push({ ...base, kind: "air", role, at, hdg: p0 && p1 ? crsOf(p0, p1) : units[0].hdg, orbit });
          }
        }
      }
    }
  }
  return out;
}
/** Ticked by default (Tommy 19/12): air defence, ships, tankers and AWACS, unless late activation or hidden on the map. */
export const tickedByDefault = (g: MizGroup) => !g.late && !g.hidden && (g.kind !== "ground" || g.cat === "sam" || g.cat === "aaa");

/** A group → the elements of the map: label = the DCS type, the group name kept but hidden; enemies can come
 *  in as "Non confermato" with the dashed (approximate) style. */
export function groupEls(g: MizGroup, o: { file: string; vis: MVis; viewer: Own; unconfirmed: boolean; cat?: UnitCat }): MEl[] {
  const unc = o.unconfirmed && g.own !== o.viewer;
  const base = { vis: o.vis, own: g.own, src: o.file, from: "miz" as const, miz: g.name, ...(unc ? { state: "unconfirmed" as const, approx: true } : {}) };
  if (g.kind === "ground") {
    const cat = o.cat ?? g.cat ?? "log", main = g.units.slice().sort((a, b) => b.n - a.n)[0]?.type ?? "";
    const sam = g.units.find((u) => GROUND_CAT[u.type] === "sam" || GROUND_CAT[u.type] === "aaa")?.type;
    return [{ ...base, id: nid(), t: "threat", at: g.at, unit: cat === "sam" || cat === "aaa" ? sam ?? main : main, cat, units: g.units, state: unc ? "unconfirmed" : "active" } as ThreatEl];
  }
  if (g.kind === "ship") {
    const fleet = g.ships!.length > 1 ? "f" + Math.random().toString(36).slice(2, 8) : undefined;
    return g.ships!.map((s) => ({ ...base, id: nid(), t: "asset", kind: "ship", cls: s.cls, at: s.at, hdg: s.hdg, callsign: "", type: s.type, dcs: s.name, fleet } as Asset));
  }
  return [{ ...base, id: nid(), t: "asset", kind: "air", role: g.role, at: g.at, hdg: g.hdg, callsign: "", type: g.units[0]?.type, ...(g.orbit ? { orbit: { side: "R" as const, crs: g.orbit.crs, leg: g.orbit.leg } } : {}) } as Asset];
}
/** "Riallinea dal .miz": the positions of what was already imported, matched by group name (ships also by unit name). */
export function realign(els: MEl[], groups: MizGroup[]): { els: MEl[]; n: number } {
  let n = 0;
  const out = els.map((e) => {
    if (e.from !== "miz" || !e.miz) return e;
    const g = groups.find((x) => x.name === e.miz); if (!g) return e;
    if (e.t === "threat" && g.kind === "ground") { n++; return { ...e, at: g.at, units: g.units }; }
    if (e.t === "asset" && g.kind === "ship") { const s = g.ships!.find((x) => x.name === e.dcs) ?? (g.ships!.length === 1 ? g.ships![0] : null); if (s) { n++; return { ...e, at: s.at, hdg: s.hdg }; } }
    if (e.t === "asset" && g.kind === "air") { n++; return { ...e, at: g.at, ...(g.orbit && e.orbit ? { orbit: { ...e.orbit, crs: g.orbit.crs, leg: g.orbit.leg } } : {}) }; }
    return e;
  });
  return { els: out, n };
}
/** A .miz → its drawings and its groups. */
export async function readMiz(T: Theatre, f: File): Promise<{ drawings: MEl[]; groups: MizGroup[] }> {
  const z = await unzip(await f.arrayBuffer(), (n) => n === "mission");
  const m = z.get("mission"); if (!m) return { drawings: [], groups: [] };
  const mission = parseLua(m);
  return { drawings: fromMission(T, mission, f.name), groups: groupsFromMission(T, mission) };
}
