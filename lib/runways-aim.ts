// Aiming points measured in DCS (statics in Tommy's .miz), by runwayKey "map|airbase|runway".
// Written by scripts/miz-aim.ts: aim = metres from the threshold to the start of the aiming point;
// thr/hdg only where the statics showed that DCS's runway isn't where the real one is.
import type { Runway } from "./runways.ts";

export const RUNWAY_AIM: Record<string, Partial<Pick<Runway, "aim" | "tdz" | "thr" | "hdg" | "len" | "wid">>> = {
  "Syria|Akrotiri|10": {"thr":{"x":-35283,"z":-270192},"hdg":111.07,"len":2752,"wid":45,"aim":331},
  "Syria|Akrotiri|28": {"thr":{"x":-36273,"z":-267623},"hdg":291.07,"len":2752,"wid":45,"aim":327},
  "Syria|Hatay|22": {"thr":{"x":148768,"z":40473},"hdg":224.31,"len":3008,"wid":46,"aim":331},
  "Syria|Hatay|4": {"thr":{"x":146615,"z":38372},"hdg":44.31,"len":3008,"wid":46,"aim":314},
  "Syria|Incirlik|23": {"thr":{"x":222084,"z":-33989},"hdg":234.99,"len":3049,"wid":48,"aim":394},
  "Syria|Incirlik|5": {"thr":{"x":220335,"z":-36486},"hdg":54.99,"len":3049,"wid":48,"aim":404},
};

// Runways the table hasn't (DCS has them, the real airfield doesn't any more, or not with that name): from the named statics
// of the .miz on the axis of the Runway Export (Tommy 19/12).
export const RUNWAY_NEW: Runway[] = [
  {"map":"Syria","ab":"Bassel Al-Assad","name":"35L","thr":{"x":40537,"z":5690},"hdg":358.54,"len":2796,"wid":45,"aim":435},
  {"map":"Syria","ab":"Bassel Al-Assad","name":"17R","thr":{"x":43332,"z":5619},"hdg":178.54,"len":2796,"wid":45,"aim":412},
  {"map":"Syria","ab":"Bassel Al-Assad","name":"17L","thr":{"x":43337,"z":5809},"hdg":178.57,"len":2495,"wid":44,"aim":412},
  {"map":"Syria","ab":"Bassel Al-Assad","name":"35R","thr":{"x":40842,"z":5871},"hdg":358.57,"len":2495,"wid":44,"aim":382},
];
