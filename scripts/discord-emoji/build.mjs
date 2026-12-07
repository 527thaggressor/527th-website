// Builds the icons of the Discord announcement (bot application emoji, 128 px PNG)
// into public/discord-emoji/, plus index.json with their names. The sync uploads
// them to the bot (lib/discord-emoji.ts). Run: node scripts/discord-emoji/build.mjs [--color=#ec1b30]
//
// Field icons: dark tile, border in the main colour, white glyph (Tommy 7/12/2026).
// Answers: solid green / yellow / red with a white glyph. Aircraft: dark tile, border
// in the main colour, white top-view silhouette from sagome/<key>.png.
// --color changes the main colour (another group, e.g. JATF): the names change too
// (they end with a hash of the image), so the sync swaps the old emoji for the new ones.
//
// Silhouettes: DCS Olympus (GPLv3, github.com/Pax1601/DCSOlympus); F/A-18C, F-14 (wings
// closed), Su-33, Fw 190, F4U, Spitfire and AH-6 rendered from the FlightGear FGMEMBERS
// 3D models (GPLv2) seen from above.
import { createRequire } from "node:module";
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Playwright: the one installed globally (not a dependency of the site).
const { chromium } = createRequire(import.meta.url)("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../public/discord-emoji");
const color = (process.argv.find((a) => a.startsWith("--color=")) ?? "--color=#ec1b30").slice(8);
const DK = "#25262a", GREEN = "#23a55a", YELLOW = "#f3b223", RED = "#ec1b30";
const st = (w) => `stroke="#fff" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;

const GLYPH = {
  when: `<rect x="26" y="32" width="76" height="66" rx="8" ${st(10)}/><path d="M26 52h76M46 24v16M82 24v16" ${st(10)}/><rect x="40" y="64" width="16" height="14" rx="2" fill="#fff"/>`,
  dur: `<circle cx="64" cy="70" r="34" ${st(10)}/><path d="M56 26h16M64 26v10M64 70V52M92 40l6-6" ${st(10)}/>`,
  mission: `<circle cx="64" cy="64" r="30" ${st(10)}/><path d="M64 20v22M64 86v22M20 64h22M86 64h22" ${st(10)}/><circle cx="64" cy="64" r="6" fill="#fff"/>`,
  flights: `<g fill="#fff"><path d="M64 22l4 17 19 13v6l-19-5-1 12 7 5v5l-10-2-10 2v-5l7-5-1-12-19 5v-6l19-13z"/><path d="M34 62l3 13 14 9v4l-14-3-1 9 5 4v4l-7-2-7 2v-4l5-4-1-9-14 3v-4l14-9z" transform="translate(0,4)"/><path d="M94 62l3 13 14 9v4l-14-3-1 9 5 4v4l-7-2-7 2v-4l5-4-1-9-14 3v-4l14-9z" transform="translate(0,4)"/></g>`,
  support: `<path d="M64 46L48 104M64 46l16 58M54 82h20" ${st(9)}/><circle cx="64" cy="40" r="7" fill="#fff"/><path d="M44 24a28 28 0 0 0 0 32M84 24a28 28 0 0 1 0 32" ${st(8)}/>`,
  mods: `<path d="M84 22a22 22 0 0 0-24 29L24 87l17 17 36-36a22 22 0 0 0 29-24L92 58l-15-5-5-15z" fill="#fff"/>`,
  yes: `<path d="M30 66l22 22 46-50" ${st(15)}/>`,
  maybe: `<path d="M46 46a18 18 0 1 1 26 16c-6 3-8 7-8 14v4" ${st(13)}/><circle cx="64" cy="98" r="8" fill="#fff"/>`,
  no: `<path d="M38 38l52 52M90 38l-52 52" ${st(15)}/>`,
};
const SOLID = { yes: GREEN, maybe: YELLOW, no: RED };
const tile = (inner, solid) => solid
  ? `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect x="4" y="4" width="120" height="120" rx="18" fill="${solid}"/><rect x="4" y="4" width="120" height="120" rx="18" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="4"/>${inner}</svg>`
  : `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect x="4" y="4" width="120" height="120" rx="18" fill="${DK}"/><rect x="7" y="7" width="114" height="114" rx="16" fill="none" stroke="${color}" stroke-width="8"/>${inner}</svg>`;

const items = [
  ...Object.entries(GLYPH).map(([k, g]) => ({ key: `f_${k}`, html: tile(g, SOLID[k]) })),
  ...readdirSync(join(here, "sagome")).filter((f) => f.endsWith(".png")).sort().map((f) => {
    const uri = `data:image/png;base64,${readFileSync(join(here, "sagome", f)).toString("base64")}`;
    const mask = `position:absolute;left:14px;top:14px;width:100px;height:100px;background:#fff;-webkit-mask:url(${uri}) center/contain no-repeat;mask:url(${uri}) center/contain no-repeat`;
    return { key: `ac_${f.slice(0, -4)}`, html: `<div style="position:relative;width:128px;height:128px">${tile("")}<i style="${mask}"></i></div>` };
  }),
];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 128, height: 128 }, deviceScaleFactor: 1 });
const index = {};
for (const it of items) {
  await page.setContent(`<html><body style="margin:0;background:transparent">${it.html}</body></html>`);
  const png = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: 128, height: 128 } });
  const name = `${it.key}_${createHash("sha1").update(png).digest("hex").slice(0, 4)}`;
  writeFileSync(join(out, `${name}.png`), png);
  index[it.key] = name;
}
await browser.close();
writeFileSync(join(out, "index.json"), JSON.stringify(index, null, 1) + "\n");
console.log(`${items.length} icone in public/discord-emoji (colore ${color})`);
