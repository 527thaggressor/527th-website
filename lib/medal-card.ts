// The "cartolina" of a new medal for the Discord announcement (Tommy 8/12/2026,
// style S1 "Vetrina" for one medal, M2 for more medals of the same pilot):
// the navy fabric of the profile shadow box, the full medal on the left, the
// ribbon(s), the modex in red and the name in the group's font. 800×400 PNG.
// Drawn with next/og (satori): it reads only PNG/JPEG and TTF, so the medals
// (webp) go through sharp and the fonts are kept as TTF in assets/fonts.
import { createElement as h, type ReactNode } from "react";
import { readFile } from "node:fs/promises";
import path from "node:path";

export type CardMedal = { id: string; name: string; medal?: string; ribbon: string };
export type Card = { modex: string; name: string; medals: CardMedal[]; line: string };

const W = 800, H = 400;
const RED = "#ec1b30", GREY = "#cacaca", SOFT = "#9aa3b2";
const SITE = () => process.env.SITE_URL ?? "https://527th.it";

/** A file of public/ as bytes: from the disk when there (dev, build), else from the site (Vercel functions). */
async function asset(rel: string): Promise<Buffer | null> {
  try { return await readFile(path.join(process.cwd(), "public", rel)); } catch { /* not in the function bundle */ }
  try {
    const r = await fetch(`${SITE()}${rel}`, { signal: AbortSignal.timeout(8_000) });
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  } catch { return null; }
}

/** A public image as a PNG data URL, resized to the height it's drawn at (×2 for sharpness). */
async function png(rel: string, height: number): Promise<{ src: string; w: number; h: number } | null> {
  const buf = await asset(rel);
  if (!buf) return null;
  const sharp = (await import("sharp")).default;
  const out = await sharp(buf).resize({ height: height * 2 }).png().toBuffer({ resolveWithObject: true });
  return { src: `data:image/png;base64,${out.data.toString("base64")}`, w: out.info.width / 2, h: out.info.height / 2 };
}

let fonts: { name: string; data: Buffer; weight: 600 | 700 }[] | null = null;
async function loadFonts() {
  if (fonts) return fonts;
  const f = (n: string) => readFile(path.join(process.cwd(), "assets", "fonts", n));
  fonts = [
    { name: "Chakra", data: await f("ChakraPetch-600.ttf"), weight: 600 },
    { name: "Chakra", data: await f("ChakraPetch-700.ttf"), weight: 700 },
    { name: "SU30SM", data: await f("su30sm.ttf"), weight: 600 },
  ];
  return fonts;
}

/** Font size that keeps a title on two lines at most. */
export const titleSize = (s: string) => (s.length <= 26 ? 34 : s.length <= 40 ? 28 : s.length <= 60 ? 22 : 17);

const div = (style: Record<string, unknown>, ...children: ReactNode[]) => h("div", { style: { display: "flex", ...style } }, ...children);
const img = (i: { src: string; w: number; h: number }, style: Record<string, unknown> = {}) => h("img", { src: i.src, width: i.w, height: i.h, style });

/** Modex in red + name, both in the group's font, lowercase (as on the site). */
const who = (c: Card, size: number) => div({ fontFamily: "SU30SM", fontSize: size, color: GREY, gap: 14, alignItems: "baseline" },
  c.modex ? h("span", { style: { color: RED } }, c.modex.toLowerCase()) : null, h("span", {}, c.name.toLowerCase()));

export async function cardElement(c: Card) {
  const many = c.medals.length > 1;
  const first = c.medals.find((m) => m.medal) ?? c.medals[0];
  const [fabric, logo, big] = await Promise.all([
    png("/img/fabric.webp", 160), png("/img/embed-527th.png", 62),
    first.medal ? png(first.medal, 340) : png(first.ribbon, 90),
  ]);
  const ribbons = await Promise.all(c.medals.map((m) => png(m.ribbon, many ? 30 : 42)));
  const kicker = many ? `${c.medals.length} NUOVE MEDAGLIE` : "NUOVA MEDAGLIA";

  const right = many
    ? div({ flexDirection: "column", flex: 1, padding: "40px 40px 0 8px" },
      div({ color: RED, fontSize: 15, letterSpacing: 3, fontWeight: 700 }, kicker),
      div({ marginTop: 8 }, who(c, 40)),
      div({ color: SOFT, fontSize: 16, marginTop: 2 }, c.line),
      div({ flexDirection: "column", gap: c.medals.length > 4 ? 6 : 10, marginTop: 14 },
        ...c.medals.slice(0, 6).map((m, i) => div({ alignItems: "center", gap: 14 },
          ribbons[i] ? img(ribbons[i]!, { boxShadow: "0 2px 5px rgba(0,0,0,.6)" }) : null,
          div({ color: "#fff", fontSize: 18, fontWeight: 700, maxWidth: 360 }, m.name))),
        c.medals.length > 6 ? div({ color: SOFT, fontSize: 15 }, `+ altre ${c.medals.length - 6}`) : null))
    : div({ flexDirection: "column", flex: 1, padding: "58px 40px 0 12px" },
      div({ color: RED, fontSize: 15, letterSpacing: 3, fontWeight: 700 }, kicker),
      div({ color: "#fff", fontSize: titleSize(first.name), fontWeight: 700, lineHeight: 1.15, margin: "8px 0 18px" }, first.name),
      ribbons[0] && first.medal ? img(ribbons[0], { boxShadow: "0 3px 6px rgba(0,0,0,.6)" }) : null,
      div({ marginTop: 28 }, who(c, 40)),
      div({ color: SOFT, fontSize: 16, marginTop: 4 }, c.line));

  return div({ width: W, height: H, position: "relative", backgroundColor: "#141a26", fontFamily: "Chakra", fontWeight: 600,
    ...(fabric ? { backgroundImage: `url(${fabric.src})`, backgroundSize: "160px 160px", backgroundRepeat: "repeat" } : {}) },
    div({ position: "absolute", left: 0, top: 0, width: W, height: H, backgroundImage: "linear-gradient(90deg, rgba(0,0,0,0.05), rgba(0,0,0,0.5))" }),
    div({ position: "absolute", left: 10, top: 10, width: W - 20, height: H - 20, border: "1px solid rgba(202,202,202,0.18)" }),
    div({ width: 250, alignItems: "center", justifyContent: "center" },
      big ? img(big, { filter: "drop-shadow(8px 12px 10px rgba(0,0,0,0.7))" }) : null),
    right,
    logo ? img(logo, { position: "absolute", right: 24, bottom: 22 }) : null,
    div({ position: "absolute", left: 0, bottom: 0, width: W, height: 5, backgroundColor: RED }));
}

/** The PNG of the card. */
export async function renderCard(c: Card): Promise<Buffer> {
  const { ImageResponse } = await import("next/og.js");
  const r = new ImageResponse(await cardElement(c), { width: W, height: H, fonts: await loadFonts() });
  return Buffer.from(await r.arrayBuffer());
}
