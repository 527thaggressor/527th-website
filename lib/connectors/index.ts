import { sheet } from "./sheet.ts";
import { discord } from "./discord.ts";
import { jatf } from "./jatf.ts";
import { drive, ftp } from "./files.ts";
import { discordOAuth, discordEvents, edgeConfig } from "./infra.ts";
import { plannerConnectors } from "./planners.ts";
import { missingEnv, type Connector, type Health } from "./types.ts";

// Every outside service the site uses. A new program = a new connector here.
export const CONNECTORS: Connector[] = [sheet, discord, jatf, ...plannerConnectors, drive, ftp, discordOAuth, discordEvents, edgeConfig];

export type ConnectorStatus = {
  id: string; label: string; kind: Connector["kind"]; table?: string; fallback: string; en: Connector["en"];
  missing: string[]; optional: string[]; configured: boolean; health: Health | null;
};

/** State of every connector: env present, and (when configured) a live probe. */
export async function statusAll(list: Connector[] = CONNECTORS): Promise<ConnectorStatus[]> {
  return Promise.all(list.map(async (c) => {
    const missing = missingEnv(c);
    const configured = missing.length === 0;
    return {
      id: c.id, label: c.label, kind: c.kind, table: c.table, fallback: c.fallback, en: c.en,
      missing, optional: (c.optional ?? []).filter((k) => !process.env[k]), configured,
      health: configured ? await c.check() : null,
    };
  }));
}

export { missingEnv, probe } from "./types.ts";
export type { Connector, Health, Pull } from "./types.ts";
