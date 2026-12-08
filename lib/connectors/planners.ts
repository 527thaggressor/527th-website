import { PLANNERS } from "../planners/index.ts";
import type { Planner } from "../planners/types.ts";
import { missingEnv, now, probe, type Connector } from "./types.ts";
import type { PlannerOp } from "../planners/types.ts";

// Every planner is also a connector: the admin panel shows whether its site
// answers and whether the logged-in part (ATO) is set up.
const asConnector = (p: Planner): Connector<PlannerOp> => ({
  id: `planner-${p.id}`, label: `${p.label} (planner)`, kind: "planner", env: [], optional: p.env,
  fallback: "Import dal link pubblico e ATO non disponibili: gli eventi restano quelli del sito",
  en: { label: `${p.label} (planner)`, fallback: "Import from the public link and ATO unavailable: the site's own events stay" }, table: `snapshots (planner-${p.id})`,
  pull: p.upcoming && (async () => {
    if ((p.env && missingEnv({ env: p.env }).length) || (p.linked && !(await p.linked()))) return { records: [], live: false, idle: true, at: now(), error: "ATO non collegato" };
    return { records: await p.upcoming!(), live: true, at: now() };
  }),
  check: () => probe(async () => {
    const r = await fetch(p.origin, { method: "HEAD", cache: "no-store" });
    if (r.status >= 500) throw new Error(`HTTP ${r.status}`);
    const ato = (!p.env || !missingEnv({ env: p.env }).length) && (!p.linked || (await p.linked()));
    return ato ? "sito raggiungibile, ATO collegato" : "sito raggiungibile, ATO non collegato";
  }),
});

export const plannerConnectors = PLANNERS.map(asConnector);
