// Import of drawings into the event Intel map (Tommy 8/12/2026): from the mission editor of DCS
// (.miz: the "drawings" of the mission, layers Blue / Red / Neutral / Common / Author) and from
// Google Earth (.kmz / .kml). Everything imported stays editable and remembers its file.
import { fromDcs, type Theatre } from "./dcs-maps.ts";
import type { LL, MEl, MVis } from "./intel-map.ts";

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
      const base = { id: nid(), vis, name: typeof o.name === "string" ? o.name.slice(0, 80) : undefined, color: col?.c, w: Math.min(4, Math.max(0.5, Number(o.thickness) / 8 || 1)), src: file };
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
    const base = { id: nid(), vis: "all" as MVis, name, color, src: file };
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
