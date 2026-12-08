"use client";
// What the event Intel map draws over the base map, shared by the event tab and by the step
// "Intel" of Crea evento: airfields style D (departure / alternate in green, ICAO or DCS names),
// the game's navaids, the editor's elements and the Intel of the campaign's earlier days.
import { useEffect, useState } from "react";
import { fromDcs, type Theatre } from "@/lib/dcs-maps";
import { airfield, drawEls, navaids, anchorOf, type AirfieldData, type Navaid } from "@/lib/map-draw";
import type { LL, MEl, MapView, OpMap } from "@/lib/intel-map";
import type { Coal } from "@/lib/ops";
import type { Overlay } from "./IntelMap";

export type Layers = { ap: [string, number, number][]; af: AirfieldData; nav: Navaid[] };
const cache = new Map<string, Promise<Layers>>();
/** Airfields (positions from the game files, runways), navaids of a theatre: loaded once. */
export function useLayers(T: Theatre | null): Layers | null {
  const [l, setL] = useState<Layers | null>(null);
  useEffect(() => {
    if (!T) return;
    let p = cache.get(T.id);
    if (!p) {
      const j = (u: string) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      p = Promise.all([j(`/maps/${T.id}/geo.json`), j(`/maps/${T.id}/airfields.json`), j(`/maps/${T.id}/navaids.json`)]).then(([g, af, nav]) => ({ ap: g?.ap ?? [], af: af ?? {}, nav: nav ?? [] }));
      cache.set(T.id, p);
    }
    let live = true; p.then((x) => live && setL(x)); return () => { live = false; };
  }, [T]);
  return l;
}
/** Airfield position in lat/lon (game files). */
export const apAt = (T: Theatre, l: Layers, name: string): LL | null => { const a = l.ap.find((x) => x[0] === name); return a ? fromDcs(T, a[1], a[2]) : null; };

export const COAL_EL: Record<Coal | "all", string> = { blue: "#4d8dff", red: "#ff2a3d", all: "#eceef1" };
/** Default colour of an element: targets red, the rest by coalition (both = light grey). */
export const elColor = (e: MEl) => (e.t === "target" || e.t === "threat" ? "#ff2a3d" : COAL_EL[e.vis]);

export type Show = { ap: boolean; nav: boolean; types: Partial<Record<MEl["t"], boolean>> };
export function overlayFor(T: Theatre, l: Layers | null, map: OpMap, view: MapView, show: Show, els: MEl[], sel: string | null, edit: boolean): Overlay {
  return (px, s, vbw) => {
    if (!l) return "";
    const c = { px, s, view, sel, edit, coalColor: elColor };
    let h = "";
    if (show.ap) for (const [n, x, y] of l.ap) {
      const role = n === map.home ? "home" : n === map.alt ? "alt" : "";
      if (!role && vbw > 9000) continue;
      const info = l.af[n], label = view.apNames === "none" ? "" : view.apNames === "dcs" ? n : info?.icao || n;
      h += airfield(c, n, fromDcs(T, x, y), info, role, vbw > 5000 && !role ? "" : label);
    }
    if (show.nav) h += navaids(c, l.nav, vbw);
    const shown = els.filter((e) => show.types[e.t] !== false);
    const byId = new Map(map.els.map((e) => [e.id, e]));
    h += drawEls(shown, c, vbw, (id) => {
      if (id.startsWith("ap:")) return apAt(T, l, id.slice(3));
      const e = byId.get(id); return e ? anchorOf(e) : null;
    });
    return h;
  };
}
