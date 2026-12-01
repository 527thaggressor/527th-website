import { DKS_ORIGIN, dksSlug, fetchDks } from "../dks.ts";
import { dksBoard, dksOps } from "../dks-ato.ts";
import type { Planner } from "./types.ts";

// DKS (Digital Kneeboard Simulator): public kneeboard import + the wing's ATO
// read with the squadron account's session cookie (DKS_COOKIE).
export const dks: Planner = {
  id: "dks", label: "DKS", origin: DKS_ORIGIN, env: ["DKS_COOKIE"],
  match: dksSlug,
  importDraft: async (slug, lang) => ({ ...(await fetchDks(slug, lang)), planner: "dks" }),
  upcoming: dksOps,
  board: () => dksBoard(),
};
