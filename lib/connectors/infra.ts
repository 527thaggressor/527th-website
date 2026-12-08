import { probe, type Connector } from "./types.ts";

// Site plumbing that is not a data source but still an outside service.
export const discordOAuth: Connector = {
  id: "discord-oauth", label: "Login con Discord", kind: "infra", env: ["DISCORD_CLIENT_ID", "DISCORD_CLIENT_SECRET", "AUTH_SECRET"], optional: ["SITE_URL"],
  fallback: "Senza login la Zona Aggressors resta chiusa; chi è già entrato resta dentro 30 giorni",
  en: { label: "Sign in with Discord", fallback: "Without sign-in the Aggressors Zone stays closed; whoever is already in stays in for 30 days" },
  check: () => probe(async () => {
    if (!process.env.DISCORD_CLIENT_SECRET || !process.env.AUTH_SECRET) throw new Error("variabili mancanti");
    const r = await fetch("https://discord.com/api/v10/gateway", { cache: "no-store" });
    if (!r.ok) throw new Error(`Discord HTTP ${r.status}`);
    return "Discord raggiungibile";
  }),
};

export const edgeConfig: Connector = {
  id: "edge-config", label: "Vercel Edge Config (Disconnetti tutti)", kind: "infra", env: ["EDGE_CONFIG"], optional: ["VERCEL_API_TOKEN", "VERCEL_TEAM_ID"],
  fallback: "Il pulsante Disconnetti tutti non compare",
  en: { label: "Vercel Edge Config (Sign everyone out)", fallback: "The Sign everyone out button doesn't show" },
  check: () => probe(async () => {
    const u = new URL(process.env.EDGE_CONFIG ?? "");
    const r = await fetch(`https://edge-config.vercel.com${u.pathname}/items?token=${u.searchParams.get("token")}`, { cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return process.env.VERCEL_API_TOKEN ? "lettura e scrittura" : "solo lettura (manca VERCEL_API_TOKEN)";
  }),
};

export const discordEvents: Connector = {
  id: "discord-events", label: "Annunci eventi su Discord", kind: "infra", env: ["DISCORD_BOT_TOKEN", "DISCORD_EVENTS_CHANNEL_ID"],
  fallback: "L'annuncio si copia a mano dal Nuovo evento",
  en: { label: "Event announcements on Discord", fallback: "The announcement is copied by hand from New event" },
  check: () => probe(async () => {
    const id = process.env.DISCORD_EVENTS_CHANNEL_ID, token = process.env.DISCORD_BOT_TOKEN;
    if (!id || !token) throw new Error("variabili mancanti");
    const r = await fetch(`https://discord.com/api/v10/channels/${id}`, { headers: { Authorization: `Bot ${token}` }, cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const c = (await r.json()) as { name?: string };
    return `#${c.name ?? id}`;
  }),
};
