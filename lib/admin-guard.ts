// The session of who may use a section of the Pannello admin (lib/admin-rights.ts).
import type { NextRequest } from "next/server";
import { readSession } from "./revoke.ts";
import { canSection, type Section } from "./admin-rights.ts";

export async function panelSession(req: NextRequest, section: Section) {
  const s = await readSession(req);
  return s && canSection(s.level, section) ? s : null;
}
