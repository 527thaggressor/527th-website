"use client";
import { useEffect, useState } from "react";

type T = ReturnType<typeof import("@/lib/zone").zt>["adm"]["int"]["dc"];
type St = { ok: boolean; url: string | null; want: string; channel?: boolean; error?: string };

// Pannello admin > Integrazioni: turn on the buttons under the event posts on Discord.
export function DiscordButtons({ t }: { t: T }) {
  const [st, setSt] = useState<St | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { fetch("/api/zone/admin/discord-buttons").then((r) => (r.ok ? r.json() : null)).then(setSt).catch(() => {}); }, []);
  const on = async () => {
    setBusy(true); setErr("");
    const r = await fetch("/api/zone/admin/discord-buttons", { method: "POST" }).catch(() => null);
    const j = r ? await r.json().catch(() => null) : null;
    if (j?.ok) setSt((x) => ({ ...(x as St), ...j })); else setErr(j?.error ?? "");
    setBusy(false);
  };
  if (!st) return null;
  return (
    <section>
      <h3 className="ikind">{t.title}</h3>
      <ul className="icards"><li className={st.ok && st.channel !== false ? "ist-ok" : "ist-off"}>
        <span className="iname"><i aria-hidden /> <b>{t.name}</b> <em>{st.ok ? t.on : t.off}</em></span>
        <small className="meta">{t.lead}</small>
        {st.channel === false && <small className="warn">{t.noChannel}</small>}
        {!st.ok && <button type="button" className="btn s" disabled={busy} onClick={on}>{busy ? "…" : t.turnOn}</button>}
        {st.url && !st.ok && <small className="meta">{t.other}: <code>{st.url}</code></small>}
        {err && <small className="warn">{t.failed} ({err})</small>}
      </li></ul>
    </section>
  );
}
