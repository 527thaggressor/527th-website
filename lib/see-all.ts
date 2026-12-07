// Server side of "Vede tutto" (Tommy 7/12/2026): who of the people signed in sees both
// coalitions of a PvP event, and what the wizard may show and change for the others.
import type { OpData, EvFile } from "./ops.ts";
import { seesAll, allFiles, isSideFile } from "./ops.ts";

type Who = { id: string; level: string };

/** Discord roles of a member, only when the event names roles (the member list is cached an hour). */
async function rolesOf(id: string): Promise<string[]> {
  try { return (await (await import("./discord.ts")).guildMembers()).members.find((m) => m.user.id === id)?.roles ?? []; } catch { return []; }
}
export async function viewer(op: OpData, s: Who) {
  const roles = op.seeAll?.roles?.length ? await rolesOf(s.id) : [];
  const who = { id: s.id, level: s.level, roles };
  return { editor: !!op.editor && op.editor === s.id, all: seesAll(op, who), files: (coal: "blue" | "red" | null) => allFiles(op, who, coal) };
}

/** The wizard for an officer or warrant who doesn't see all in a PvP event: without the other sides' files and the list. */
export function forWizard<T extends { draft: Record<string, unknown>; event: { op?: OpData } }>(e: T, full: boolean): T & { restricted?: boolean } {
  const op = e.event.op;
  if (full || !op || op.coals.length < 2) return e;
  const strip = (files: unknown) => (Array.isArray(files) ? (files as EvFile[]).filter((f) => !isSideFile(f)) : files);
  const { seeAll: _s, ...draft } = e.draft as Record<string, unknown> & { seeAll?: unknown };
  const { seeAll: _o, ...rest } = op;
  return { ...e, draft: { ...draft, files: strip(draft.files) }, event: { ...e.event, op: { ...rest, files: strip(op.files) as EvFile[] } }, restricted: true };
}

/** Saving from a restricted wizard: the coalition files and the "Vede tutto" list stay as they were. */
export function keepHidden(op: OpData, draft: Record<string, unknown>, before: { op?: OpData; draft: Record<string, unknown> }) {
  const old = before.op;
  if (!old) return;
  const side = old.files.filter(isSideFile);
  op.files = [...op.files.filter((f) => !isSideFile(f)), ...side];
  op.seeAll = old.seeAll;
  const dfiles = Array.isArray(draft.files) ? (draft.files as EvFile[]) : [];
  const oldDraft = Array.isArray(before.draft.files) ? (before.draft.files as EvFile[]).filter(isSideFile) : side;
  draft.files = [...dfiles.filter((f) => !isSideFile(f)), ...oldDraft];
  draft.seeAll = before.draft.seeAll ?? old.seeAll;
}
