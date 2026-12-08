// Latest Instagram posts of @527th_aggressor for the strip in Media (Tommy, 7/12/2026).
// New Meta apps no longer get "Instagram Login" (8/12/2026): the app "Sito 527th" belongs
// to the 527th business portfolio, and its system user (read-only on @527th_aggressor)
// has a token that never expires, kept in the env INSTAGRAM_TOKEN. Posts are read from
// the Graph API and copied into the snapshot "instagram.posts" every 10 minutes (their
// picture links expire after a while, the copy keeps them fresh).
// The Instagram account id comes from INSTAGRAM_USER_ID, or is looked up from the
// Facebook Page linked to the account (then kept in the snapshot "instagram.user").
// No token, or Instagram down: the strip simply doesn't show.
import { readSnapshot, saveSnapshot } from "./db/snapshots.ts";

export type IgPost = { id: string; url: string; image: string; caption: string; video: boolean; at: string };

const API = "https://graph.facebook.com/v23.0";
export const IG_PROFILE = "https://www.instagram.com/527th_aggressor";

type Raw = { id: string; caption?: string; media_type: string; media_url?: string; thumbnail_url?: string; permalink: string; timestamp: string };

/** The post as the strip shows it: a reel shows its cover, captions are cut to the first line. */
export function toPost(r: Raw): IgPost | null {
  const video = r.media_type === "VIDEO";
  const image = video ? r.thumbnail_url : r.media_url;
  if (!image || !r.permalink) return null;
  const first = (r.caption ?? "").split("\n")[0].trim();
  return { id: r.id, url: r.permalink, image, caption: first.length > 90 ? `${first.slice(0, 89)}…` : first, video, at: r.timestamp };
}

async function get<T>(path: string, token: string): Promise<T> {
  const r = await fetch(`${API}/${path}${path.includes("?") ? "&" : "?"}access_token=${encodeURIComponent(token)}`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`Instagram ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return (await r.json()) as T;
}

/** The Instagram account id: env, last one found, or the one linked to the system user's Pages. */
async function igUser(token: string): Promise<string> {
  if (process.env.INSTAGRAM_USER_ID) return process.env.INSTAGRAM_USER_ID;
  const saved = await readSnapshot("instagram.user").catch(() => null);
  if (saved) return saved.data;
  const pages = await get<{ data: { instagram_business_account?: { id: string } }[] }>("me/accounts?fields=instagram_business_account", token);
  const id = pages.data.find((p) => p.instagram_business_account)?.instagram_business_account?.id;
  if (!id) throw new Error("nessun account Instagram collegato alle Pagine dell'utente di sistema: imposta INSTAGRAM_USER_ID");
  await saveSnapshot("instagram.user", id);
  return id;
}

/** Sync job: copies the latest 6 posts. Returns how many. */
export async function syncInstagram(): Promise<number> {
  const token = process.env.INSTAGRAM_TOKEN;
  if (!token) return 0;
  const user = await igUser(token);
  const fields = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp";
  const { data } = await get<{ data: Raw[] }>(`${user}/media?fields=${fields}&limit=6`, token);
  const posts = data.map(toPost).filter((p): p is IgPost => !!p).slice(0, 6);
  await saveSnapshot("instagram.posts", JSON.stringify(posts));
  return posts.length;
}

/** The posts for the page, from the last copy (empty without database or token). */
export async function instagramPosts(): Promise<IgPost[]> {
  if (!process.env.DATABASE_URL) return [];
  try {
    const s = await readSnapshot("instagram.posts");
    return s ? (JSON.parse(s.data) as IgPost[]) : [];
  } catch { return []; }
}
