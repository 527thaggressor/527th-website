// Google Drive addresses the site links to instead of moving files itself (Tommy, 17/12/2026).
// A file that passes through the site counts in Vercel's free Fast Origin Transfer (10 GB in
// 30 days): Tacview files, uploads and downloads go to Google Drive directly from the browser.

/** Drive folder where the Tacview files are kept (the site only reads them in the browser). */
export const TACVIEW_FOLDER_URL = "https://drive.google.com/drive/folders/1Wg6pQEj7WymcH6XOOj9lVy9PbRsSgxOe";
/** The Hangar folder on the 527th Drive (the one the site lists in the Hangar). */
export const HANGAR_FOLDER_URL = "https://drive.google.com/drive/folders/1qa3SKPv-kQudczfGvv8gqHwT6NxLXXb6";
/** A file of the Drive opened in Google Drive, which previews it and offers the download. */
export const driveFileUrl = (id: string) => `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;

// Files uploaded from the site (Tommy, 17/12/2026) go from the browser straight to Google Drive:
// the site stores "drive:<id>" as their path, and the Scarica/Apri buttons go to Google.
export const DRIVE_PATH = "drive:";
/** The Drive id of a stored path, or null for a path on the old FTP archive. */
export const drivePathId = (path: string) => (path.startsWith(DRIVE_PATH) && /^[\w-]+$/.test(path.slice(DRIVE_PATH.length)) ? path.slice(DRIVE_PATH.length) : null);
const PICTURE = /\.(png|jpe?g|webp|gif)$/i;
/** Google's own download of a file shared with the link (confirm=t skips the page for big files). */
export const driveDownloadUrl = (id: string) => `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t`;
/** What the site's viewer shows: the picture itself, or Google's viewer for PDFs and the rest. */
export const driveViewUrl = (id: string, name: string) => (PICTURE.test(name) ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w2400` : `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview`);
