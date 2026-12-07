"use client";
import { useCallback, useEffect, useState } from "react";
import type { ConnectorStatus } from "@/lib/connectors";
import { DiscordButtons } from "./DiscordButtons";
import { DiscordChannels } from "./DiscordChannels";

type T = ReturnType<typeof import("@/lib/zone").zt>["adm"]["int"];
const ORDER: ConnectorStatus["kind"][] = ["data", "planner", "files", "infra"];

// Pannello admin > Integrazioni: one card per connector, grouped by kind,
// with its state, missing variables and what the site does when it's down.
export function Integrations({ t, lang, err }: { t: T; lang: string; err: string }) {
  const [data, setData] = useState<{ at: string; services: ConnectorStatus[] } | null>(null);
  const [state, setState] = useState<"" | "busy" | "err">("busy");
  const load = useCallback(() => {
    setState("busy");
    fetch("/api/zone/admin/integrations").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { setData(d); setState(""); }).catch(() => setState("err"));
  }, []);
  useEffect(load, [load]);
  const time = (d: string) => new Date(d).toLocaleTimeString(lang === "en" ? "en-GB" : "it-IT", { hour: "2-digit", minute: "2-digit" });
  return (
    <div className="integr">
      <p className="meta">{t.lead}</p>
      <p className="ihead">
        <button type="button" className="btn s o" onClick={load} disabled={state === "busy"}>{state === "busy" ? "…" : t.check}</button>
        {data && <small className="meta">{t.checked} {time(data.at)}</small>}
      </p>
      {state === "err" && <p className="warn">{err}</p>}
      <DiscordButtons t={t.dc} />
      <DiscordChannels t={t.dc.ch} />
      {data && ORDER.map((k) => {
        const list = data.services.filter((s) => s.kind === k);
        if (!list.length) return null;
        return (
          <section key={k}>
            <h3 className="ikind">{t.kinds[k]}</h3>
            <ul className="icards">{list.map((s) => {
              const st = !s.configured ? "off" : s.health?.ok ? "ok" : "down";
              return (
                <li key={s.id} className={`ist-${st}`}>
                  <span className="iname"><i aria-hidden /> <b>{s.label}</b> <em>{t[st]}</em></span>
                  {s.health?.detail && <small className="meta">{s.health.detail}{s.health.ok ? ` · ${s.health.ms} ms` : ""}</small>}
                  {s.missing.length > 0 && <small>{t.missing}: <code>{s.missing.join(", ")}</code></small>}
                  {s.optional.length > 0 && <small className="meta">{t.optional}: <code>{s.optional.join(", ")}</code></small>}
                  <small className="meta">{t.fallback}: {s.fallback}</small>
                  {s.table && <small className="meta">{t.table}: <code>{s.table}</code></small>}
                </li>
              );
            })}</ul>
          </section>
        );
      })}
    </div>
  );
}
