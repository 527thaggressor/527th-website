import Link from "next/link";
import { COUNTRIES, MAP_W, MAP_H, MAP_BOX } from "@/lib/geo-map";
import { locate } from "@/lib/cities";
import type { PilotView } from "@/lib/data";

// Members' map: a dark "plotting table" with a coordinate grid. Our countries
// are outlined, the rest barely shown; one red diamond per city with how many
// of us live there, and their faces and callsigns on hover or tap.
const { L0, L1, B0, B1, k, sx } = MAP_BOX;
const xy = (lon: number, lat: number) => [(lon - L0) * k * sx, (B1 - lat) * sx];
const LABELS: [string, string, number, number][] = [["Italia", "Italy", 12.4, 43.3], ["Romania", "Romania", 24.6, 46.1], ["Spagna", "Spain", -4.2, 39.6], ["Emirati Arabi", "UAE", 53.9, 23.1]];
// Until the sheet has its "Città" column: example spots, no names.
const SAMPLE: [string, number][] = [["Roma", 3], ["Milano", 2], ["Bucarest", 1], ["Madrid", 1], ["Dubai", 1]];

type Pin = { name: string; lon: number; lat: number; pilots: PilotView[]; count: number };
export function MembersMap({ pilots, lang, t }: { pilots: PilotView[]; lang: string; t: { title: string; lead: string; sample: string; pilots: string } }) {
  const byCity = new Map<string, Pin>();
  for (const p of pilots) {
    const c = locate(p.city); if (!c) continue;
    const pin = byCity.get(c.name) ?? { ...c, pilots: [], count: 0 };
    pin.pilots.push(p); pin.count++; byCity.set(c.name, pin);
  }
  const sample = byCity.size === 0;
  const pins: Pin[] = sample ? SAMPLE.flatMap(([n, count]) => { const c = locate(n); return c ? [{ ...c, pilots: [], count }] : []; }) : [...byCity.values()];
  const grid = { lon: [-10, 0, 10, 20, 30, 40, 50], lat: [25, 30, 35, 40, 45] };
  // Most of us are in Italy: the overview shows Italy as one pin, the detail panel shows its cities.
  const inItaly = (p: Pin) => p.lon > 6 && p.lon < 19 && p.lat > 36 && p.lat < 47.5;
  const ita = pins.filter(inItaly);
  const [ix, iy] = xy(12.4, 42.6);
  const overview: (Pin & { at?: [number, number] })[] = [...pins.filter((p) => !inItaly(p)),
    ...(ita.length ? [{ name: lang === "en" ? "Italy" : "Italia", lon: 12.4, lat: 42.6, pilots: ita.flatMap((p) => p.pilots), count: ita.reduce((n, p) => n + p.count, 0), at: [ix, iy] as [number, number] }] : [])];
  // Detail window: north-west Alps to Apulia, in the same projected coordinates.
  const [x0, y0] = xy(6.4, 47.3), [x1, y1] = xy(18.73, 36.48);
  const box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  const view = (b: { x: number; y: number; w: number; h: number }, list: Pin[], cls: string, labels: boolean) => (
    <div className={`mm ${cls}`} style={{ aspectRatio: `${b.w} / ${b.h}` }}>
      <svg viewBox={`${b.x} ${b.y} ${b.w} ${b.h}`} role="img" aria-label={t.title}>
        <g className="grid">
          {grid.lon.map((lon) => { const [x] = xy(lon, 0); return <g key={`o${lon}`}><line x1={x} x2={x} y1={0} y2={MAP_H} /><text x={x + 4} y={b.y + b.h - 6}>{Math.abs(lon)}°{lon < 0 ? "W" : "E"}</text></g>; })}
          {grid.lat.map((lat) => { const [, y] = xy(0, lat); return <g key={`a${lat}`}><line x1={0} x2={MAP_W} y1={y} y2={y} /><text x={b.x + 4} y={y - 4}>{lat}°N</text></g>; })}
        </g>
        {COUNTRIES.filter((c) => !c.ours).map((c) => <path key={c.id} className="ct" d={c.d} />)}
        {COUNTRIES.filter((c) => c.ours).map((c) => <path key={c.id} className="ct ours" d={c.d} />)}
        {labels && LABELS.map(([it, en, lon, lat]) => { const [x, y] = xy(lon, lat); return <text key={it} className="cl" x={x} y={y}>{lang === "en" ? en : it}</text>; })}
      </svg>
      {list.map((p) => {
        const [x, y] = xy(p.lon, p.lat);
        return (
          <button key={p.name} className="pin" style={{ left: `${((x - b.x) / b.w) * 100}%`, top: `${((y - b.y) / b.h) * 100}%` }} aria-label={`${p.name}: ${p.count} ${t.pilots}`}>
            <i aria-hidden /><b>{p.count}</b>
            <span className="tip">
              <strong>{p.name}</strong>
              {p.pilots.map((v) => (
                <Link prefetch={false} key={v.slug} href={`/${lang}/roster/${v.slug}`} className="who">
                  {v.avatar ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={v.avatar} alt="" width={22} height={22} /> : <em>{v.callsign[0]}</em>}{v.callsign}
                </Link>
              ))}
              {!p.pilots.length && <small>{p.count} {t.pilots}</small>}
            </span>
          </button>
        );
      })}
    </div>
  );
  return (
    <div className="mmap">
      <h2 className="disp">{t.title}</h2>
      <p className="lead">{t.lead}</p>
      <div className="mmgrid">
        {view({ x: 0, y: 0, w: MAP_W, h: MAP_H }, overview, "all", true)}
        {ita.length > 0 && view(box, ita, "ita", false)}
      </div>
      {sample && <p className="meta">{t.sample}</p>}
    </div>
  );
}
