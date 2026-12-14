// Runs once when the server starts (Next.js): Discord writes only from the real site (lib/discord-guard.ts).
export async function register() {
  (await import("./lib/discord-guard")).guardDiscord();
}
