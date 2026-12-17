// Signed download links for the Hangar FTP (Tommy, 17/12/2026). A file that passes through the site
// counts in Vercel's free Fast Origin Transfer (10 GB in 30 days): the site checks who may have the
// file, then sends the browser to scarica.php on the Aruba hosting with a link that is signed and
// expires in a few minutes. The file goes from Aruba to the browser; Vercel never carries it.
// scarica.php (project files, 527th-sito/aruba/) sits in the FTP root, the "Website Hangar" folder,
// and a .htaccess there refuses every other direct address. Env: FILE_LINK_SECRET (the same string
// as $SECRET in scarica.php); optional FTP_PUBLIC_URL (default https://www.527th.it/Website Hangar).
import { createHmac } from "node:crypto";

const TTL = 10 * 60; // seconds
const base = () => (process.env.FTP_PUBLIC_URL ?? "https://www.527th.it/Website Hangar").replace(/\/+$/, "");
export const signedLinksReady = () => !!process.env.FILE_LINK_SECRET;

/** The signature scarica.php checks: HMAC-SHA256 of path, expiry and inline flag. */
export const linkSig = (secret: string, path: string, exp: number, inline: boolean) =>
  createHmac("sha256", secret).update(`${path}\n${exp}\n${inline ? 1 : 0}`).digest("hex");

/** path: relative to the FTP root (as the site stores it). inline: pictures and PDFs shown in the browser. */
export function signedFtpLink(path: string, inline = false, now = Date.now()): string | null {
  const secret = process.env.FILE_LINK_SECRET;
  const p = path.replace(/^\/+/, "");
  if (!secret || !p || /(^|\/)\.\.(\/|$)/.test(p)) return null;
  const exp = Math.floor(now / 1000) + TTL;
  const q = new URLSearchParams({ p: Buffer.from(p, "utf8").toString("base64url"), e: String(exp), i: inline ? "1" : "0", s: linkSig(secret, p, exp, inline) });
  return `${encodeURI(base())}/scarica.php?${q}`;
}
