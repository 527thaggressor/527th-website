// Latest Instagram posts of @527th_aggressor for the strip in Media (Tommy, 7/12/2026).
// Instagram API with Instagram Login: needs a professional account (Business or Creator)
// and a long-lived token in the env INSTAGRAM_TOKEN. The token lasts 60 days: the sync
// renews it every week and keeps the new one in the database (snapshot "instagram.token"),
// so the env is only the first one. Posts are copied into the snapshot "instagram.posts"
// every 10 minutes (their picture links expire after a while, the copy keeps them fresh).
// No token, or Instagram down: the strip simply doesn't show.
import { readSnapshot, saveSnapshot } from "./db/snapshots.ts";

export type IgPost = { id: string; url: string; image: string; caption: string; video: boolean; at: string };

const API = "https://graph.instagram.com";
const RENEW_AFTER = 7 * 864e5;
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

async function token(): Promise<string | null> {
  const saved = await readSnapshot("instagram.token").catch(() => null);
  const env = process.env.INSTAGRAM_TOKEN || null;
  if (!saved) return env;
  const t = JSON.parse(saved.data) as { token: string; env: string };
  // A new token put in the env wins over the renewed copy of the old one.
  return env && env !== t.env ? env : t.token;
}

/** Sync job: renews the token when due and copies the latest 6 posts. Returns how many. */
export async function syncInstagram(): Promise<number> {
  const tk = await token();
  if (!tk) return 0;
  const saved = await readSnapshot("instagram.token").catch(() => null);
  let current = tk;
  if (!saved || Date.now() - Date.parse(saved.fetched_at) > RENEW_AFTER || JSON.parse(saved.data).token !== tk) {
    const r = await fetch(`${API}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(tk)}`, { signal: AbortSignal.timeout(8000) });
    if (r.ok) current = ((await r.json()) as { access_token: string }).access_token;
    await saveSnapshot("instagram.token", JSON.stringify({ token: current, env: process.env.INSTAGRAM_TOKEN ?? "" }));
  }
  const fields = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp";
  const r = await fetch(`${API}/me/media?fields=${fields}&limit=6&access_token=${encodeURIComponent(current)}`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`Instagram ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const posts = ((await r.json()) as { data: Raw[] }).data.map(toPost).filter((p): p is IgPost => !!p).slice(0, 6);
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
