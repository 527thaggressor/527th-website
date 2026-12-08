// Radio navaids of a DCS theatre from the game's beacons.lua (Mods/terrains/<map>/beacons.lua,
// sent by Tommy 8/12/2026) -> public/maps/<id>/navaids.json for the Intel map.
// Usage: node scripts/maps/navaids.mjs <beacons.lua> <out.json>
// Each entry: [type, callsign, name, freq (Hz, 0 = none), TACAN channel (0 = none), lat, lon, course (deg, ILS)].
import fs from "node:fs";
const [src, out] = process.argv.slice(2);
const t = fs.readFileSync(src, "utf8"), list = [];
for (const b of t.split(/\n\t\{/).slice(1)) {
  const g = (k) => { const m = b.match(new RegExp("\\b" + k + "\\s*=\\s*([^;]+);")); return m ? m[1].trim() : ""; };
  const geo = b.match(/latitude = ([\d.-]+), longitude = ([\d.-]+)/); if (!geo) continue;
  const type = g("type").replace("BEACON_TYPE_", "");
  if (/GLIDESLOPE|PRMG_GLIDESLOPE|NEAR_HOMER|FAR_HOMER/.test(type)) continue;   // the localizer carries the ILS
  list.push([type, g("callsign").replace(/'/g, ""), g("display_name").replace(/^_\('|'\)$/g, ""), Math.round(+g("frequency") || 0), +g("channel") || 0, +(+geo[1]).toFixed(5), +(+geo[2]).toFixed(5), Math.round(+g("direction") || 0)]);
}
fs.writeFileSync(out, JSON.stringify(list));
console.log(list.length, "navaids ->", out);
