"use client";
import { useCallback, useEffect, useState } from "react";
import type { DChannel } from "@/lib/discord-channels";

type T = ReturnType<typeof import("@/lib/zone").zt>["adm"]["int"]["dc"]["ch"];
type Server = { guild: string; guildName: string; channels: DChannel[] };

// Pannello admin > Integrazioni: the channels the event announcements can go to (Tommy 7/12/2026).
export function DiscordChannels({ t }: { t: T }) {
  const [servers, setServers] = useState<Server[] | null>(null);
  const [id, setId] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const load = useCallback(() => { fetch("/api/zone/admin/discord-channels", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setServers(j.servers)).catch(() => {}); }, []);
  useEffect(load, [load]);
  const call = async (key: string, method: string, body?: unknown, q = "") => {
    setBusy(key); setErr("");
    const r = await fetch(`/api/zone/admin/discord-channels${q}`, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
    const j = r ? await r.json().catch(() => null) : null;
    if (j?.ok === false) setErr(({ "bad-id": t.badId, "not-visible": t.notVisible, db: t.db } as Record<string, string>)[j.error] ?? j.error);
    setBusy(""); load();
    return !!j?.ok;
  };
  if (!servers) return null;
  return (
    <section>
      <h3 className="ikind">{t.title}</h3>
      <p className="meta">{t.lead}</p>
      {!servers.length && <p className="warn">{t.none}</p>}
      {servers.map((g) => (
        <div key={g.guild} className="dchan">
          <p className="wlab">{g.guildName}</p>
          <ul className="icards">{g.channels.map((c) => (
            <li key={c.id} className={c.ok ? "ist-ok" : "ist-off"}>
              <span className="iname"><i aria-hidden /> <b>{c.categoryName ? `${c.categoryName} › ` : ""}#{c.name}</b> {c.env && <em>{t.env}</em>}</span>
              <small className="meta"><code>{c.id}</code> · {c.ok ? t.ok : `${t.missing}: ${c.missing?.join(", ")}`}</small>
              <label className="wopt"><input type="checkbox" checked={c.def} disabled={!!busy} onChange={(e) => call(c.id, "PATCH", { id: c.id, def: e.target.checked })} /> <span><b>{t.def}</b> {t.defD}</span></label>
              <label className="wopt"><input type="checkbox" checked={!!c.medals} disabled={!!busy} onChange={(e) => call(c.id, "PATCH", { id: c.id, medals: e.target.checked })} /> <span><b>{t.medals}</b> {t.medalsD}</span></label>
              <span className="wrow">
                <button type="button" className="btn s o" disabled={!!busy} onClick={() => call(c.id, "POST", { id: c.id })}>{busy === c.id ? "…" : t.refresh}</button>
                {!c.env && <button type="button" className="btn s o" disabled={!!busy} onClick={() => call(c.id, "DELETE", undefined, `?id=${c.id}`)}>{t.remove}</button>}
              </span>
            </li>
          ))}</ul>
        </div>
      ))}
      <div className="opmod">
        <input value={id} inputMode="numeric" placeholder={t.id} onChange={(e) => setId(e.target.value.replace(/\D/g, ""))} />
        <button type="button" className="btn s" disabled={!id || !!busy} onClick={async () => { if (await call("new", "POST", { id })) setId(""); }}>{busy === "new" ? "…" : t.add}</button>
      </div>
      {err && <p className="warn">{err}</p>}
    </section>
  );
}
