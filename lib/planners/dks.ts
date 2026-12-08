import { DKS_ORIGIN, dksSlug, fetchDks } from "../dks.ts";
import { dksBoard, dksOpsLive, dksOpsPast, dksPeople, dksTacview, dksBotChannels } from "../dks-ato.ts";
import { dksCookie } from "../dks-session.ts";
import type { Planner } from "./types.ts";

// DKS (Digital Kneeboard Simulator): public kneeboard import + the wing's ATO
// read with the squadron account's session (pasted in the admin panel, lib/dks-session.ts).
export const dks: Planner = {
  id: "dks", label: "DKS", origin: DKS_ORIGIN, env: [],
  linked: async () => !!(await dksCookie()),
  match: dksSlug,
  importDraft: async (slug, lang) => ({ ...(await fetchDks(slug, lang)), planner: "dks" }),
  upcoming: dksOpsLive,
  past: dksOpsPast,
  people: dksPeople,
  tacview: dksTacview,
  botChannels: dksBotChannels,
  board: () => dksBoard(),
};
