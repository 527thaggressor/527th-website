// Hangar archive rules: file kinds for the filter tags, and folders reserved to
// some levels (idea from the earlier PHP members portal, where every tag had the
// Discord roles allowed to see it). No database: the folder name is the rule.
// A folder called "Staff" or "Admin" (anywhere in the path, any case) is for
// officers and warrants only; every other folder is for all signed-in members.
export const RESERVED: { folder: RegExp; levels: string[] }[] = [
  { folder: /^(staff|admin)\b/i, levels: ["officer", "warrant"] },
];

/** Whether a member of this level may see a file in these folders. */
export const canSee = (dirs: string[], level: string) =>
  RESERVED.every((r) => !dirs.some((d) => r.folder.test(d.trim())) || r.levels.includes(level));
export const dirsOf = (dir: string) => dir.split("/").filter(Boolean);

/** Files the site shows in its own viewer instead of downloading them (Tommy 7/12):
 *  pictures, PDFs (Google Docs/Sheets/Slides arrive as PDF) and plain text. Word,
 *  PowerPoint, Excel, .miz, .cf and archives stay downloads: a browser can't show them. */
export const INLINE: Record<string, string> = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", txt: "text/plain; charset=utf-8",
};
export const extOf = (name: string) => (name.includes(".") ? (name.split(".").pop() ?? "").toLowerCase() : "");
/** How the viewer shows a file, or null for a plain download. */
export const viewOf = (name: string): "image" | "frame" | null => {
  const t = INLINE[extOf(name)];
  return !t ? null : t.startsWith("image/") ? "image" : "frame";
};

export const KINDS = ["mission", "doc", "image", "track", "archive", "other"] as const;
export type Kind = (typeof KINDS)[number];
/** The kind of a file, from its extension. */
export function kindOf(name: string): Kind {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() ?? "";
  if (ext === "miz") return "mission";
  if (["pdf", "doc", "docx", "ppt", "pptx", "txt", "md", "xls", "xlsx", "odt"].includes(ext)) return "doc";
  if (["png", "jpg", "jpeg", "webp", "gif", "dds", "tga", "svg"].includes(ext)) return "image";
  if (["trk", "acmi"].includes(ext)) return "track";
  if (["zip", "rar", "7z"].includes(ext)) return "archive";
  return "other";
}

/** Site admins (Tommy, 1/12/2026): officers. Warrants are moderators: see lib/admin-rights.ts (8/12/2026). */
export const ADMIN = ["officer"];

// ---------- who can do what with the files (Tommy, 1/12/2026) ----------
// Officers and warrants: everything. Aggressors: upload, and change (replace or
// rename) the files they uploaded; to delete they send a request that officers
// and warrants approve. Cadets: download only.
export const STAFF = ["officer", "warrant"];
// Uploads through the site: officers and warrants only (Tommy, 17/12/2026: every uploaded byte counts in
// Vercel's free traffic); the others put their files in the Hangar on Google Drive.
export const canUpload = (level: string) => STAFF.includes(level);
export const canDelete = (level: string) => STAFF.includes(level);
/** Replace or rename: staff, or whoever uploaded the file. */
export const canEdit = (level: string, me: string, owner?: string) => STAFF.includes(level) || (canUpload(level) && !!owner && owner === me);

// The squadron's Open Mod Manager repositories (as listed in the JATF manual, 4.5.5).
export const OMM_URL = "https://github.com/sedenion/OpenModMan/releases";
export const OMM_REPOS = [
  { url: "http://www.527th.it/", name: "mods", where: "saved" },
  { url: "http://www.527th.it/", name: "mods_main", where: "main" },
] as const;
