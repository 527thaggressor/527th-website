"use client";
import { useCallback, useEffect, useState } from "react";
import type { DelRequest, LogRow } from "@/lib/file-registry";
import { STAFF } from "@/lib/hangar";
import { useMe } from "./Zone";

type T = ReturnType<typeof import("@/lib/zone").zt>["adm"]["fm"];
const where = (p: string) => p.split("/").slice(0, -1).join(" / ") || "/";
const fname = (p: string) => p.split("/").pop() ?? p;
const dl = (p: string) => `/api/zone/files/download?src=ftp&path=${encodeURIComponent(p)}`;
const decide = async (id: string, approve: boolean) => {
  const r = await fetch("/api/zone/files/requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "decide", id, approve }) }).catch(() => null);
  return r ? ((await r.json().catch(() => ({}))) as { request?: DelRequest }).request ?? null : null;
};
const when = (d: string, lang: string) => new Date(d).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** One request: who asks, which file, where; approve / deny / open the file. */
function Ask({ r, t, lang, onDone }: { r: DelRequest; t: T; lang: string; onDone: (r: DelRequest) => void }) {
  const [busy, setBusy] = useState(false);
  const go = async (yes: boolean) => { setBusy(true); const x = await decide(r.id, yes); setBusy(false); if (x) onDone(x); };
  return (
    <div className="freq">
      <p>{t.asks.replace("{who}", r.by.name).replace("{file}", fname(r.path)).replace("{dir}", where(r.path))}</p>
      {r.state === "pending"
        ? <div className="wrow">
            <button type="button" className="btn s danger" disabled={busy} onClick={() => go(true)}>{t.approve}</button>
            <button type="button" className="btn s o" disabled={busy} onClick={() => go(false)}>{t.deny}</button>
            <a className="btn s o" href={dl(r.path)} download>{t.view}</a>
          </div>
        : <p className="meta">{r.state === "approved" ? t.approved : t.denied} · {r.who?.name} · {r.when && when(r.when, lang)}</p>}
    </div>
  );
}

/** The popup that opens from the Discord link (…/zona/hangar?richiesta=ID). */
export function RequestDialog({ t, lang }: { t: T; lang: string }) {
  const me = useMe();
  const [r, setR] = useState<DelRequest | null | "missing">(null);
  const [id, setId] = useState<string | null>(null);
  useEffect(() => { setId(new URLSearchParams(location.search).get("richiesta")); }, []);
  useEffect(() => {
    if (!id || !me || !STAFF.includes(me.level)) return;
    fetch(`/api/zone/files/requests?id=${encodeURIComponent(id)}`).then((x) => (x.ok ? x.json() : "missing")).then(setR).catch(() => setR("missing"));
  }, [id, me]);
  if (!id || !me) return null;
  const close = () => { setId(null); history.replaceState(null, "", location.pathname); };
  return (
    <div className="dlgback" role="dialog" aria-modal="true" aria-label={t.title} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="dlg fdlg">
        <button type="button" className="x" aria-label="×" onClick={close}>×</button>
        <h2 className="disp">{t.title}</h2>
        {!STAFF.includes(me.level) ? <p className="meta">{t.only}</p> : r === null ? <p className="meta">…</p> : r === "missing" ? <p className="meta">{t.missing}</p> : <Ask r={r} t={t} lang={lang} onDone={setR} />}
      </div>
    </div>
  );
}

/** Pannello admin > Gestione file: requests waiting, then the register of what was done. */
export function FileRequests({ t, lang }: { t: T; lang: string }) {
  const [d, setD] = useState<{ requests: DelRequest[]; log: LogRow[] } | null>(null);
  const [state, setState] = useState<"ok" | "off" | "err">("ok");
  const load = useCallback(() => {
    fetch("/api/zone/files/requests").then(async (r) => { if (r.status === 503) return setState("off"); if (!r.ok) return setState("err"); setD(await r.json()); }).catch(() => setState("err"));
  }, []);
  useEffect(load, [load]);
  if (state !== "ok") return <p className="meta">{state === "off" ? t.off : t.err}</p>;
  if (!d) return <p className="meta">…</p>;
  const open = d.requests.filter((r) => r.state === "pending");
  return (
    <div className="fman">
      <p className="meta">{t.lead}</p>
      <h3>{t.pending} ({open.length})</h3>
      {!open.length && <p className="meta">{t.none}</p>}
      {open.map((r) => <Ask key={r.id} r={r} t={t} lang={lang} onDone={load} />)}
      <h3>{t.log}</h3>
      {!d.log.length && <p className="meta">{t.none}</p>}
      <ul className="flog">
        {d.log.map((l, i) => (
          <li key={i}><span className="meta">{when(l.at, lang)}</span> <b>{l.who.name}</b> {t.acts[l.act]} <span>{fname(l.path)}</span>{l.to && <> → <span>{fname(l.to)}</span></>} <small className="meta">{where(l.path)}</small></li>
        ))}
      </ul>
    </div>
  );
}
