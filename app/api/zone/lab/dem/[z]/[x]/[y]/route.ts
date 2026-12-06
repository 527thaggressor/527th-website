import { NextResponse } from "next/server";

// Quote per il rilievo dal vivo del Laboratorio mappa: tasselli Terrarium (AWS Terrain Tiles, dati pubblici)
// passati dal sito perché l'S3 di AWS non dà i permessi CORS per leggerne i pixel. Solo il teatro Golfo Persico
// (con margine) e zoom 5-13; restano in cache sulla CDN di Vercel.
const LON = [44, 68], LAT = [18, 36];
const tileLon = (x: number, z: number) => (x / 2 ** z) * 360 - 180;
const tileLat = (y: number, z: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * 180) / Math.PI;

export async function GET(_req: Request, { params }: { params: Promise<{ z: string; x: string; y: string }> }) {
  const p = await params;
  const [z, x, y] = [p.z, p.x, p.y].map((v) => (/^\d+$/.test(v) ? Number(v) : NaN));
  if (![z, x, y].every(Number.isInteger) || z < 5 || z > 13) return new NextResponse("Not found", { status: 404 });
  if (tileLon(x + 1, z) < LON[0] || tileLon(x, z) > LON[1] || tileLat(y, z) < LAT[0] || tileLat(y + 1, z) > LAT[1]) return new NextResponse("Not found", { status: 404 });
  const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`, { cache: "force-cache" });
  if (!r.ok) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(await r.arrayBuffer(), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=2592000, s-maxage=31536000, immutable" } });
}
