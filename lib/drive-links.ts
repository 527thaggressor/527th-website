// Google Drive addresses the site links to instead of moving files itself (Tommy, 17/12/2026).
// A file that passes through the site counts in Vercel's free Fast Origin Transfer (10 GB in
// 30 days): Tacview files, uploads and downloads go to Google Drive directly from the browser.

/** Drive folder where the Tacview files are kept (the site only reads them in the browser). */
export const TACVIEW_FOLDER_URL = "https://drive.google.com/drive/folders/1Wg6pQEj7WymcH6XOOj9lVy9PbRsSgxOe";
/** The Hangar folder on the 527th Drive (the one the site lists in the Hangar). */
export const HANGAR_FOLDER_URL = "https://drive.google.com/drive/folders/1qa3SKPv-kQudczfGvv8gqHwT6NxLXXb6";
/** A file of the Drive opened in Google Drive, which previews it and offers the download. */
export const driveFileUrl = (id: string) => `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;
