// NOTAM of the Pubblicazioni (Tommy 14/12/2026, preview annuncio-pubblicazioni-v8): when files
// are uploaded the site can announce them on Discord as a NOTAM, written like a real one but
// easy to read. Pure helpers (also used by the browser for the live preview); lib/notam.ts
// stores and posts them.
//
//   527/0026/26 NOTAMN            number = squadron / progressive (restarts in January) / year
//   A) MANUALI OPERATIVI          the main section of the files
//   B) 261214 1140Z               date and time, Zulu
//   C) PERM                       or TEMPO (temporary, cancelled by hand)
//   E) JATF-OM OPERATIONS MANUAL REV 05
//
//      NUOVA PARTE D …            what changes (one paragraph per file)
//
//      NOTE: …
//
//      LETTURA OBBLIGATORIA.
//
// Always NOTAMN; a NOTAM withdrawn (by hand or because its files were deleted) gets a NOTAMC
// with the next number and its message is struck through, never deleted. Never the file
// extension; everything in capitals.

export type NotamTag = "none" | "agg" | "cad";
export type NotamFile = {
  /** Drive id of the file. */
  id: string;
  /** Name without extension, or the manual's title. */
  name: string;
  /** "pub": a new file the site opens (Word, PDF, pictures); "file": any other new file; "rev": it replaced one. */
  kind: "pub" | "file" | "rev";
  rev?: string;
  changes?: string;
  /** The manual (Word split into paragraphs) and its first changed paragraph. */
  key?: string;
  sid?: string;
  /** The file's extension (from 21/12/2026), so the site's viewer knows a picture from a document. */
  ext?: string;
};
export type Notam = { n: number; y: number; sec: string; at: string; temp: boolean; must: boolean; tag: NotamTag; notes: string; files: NotamFile[]; by: string; classified?: boolean };
export type NotamC = { n: number; y: number; cancels: string; at: string; by: string };

export const AGGRESSOR_ROLE = "978783760608804894";
export const CADET_ROLE = "978788184618061904";
export const GREY = 0x80848e;
export const RED = 0xec1b30;
export const GALLERY = "galleria.png";

/** CLASSIFIED (Tommy 14/12/2026, option A): the code of the NOTAM opens and closes with it. */
export const CLASSIFIED_LINE = "//// CLASSIFIED ////";
const sealed = (classified: boolean | undefined, lines: string[]) => (classified ? [CLASSIFIED_LINE, "", ...lines, "", CLASSIFIED_LINE] : lines);

/** 527/0026/26 */
export const notamNo = (n: number, y: number) => `527/${String(n).padStart(4, "0")}/${String(y % 100).padStart(2, "0")}`;
/** 261214 1140Z */
export function dtg(iso: string) {
  const d = new Date(iso);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${p(d.getUTCFullYear() % 100)}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())} ${p(d.getUTCHours())}${p(d.getUTCMinutes())}Z`;
}
/** The name without the extension (never shown, Tommy 14/12). */
export const bare = (name: string) => name.replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[_]+/g, " ").trim();
/** Files the site opens by itself: they are "publications"; the rest are "files". */
export const opensOnSite = (name: string) => /\.(docx|pdf|png|jpe?g|gif|webp)$/i.test(name);
export const up = (s: string) => s.toLocaleUpperCase("it-IT");

/** "NUOVA REVISIONE", "3 NUOVE PUBBLICAZIONI", "2 NUOVE PUBBLICAZIONI · 1 REVISIONE"… */
export function heading(files: Pick<NotamFile, "kind">[]) {
  const c = { pub: 0, file: 0, rev: 0 };
  for (const f of files) c[f.kind]++;
  if (files.length === 1) return c.rev ? "NUOVA REVISIONE" : c.pub ? "NUOVA PUBBLICAZIONE" : "NUOVO FILE";
  const one = (n: number, s: string, p: string) => (n ? `${n} ${n === 1 ? s : p}` : "");
  return [one(c.pub, "NUOVA PUBBLICAZIONE", "NUOVE PUBBLICAZIONI"), one(c.rev, "REVISIONE", "REVISIONI"), one(c.file, "NUOVO FILE", "NUOVI FILE")].filter(Boolean).join(" · ");
}

const wrap = (s: string) => s.replace(/\s*\n\s*/g, " ").trim();
const dot = (s: string) => (/[.!?:;]$/.test(s) ? s : `${s}.`);

/** The files of a NOTAM in alphabetical order (as in the list and the gallery). */
export const byName = <T extends { name: string }>(files: T[]) => [...files].sort((a, b) => a.name.localeCompare(b.name, "it", { numeric: true }));

/** The lines of the NOTAM (the code block of the message). One file: E) its name, then what changes.
 *  More files (Tommy 14/12/2026, v10): E) how many and of what kind, then a list with dashes in
 *  alphabetical order, no blank lines; what changes in a file goes right under its line. */
export function notamText(x: Notam) {
  const one = x.files.length === 1;
  const fileLine = (f: NotamFile) => up([f.name, f.rev ? `REV ${f.rev}` : ""].filter(Boolean).join(" "));
  const paras: string[] = [];
  if (one) {
    const f = x.files[0];
    const ch = f.changes ? up(dot(wrap(f.changes))) : "";
    if (ch) paras.push(ch);
  } else {
    const kinds = new Set(x.files.map((f) => f.kind)).size > 1;
    paras.push(byName(x.files).map((f) => {
      const tail = kinds && f.kind === "rev" ? " · NUOVA REVISIONE" : "";
      const ch = f.changes ? `\n  ${up(dot(wrap(f.changes)))}` : "";
      return `- ${fileLine(f)}${tail}${ch}`;
    }).join("\n"));
  }
  if (x.notes.trim()) paras.push(`NOTE: ${up(dot(wrap(x.notes)))}`);
  if (x.must) paras.push("LETTURA OBBLIGATORIA.");
  const e = one ? fileLine(x.files[0]) : heading(x.files);
  const body = paras.filter(Boolean).map((p) => p.split("\n").map((l) => `   ${l}`).join("\n"));
  return sealed(x.classified, [
    `${notamNo(x.n, x.y)} NOTAMN`,
    `A) ${up(x.sec || "PUBBLICAZIONI")}`,
    `B) ${dtg(x.at)}`,
    `C) ${x.temp ? "TEMPO" : "PERM"}`,
    `E) ${e}`,
    ...body.flatMap((b, i) => (i === 0 && !one ? [b] : ["", b])),
  ]).join("\n");
}

/** The link of the button: the first changed paragraph of a manual (highlight on), the file in the
 *  viewer, or (more files) Pubblicazioni with the section open, the files marked and the first one open. */
export function openUrl(x: Pick<Notam, "files" | "n" | "y">, site: string) {
  const f = x.files.length === 1 ? x.files[0] : null;
  if (f?.key) return `${site}/it/zona/pubblicazioni/${f.key}${f.sid ? `/${f.sid}` : ""}?hl=1`;
  if (f) return `${site}/it/zona/pubblicazioni?apri=${encodeURIComponent(f.id)}`;
  return `${site}/it/zona/pubblicazioni?notam=${encodeURIComponent(notamNo(x.n, x.y))}`;
}

/** The blue title of the message: the manual or file, or «Section · N file». */
export const titleOf = (x: Pick<Notam, "files" | "sec">) => (x.files.length === 1 ? x.files[0].name : `${x.sec || "Pubblicazioni"} · ${x.files.length} file`);

export function mentionOf(tag: NotamTag) {
  const roles = tag === "agg" ? [AGGRESSOR_ROLE] : tag === "cad" ? [AGGRESSOR_ROLE, CADET_ROLE] : [];
  return { content: roles.map((r) => `<@&${r}>`).join(" "), roles };
}

/** The Discord message of a NOTAM. `gallery`: the square picture of the files goes with it (attachment). */
export function notamMessage(x: Notam, site: string, logo?: string, gallery = false) {
  const m = mentionOf(x.tag);
  const url = openUrl(x, site);
  return {
    content: m.content || undefined,
    allowed_mentions: { parse: [] as string[], roles: m.roles },
    embeds: [{
      author: { name: `NOTAM ${notamNo(x.n, x.y)} · ${heading(x.files)}`.slice(0, 256), ...(logo ? { icon_url: logo } : {}) },
      title: titleOf(x).slice(0, 256), url, color: RED,
      description: "```\n" + notamText(x).slice(0, 3900) + "\n```",
      ...(gallery ? { image: { url: `attachment://${GALLERY}` } } : {}),
      footer: { text: `527th Aggressor Squadron · emesso da ${x.by}`.slice(0, 2048), ...(logo ? { icon_url: logo } : {}) },
    }],
    ...(gallery ? { attachments: [{ id: 0, filename: GALLERY }] } : {}),
    components: [{ type: 1, components: [{ type: 2, style: 5, label: "Apri in Pubblicazioni", url }] }],
  };
}

/** The same message once withdrawn: grey, the old text struck through, the NOTAMC under it, no button. */
export function cancelledMessage(x: Notam, c: NotamC, site: string, logo?: string) {
  const m = mentionOf(x.tag);
  const strike = notamText(x).split("\n").map((l) => (l.trim() ? `~~\`${l.replace(/`/g, "'").replace(/^ +/, (s) => " ".repeat(s.length))}\`~~` : "")).join("\n");
  const cc = sealed(x.classified, [`${notamNo(c.n, c.y)} NOTAMC ${notamNo(x.n, x.y)}`, `B) ${dtg(c.at)}`, "E) NOTAM ANNULLATO."]).join("\n");
  return {
    content: m.content || undefined,
    allowed_mentions: { parse: [] as string[], roles: [] as string[] },
    embeds: [{
      author: { name: `NOTAM ${notamNo(x.n, x.y)} · ${heading(x.files)} · ANNULLATO`.slice(0, 256), ...(logo ? { icon_url: logo } : {}) },
      title: `~~${titleOf(x)}~~`.slice(0, 256), color: GREY,
      description: `${strike.slice(0, 3400)}\n\`\`\`\n${cc}\n\`\`\``,
      footer: { text: `527th Aggressor Squadron · annullato da ${c.by}`.slice(0, 2048), ...(logo ? { icon_url: logo } : {}) },
    }],
    attachments: [] as unknown[],
    components: [],
  };
}

/** In force: not withdrawn, and TEMPO (until cancelled) or PERM of the last 30 days. */
export const inForce = (x: { at: string; temp: boolean; cancelled?: string | null }, now = Date.now()) =>
  !x.cancelled && (x.temp || now - Date.parse(x.at) < 30 * 86400_000);

/** The next progressive number for the year of `at` (restarts in January). */
export const nextNo = (used: { n: number; y: number }[], at = new Date().toISOString()) => {
  const y = new Date(at).getUTCFullYear() % 100;
  return { n: Math.max(0, ...used.filter((u) => u.y === y).map((u) => u.n)) + 1, y };
};

/** A new file whose name looks like one already in the folder: the one it probably replaces. */
export function likelyReplace(name: string, files: { id: string; name: string }[]) {
  const norm = (s: string) => bare(s).toLowerCase().replace(/\b(rev|r)\s*\d+\b/g, " ").replace(/\b(19|20)\d\d\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|gen|mag|giu|lug|ago|set|ott|dic)[a-z]*\s*\d{2,4}\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
  const a = norm(name);
  if (a.length < 3) return null;
  const hit = files.filter((f) => { const b = norm(f.name); return b.length >= 3 && (a === b || a.startsWith(`${b} `) || b.startsWith(`${a} `)); });
  return hit.length === 1 ? hit[0] : null;
}
