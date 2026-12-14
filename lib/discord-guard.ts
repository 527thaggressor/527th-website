// Discord only from the real site (Tommy 14/12/2026): a copy of the site running on a computer or in
// the cloud for tests or screenshots had the real bot token and posted announcements and DMs on the
// real Discord, with links to localhost. Outside Vercel every request that writes to Discord (anything
// but GET) is stopped before it leaves; reading (members, avatars) still works. DISCORD_LOCAL_SEND=1
// lets a test send on purpose.

/** True where the bot may write: on Vercel, or with the explicit switch. */
export const discordWrites = (env: Record<string, string | undefined> = process.env) => !!env.VERCEL || env.DISCORD_LOCAL_SEND === "1";

/** A request that would write to Discord's API. */
export function writesDiscord(input: string | URL | { url: string }, method?: string) {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const m = (method ?? (typeof input === "object" && "method" in input ? String((input as { method?: string }).method) : "GET")).toUpperCase();
  return /^https:\/\/(discord\.com|discordapp\.com)\/api\//.test(url) && m !== "GET" && m !== "HEAD";
}

/** Wraps fetch so that, outside the real site, writes to Discord answer 403 without leaving. */
export function guardDiscord(env: Record<string, string | undefined> = process.env) {
  if (discordWrites(env)) return;
  const g = globalThis as typeof globalThis & { __discordGuard?: boolean };
  if (g.__discordGuard) return;
  g.__discordGuard = true;
  const real = globalThis.fetch;
  globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    if (writesDiscord(input as string | URL | Request, init?.method)) {
      console.warn(`[discord-guard] blocked ${init?.method ?? "POST"} ${typeof input === "string" ? input : (input as URL | Request) instanceof URL ? (input as URL).href : (input as Request).url} (not on Vercel; DISCORD_LOCAL_SEND=1 to allow)`);
      return new Response(JSON.stringify({ message: "blocked outside the real site" }), { status: 403, headers: { "Content-Type": "application/json" } });
    }
    return real(input, init);
  }) as typeof fetch;
}
