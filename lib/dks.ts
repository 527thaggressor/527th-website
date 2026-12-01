// Import from DKS (Digital Kneeboard Simulator). DKS has no public API, but a
// published kneeboard (www.digitalkneeboardsimulator.com/view/<slug>) is open
// to anyone and its page reads two public JSON endpoints:
//   /api/public/design/<slug>   name, theater and the form (weather, support…)
//   /api/public/package/<slug>  flights: callsign, aircraft, members and crew
// We read the same two and turn them into a draft for the event wizard. The
// date, server and sign-ups live on the DKS ATO, which needs a login.

import type { Controller } from "./dcs.ts";

export const DKS_ORIGIN = "https://www.digitalkneeboardsimulator.com";

/** Slug of a published DKS kneeboard, from its link (or the bare id). */
export function dksSlug(link: string): string | null {
  const m = link.trim().match(/(?:^|\/view\/)([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:[/?#]|$)/i);
  if (!m) return null;
  if (/^https?:/i.test(link.trim()) && !/^https?:\/\/(www\.)?digitalkneeboardsimulator\.com\//i.test(link.trim())) return null;
  return m[1].toLowerCase();
}

// DKS names → names used on the site (lib/dcs.ts).
const THEATERS: Record<string, string> = {
  Caucasus: "Caucaso", "Persian Gulf": "Golfo Persico", PersianGulf: "Golfo Persico", Syria: "Siria", Marianas: "Marianne",
  "Marianas WWII": "Marianne", Nevada: "Nevada", Sinai: "Sinai", Kola: "Kola", Afghanistan: "Afghanistan", Iraq: "Iraq",
  "CW Germany": "Germania (Guerra fredda)", GermanyCW: "Germania (Guerra fredda)", Normandy: "Normandia",
  "The Channel": "Canale della Manica", TheChannel: "Canale della Manica", "South Atlantic": "South Atlantic", Falklands: "South Atlantic",
};
const AIRCRAFT: Record<string, string> = {
  FA18C: "F/A-18C", F16C: "F-16C", F15E: "F-15E", F15C: "F-15C", F14A: "F-14A", F14B: "F-14B", F4E: "F-4E", AV8B: "AV-8B",
  A10A: "A-10A", A10C: "A-10C", A10C2: "A-10C II", A10CII: "A-10C II", M2000C: "M-2000C", F1EE: "Mirage F1", JF17: "JF-17",
  J11A: "J-11A", SU27: "Su-27", SU33: "Su-33", SU25: "Su-25", SU25T: "Su-25T", MIG29A: "MiG-29A", MIG29S: "MiG-29S",
  MIG29G: "MiG-29G", C130J: "C-130J", AJS37: "AJS-37 Viggen", F5E: "F-5E", F86F: "F-86F", MIG15: "MiG-15bis", MIG19P: "MiG-19P",
  MIG21: "MiG-21bis", MIG21BIS: "MiG-21bis", L39: "L-39 Albatros", MB339: "MB-339", TF51D: "TF-51D", AH64D: "AH-64D",
  UH1H: "UH-1H", KA50: "Ka-50", MI24P: "Mi-24P", MI8: "Mi-8MTV2", SA342: "SA342 Gazelle", OH58D: "OH-58D", CH47F: "CH-47F",
  BF109K4: "Bf 109 K-4", FW190A8: "Fw 190 A-8", FW190D9: "Fw 190 D-9", I16: "I-16", MOSQUITO: "Mosquito FB VI", P47D: "P-47D",
  P51D: "P-51D", F4U1D: "F4U-1D Corsair", SPITFIRE: "Spitfire LF Mk. IX", A4EC: "A-4E-C (mod)", UH60L: "UH-60L (mod)",
};
const TASKS: [RegExp, string][] = [
  [/^(CAP|BARCAP|TARCAP|DCA)$/, "CAP"], [/^SWEEP|OCA$/, "Sweep"], [/^ESC(ORT)?$/, "Escort"], [/^SEAD$/, "SEAD"], [/^DEAD$/, "DEAD"],
  [/^(STRIKE|INT|AI|BAI)$/, "Strike"], [/^CAS$/, "CAS"], [/^(ASH|ASUW|ANTISHIP|SHIP)$/, "Anti-ship"], [/^(RECCE|RECON|TARPS)$/, "Recce"],
  [/^(CSAR|SAR)$/, "CSAR"], [/^(TANKER|AAR)$/, "Tanker"], [/^(AWACS|AEW)$/, "AWACS"], [/^(TRAINING|TRN|BFM|ACM)$/, "Training"],
];

export const dksAircraft = (key: string | null | undefined) => {
  const k = (key ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return AIRCRAFT[k] ?? (key || "F/A-18C");
};
export const dksTheater = (t: string | null | undefined) => (t && THEATERS[t]) || THEATERS[(t ?? "").replace(/\s+/g, "")] || "Caucaso";
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

type Member = { callsign: string | null; crew: string | null; modex?: string | null };
type PkgFlight = { callsign: string; aircraft: string | null; missionType: string | null; members: Member[] };
export type DksPackage = { flights: PkgFlight[] };
export type DksDesign = { name: string; theater: string | null; plane?: string | null; flightCallsign?: string | null; formData?: Record<string, unknown> };
export type DksFlight = { name: string; number: number; aircraft: string; task: string; size: number; pilots: string[] };
export type DksDraft = { title: string; theatre: string; flights: DksFlight[]; weather: string; tod: string; srs: string; controllers: Controller[] };

/** One DKS flight ("STRIKE_STING_F18", members "STING_1-1"…) as a site flight: Sting 1, Strike, F/A-18C, 4 seats. */
export function dksFlight(f: PkgFlight): DksFlight {
  const seats = f.members.filter((m) => m.callsign);
  const first = seats[0]?.callsign ?? f.callsign;
  // "STING_1-2", "PEDRO_1_1", "Sting 1-1", "Uzi11"
  const m = first.match(/^([A-Za-z]+)[\s_-]*(\d)/);
  const words = f.callsign.toUpperCase().split(/[\s_-]+/).filter(Boolean);
  const name = m ? cap(m[1]) : cap(words.find((w) => /^[A-Z]{3,}$/.test(w) && !TASKS.some(([r]) => r.test(w))) ?? words[0] ?? "Flight");
  const tag = (f.missionType || words[0] || "").toUpperCase().replace(/[^A-Z]/g, "");
  const task = TASKS.find(([r]) => r.test(tag))?.[1] ?? "CAP";
  return {
    name, number: m ? +m[2] : 1, aircraft: dksAircraft(f.aircraft), task,
    size: Math.min(8, Math.max(1, seats.length || 4)),
    pilots: seats.map((s) => (s.crew ?? "").trim()),
  };
}

const kt = (ms: number) => Math.round(ms * 1.944);
/** DKS weather object as one short line: "27.6 °C · nubi a 16400 ft · vento 158°/14 kt · QNH 30.10". */
export function dksWeather(w: unknown, lang: "it" | "en" = "it"): string {
  if (!w || typeof w !== "object") return "";
  const x = w as { temperature?: number; qnh?: number; visibility?: number; clouds?: { base?: number; preset?: string; density?: number }; wind?: { atGround?: { dir?: number; speed?: number } }; fog?: { enabled?: boolean } };
  const out: string[] = [];
  if (typeof x.temperature === "number") out.push(`${Math.round(x.temperature)} °C`);
  if (x.clouds && (x.clouds.preset || x.clouds.density) && x.clouds.base) out.push(`${lang === "en" ? "clouds at" : "nubi a"} ${Math.round(x.clouds.base / 100) * 100} ft`);
  else out.push(lang === "en" ? "clear" : "sereno");
  const g = x.wind?.atGround;
  if (g && typeof g.speed === "number") out.push(`${lang === "en" ? "wind" : "vento"} ${String(g.dir ?? 0).padStart(3, "0")}°/${kt(g.speed)} kt`);
  if (x.fog?.enabled) out.push(lang === "en" ? "fog" : "nebbia");
  if (typeof x.qnh === "number") out.push(`QNH ${x.qnh.toFixed(2)}`);
  return out.join(" · ");
}

/** Time of day in the mission from the kneeboard's local time ("13:23:03"). */
export function dksTod(time: unknown): string {
  const h = typeof time === "string" ? +time.split(":")[0] : NaN;
  if (Number.isNaN(h)) return "day";
  return h >= 5 && h < 8 ? "dawn" : h >= 8 && h < 18 ? "day" : h >= 18 && h < 21 ? "dusk" : "night";
}

/** The whole kneeboard as a wizard draft. */
export function dksDraft(design: DksDesign, pkg: DksPackage | null, lang: "it" | "en" = "it"): DksDraft {
  const fd = (design.formData ?? {}) as Record<string, unknown>;
  const flights = pkg?.flights?.length ? pkg.flights.map(dksFlight)
    : design.flightCallsign ? [dksFlight({ callsign: design.flightCallsign, aircraft: design.plane ?? null, missionType: null, members: [] })] : [];
  const assets = Array.isArray(fd.supportAssets) ? (fd.supportAssets as { type?: string; callsign?: string; frequency?: string; tacan?: string }[]) : [];
  const srs = assets.filter((a) => a.callsign && a.frequency).map((a) => `${a.frequency} ${a.callsign}${a.tacan ? ` (TCN ${a.tacan})` : ""}`).join(", ");
  const controllers: Controller[] = assets.filter((a) => a.type === "awacs" && a.callsign).map((a) => ({ role: "AWACS", callsign: a.callsign!, base: "", position: "Picture" }));
  return { title: design.name?.replace(/_/g, " ").trim() ?? "", theatre: dksTheater(design.theater), flights, weather: dksWeather(fd.weather, lang), tod: dksTod(fd["dt-time"]), srs, controllers };
}

/** Reads a published kneeboard from DKS (server side). */
export async function fetchDks(slug: string, lang: "it" | "en" = "it"): Promise<DksDraft & { link: string }> {
  const get = async (kind: string) => {
    const r = await fetch(`${DKS_ORIGIN}/api/public/${kind}/${slug}`, { headers: { accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    return r.ok ? r.json() : null;
  };
  const [design, pkg] = await Promise.all([get("design"), get("package").catch(() => null)]);
  if (!design) throw new Error("not-found");
  return { ...dksDraft(design, pkg, lang), link: `${DKS_ORIGIN}/view/${slug}` };
}
