"use client";
import { useCallback, useEffect, useState } from "react";
import type { ConnectorStatus } from "@/lib/connectors";
import { DksLink } from "./DksLink";
import { DiscordButtons } from "./DiscordButtons";
import { DiscordChannels } from "./DiscordChannels";
import { ChartData } from "./ChartData";

type T = ReturnType<typeof import("@/lib/zone").zt>["adm"]["int"];
const ORDER: ConnectorStatus["kind"][] = ["data", "planner", "files", "infra"];

// The probes answer in Italian; on /en the known phrases are shown in English.
const DETAIL_EN: [RegExp, string][] = [
  [/^variabili mancanti$/, "missing variables"], [/^Discord raggiungibile$/, "Discord reachable"],
  [/^lettura e scrittura$/, "read and write"], [/^solo lettura \(manca (\w+)\)$/, "read only ($1 missing)"],
  [/^(\d+) file in cima alla cartella$/, "$1 files at the top of the folder"], [/^(\d+) voci nella cartella principale$/, "$1 items in the main folder"],
  [/^(.*), (\S+) membri$/, "$1, $2 members"], [/^(\d+) righe$/, "$1 rows"], [/^(\d+) missioni confermate$/, "$1 confirmed missions"],
  [/^risposta non valida$/, "invalid response"], [/^nessun membro letto$/, "no members read"], [/^ATO non collegato$/, "ATO not connected"],
  [/^sito raggiungibile, ATO collegato$/, "site reachable, ATO connected"], [/^sito raggiungibile, ATO non collegato$/, "site reachable, ATO not connected"],
  [/^foglio non raggiungibile: usata la copia$/, "sheet not reachable: using the copy"],
];
const detailEn = (s: string) => { for (const [re, to] of DETAIL_EN) if (re.test(s)) return s.replace(re, to); return s; };

// Pannello admin > Integrazioni: one card per connector, grouped by kind,
// with its state, missing variables and what the site does when it's down.
export function Integrations({ t, lang, err, officer = true }: { t: T; lang: string; err: string; officer?: boolean }) {
  const [sent, setSent] = useState<Record<string, string>>({});
  // Warrants check and report a fault to the officers (Tommy, 8/12/2026).
  const report = async (id: string) => {
    const note = prompt(t.reportNote) ?? null;
    if (note === null) return;
    setSent((x) => ({ ...x, [id]: "…" }));
    const r = await fetch("/api/zone/admin/integrations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ report: id, note }) }).then((x) => x.json()).catch(() => null);
    setSent((x) => ({ ...x, [id]: r?.ok ? (r.sent ? t.reported : t.reportedNoBot) : t.reportErr }));
  };
  const [data, setData] = useState<{ at: string; services: ConnectorStatus[] } | null>(null);
  const [state, setState] = useState<"" | "busy" | "err">("busy");
  const load = useCallback(() => {
    setState("busy");
    fetch("/api/zone/admin/integrations").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { setData(d); setState(""); }).catch(() => setState("err"));
  }, []);
  useEffect(load, [load]);
  // "Aggiorna tutti i dati adesso" (Tommy 11/12/2026): the whole sync now, officers only.
  const [sync, setSync] = useState<{ busy?: boolean; text?: string; bad?: boolean }>({});
  const syncAll = async () => {
    setSync({ busy: true });
    const r = await fetch("/api/zone/admin/discord-refresh?all=1", { method: "POST" }).then((x) => x.json()).catch(() => null);
    const tm = new Date().toLocaleTimeString(lang === "en" ? "en-GB" : "it-IT", { hour: "2-digit", minute: "2-digit" });
    if (r?.ok) { setSync({ text: t.syncOk.replace("{t}", tm).replace("{n}", String(r.done)).replace("{m}", String(r.total)) + (r.bad?.length ? ` · ${t.syncBad}: ${r.bad.join(", ")}` : ""), bad: !!r.bad?.length }); load(); }
    else setSync({ text: t.syncErr, bad: true });
  };
  const en = lang === "en";
  const time = (d: string) => new Date(d).toLocaleTimeString(lang === "en" ? "en-GB" : "it-IT", { hour: "2-digit", minute: "2-digit" });
  return (
    <div className="integr">
      <p className="meta">{t.lead}</p>
      <p className="ihead">
        <button type="button" className="btn s o" onClick={load} disabled={state === "busy"}>{state === "busy" ? "…" : t.check}</button>
        {data && <small className="meta">{t.checked} {time(data.at)}</small>}
        {officer && <span className="dsync"><button type="button" className="btn s o" disabled={sync.busy} title={t.syncD} onClick={syncAll}>{sync.busy ? t.syncBusy : `⟳ ${t.sync}`}</button>{sync.text && <small className={sync.bad ? "warn" : "meta"} aria-live="polite">{sync.text}</small>}</span>}
      </p>
      {state === "err" && <p className="warn">{err}</p>}
      {!officer && <p className="meta">{t.warrantD}</p>}
      {officer && <DksLink t={t.dks} lang={lang} />}
      {officer && <ChartData lang={lang} />}
      {officer && <DiscordButtons t={t.dc} />}
      {officer && <DiscordChannels t={t.dc.ch} />}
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
                  <span className="iname"><i aria-hidden /> <b>{en ? s.en.label : s.label}</b> <em>{t[st]}</em></span>
                  {s.health?.detail && <small className="meta">{en ? detailEn(s.health.detail) : s.health.detail}{s.health.ok ? ` · ${s.health.ms} ms` : ""}</small>}
                  {s.missing.length > 0 && <small>{t.missing}: <code>{s.missing.join(", ")}</code></small>}
                  {s.optional.length > 0 && <small className="meta">{t.optional}: <code>{s.optional.join(", ")}</code></small>}
                  <small className="meta">{t.fallback}: {en ? s.en.fallback : s.fallback}</small>
                  {s.table && <small className="meta">{t.table}: <code>{s.table}</code></small>}
                  {st !== "ok" && <small>{sent[s.id] ? <span aria-live="polite">{sent[s.id]}</span> : <button type="button" className="btn s o" onClick={() => report(s.id)}>{t.report}</button>}</small>}
                </li>
              );
            })}</ul>
          </section>
        );
      })}
    </div>
  );
}
