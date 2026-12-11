"use client";
import { useEffect, useState } from "react";
import type { DksSession } from "@/lib/dks-session";

type T = ReturnType<typeof import("@/lib/zone").zt>["adm"]["int"]["dks"];

// Pannello admin > Integrazioni: the DKS session of the squadron account.
// The officer pastes the cookie once; the sync keeps it alive afterwards.
export function DksLink({ t, lang }: { t: T; lang: string }) {
  const [m, setM] = useState<(DksSession & { channels?: string[] }) | null>(null);
  const [ch, setCh] = useState<string | null>(null);
  const [cookie, setCookie] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { fetch("/api/zone/admin/dks").then((r) => (r.ok ? r.json() : null)).then(setM).catch(() => {}); }, []);
  const day = (d: string | null) => (d ? new Date(d).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "—");
  const send = async (body: Record<string, unknown>) => {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch("/api/zone/admin/dks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => null);
      if (r.status === 503) setMsg({ ok: false, text: t.db });
      else if (j && "ok" in j) {
        setM(j);
        if (body.cookie) { setMsg(j.ok ? { ok: true, text: t.saved } : { ok: false, text: `${t.refused}${j.error ? ` (${j.error})` : ""}` }); if (j.ok) setCookie(""); }
      }
    } finally { setBusy(false); }
  };
  const left = m?.expires ? (Date.parse(m.expires) - Date.now()) / 86_400_000 : 0;
  const st = !m || m.source === "none" ? "off" : m.source === "env" ? "off" : m.ok && left > 7 ? "ok" : "down";
  return (
    <section className="dkslink">
      <h3 className="ikind">{t.title}</h3>
      <ul className="icards"><li className={`ist-${st}`}>
        <span className="iname"><i aria-hidden /> <b>DKS</b> <em>{m?.source === "db" ? (m.ok ? t.ok.replace("{user}", m.user ?? "527th") : t.bad) : t.none}</em></span>
        {m?.source === "db" && m.ok && <small className="meta">{t.until.replace("{d}", day(m.expires))} · {t.renewed.replace("{d}", day(m.renewed))}</small>}
        {m?.source === "db" && !m.ok && m.error && <small className="warn">{m.error}</small>}
        {m?.source === "env" && <small className="meta">{t.env}</small>}
        <small className="meta">{t.lead}</small>
        <details className="fold">
          <summary>{t.how}</summary>
          <ol>{t.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        </details>
        <form className="dksform" onSubmit={(e) => { e.preventDefault(); if (cookie.trim()) send({ cookie }); }}>
          <input type="password" name="dkscookie" autoComplete="off" spellCheck={false} placeholder={t.paste} value={cookie} onChange={(e) => setCookie(e.target.value)} />
          <button type="submit" className="btn s" disabled={busy || !cookie.trim()}>{busy && cookie ? t.saving : t.save}</button>
          {m?.source === "db" && <button type="button" className="btn s o" disabled={busy} onClick={() => send({ renew: true })}>{t.renew}</button>}
        </form>
        {msg && <small className={msg.ok ? "meta ok" : "warn"}>{msg.text}</small>}
        {m?.source === "db" && <form className="dksform" onSubmit={(e) => { e.preventDefault(); if (ch !== null) send({ channels: ch }).then(() => setCh(null)); }}>
          <small className="meta">{t.chD}</small>
          <input name="dkschannels" inputMode="numeric" placeholder={t.chHint} value={ch ?? (m.channels ?? []).join(", ")} onChange={(e) => setCh(e.target.value)} />
          <button type="submit" className="btn s o" disabled={busy || ch === null}>{t.chSave}</button>
        </form>}
      </li></ul>
    </section>
  );
}
