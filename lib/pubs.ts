// Pubblicazioni (Tommy 8/12/2026): who reads, who publishes.
// - Officers, warrants and aggressors read everything; cadets only what is switched on for them
//   (a file, a manual, or a whole folder with everything inside).
// - Officers, warrants and instructors publish: upload, new revisions, the switches.
// - Removing a file from Drive: officers and warrants.
import { STAFF } from "./hangar.ts";

export const READERS = ["officer", "warrant", "aggressor", "cadet"];
export const canDeletePub = (level: string) => STAFF.includes(level);
export const isInstructor = (quals: string[]) => quals.some((q) => q.endsWith("-instructor"));
export const canPublish = (level: string, quals: string[]) => STAFF.includes(level) || (level === "aggressor" && isInstructor(quals));

/** "dir:<path>" is how a folder's switches are kept (folders have no row of their own on Drive). */
export const dirKey = (path: string) => `dir:${path}`;
/** The folder and every folder above it: "Manuali/Navy" → ["Manuali", "Manuali/Navy"]. */
export const dirChain = (dir: string) => dir.split("/").filter(Boolean).map((_, i, a) => a.slice(0, i + 1).join("/"));

/** Whether a cadet sees a file: it, or one of its folders, is switched on for cadets. */
export const cadetSees = (id: string, dir: string, on: (driveId: string) => boolean) =>
  on(id) || dirChain(dir).some((d) => on(dirKey(d)));

/** Hidden (Tommy 14/12/2026): a file, a manual or a folder that the publishers switched off. Only
 *  they still see it, in Pubblicazioni and in Gestisci; for everybody else it, or anything inside a
 *  hidden folder, does not exist (list, search, manual, NOTAM, download). */
export const hiddenIn = (id: string, dir: string, hid: (driveId: string) => boolean) =>
  hid(id) || dirChain(dir).some((d) => hid(dirKey(d)));

/** Word files become manuals split into pages. */
export const isWord = (name: string) => /\.docx$/i.test(name);

/** "JATF-OM-R00_ENG.docx" → code "JATF-OM"; the title is the file name without the revision. */
export function guessCode(name: string) {
  const base = name.replace(/\.[^.]+$/, "");
  const code = /^([A-Z0-9]+(?:-[A-Z]{1,6})+?)(?=-R\d|[_ ]|$)/.exec(base)?.[1] ?? "";
  return { code, title: base.replace(/[-_ ]R\d+(?![a-z0-9]).*$/i, "").replace(/[_]+/g, " ").trim() || base };
}

/** The PDF of a Word manual: in the same folder, the one whose name starts with the manual's
 *  code, else the only PDF there (same rule as siblingPdf in lib/gdrive.ts). */
export function pairedPdf(files: { path: string; name: string; dir: string }[], dir: string, code: string): string | null {
  const pdfs = files.filter((f) => f.dir === dir && /\.pdf$/i.test(f.name));
  const c = code.toLowerCase();
  return (c ? pdfs.find((f) => f.name.toLowerCase().startsWith(c)) : undefined)?.path ?? (pdfs.length === 1 ? pdfs[0].path : null);
}
