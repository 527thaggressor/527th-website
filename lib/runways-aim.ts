// Aiming points measured in DCS (statics in Tommy's .miz), by runwayKey "map|airbase|runway".
// Written by scripts/miz-aim.ts: aim = metres from the threshold to the start of the aiming point;
// thr/hdg only where the statics showed that DCS's runway isn't where the real one is.
import type { Runway } from "./runways.ts";

export const RUNWAY_AIM: Record<string, Partial<Pick<Runway, "aim" | "tdz" | "thr" | "hdg" | "len" | "wid">>> = {};
