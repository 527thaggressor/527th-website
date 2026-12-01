"use client";
import { useEffect, useState } from "react";

// Profile: the pilot's own quote or motto (shown on the pilot page, hidden when empty).
// Saved on the site (lib/profiles.ts); until the FTP is connected, only on this device.
const KEY = "527th-motto";
export function MottoField({ label, hint, saved, save, done, local }: { label: string; hint: string; saved: string; save: string; done: string; local: string }) {
  const [v, setV] = useState("");
  const [online, setOnline] = useState<boolean | null>(null);
  const [st, setSt] = useState<"" | "busy" | "ok" | "err">("");
  useEffect(() => {
    fetch("/api/zone/profile", { cache: "no-store" }).then(async (r) => {
      if (r.ok) { setOnline(true); setV((await r.json()).motto ?? ""); }
      else { setOnline(false); try { setV(localStorage.getItem(KEY) ?? ""); } catch {} }
    }).catch(() => setOnline(false));
  }, []);
  const send = async () => {
    setSt("busy");
    const r = await fetch("/api/zone/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ motto: v }) }).catch(() => null);
    setSt(r?.ok ? "ok" : "err");
  };
  return (
    <div className="mottof">
      <label>{label}
        <input id="motto" maxLength={120} value={v} placeholder={hint}
          onChange={(e) => { setV(e.target.value); setSt(""); if (online === false) try { localStorage.setItem(KEY, e.target.value); } catch {} }} />
      </label>
      {online ? <span className="wrow"><button type="button" className="btn s" disabled={st === "busy"} onClick={send}>{save}</button>{st === "ok" && <span className="meta">{done}</span>}{st === "err" && <span className="warn">✕</span>}</span>
        : <span className="meta">{online === false ? local : saved}</span>}
    </div>
  );
}

/** Pilot page: officers and warrants change anyone's motto in place. */
export function StaffMotto({ id, motto, t }: { id: string; motto?: string; t: { edit: string; save: string; cancel: string; hint: string } }) {
  const [me, setMe] = useState<{ level: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(motto ?? "");
  const [shown, setShown] = useState(motto ?? "");
  useEffect(() => { fetch("/api/auth/me", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then(setMe).catch(() => {}); }, []);
  const staff = !!me && ["officer", "warrant"].includes(me.level) && !id.startsWith("sheet-");
  const send = async () => {
    const r = await fetch("/api/zone/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, motto: v }) }).catch(() => null);
    if (r?.ok) { setShown(v.trim()); setOpen(false); }
  };
  if (!shown && !staff) return null;
  return (
    <section className="band motto"><div className="in">
      {open
        ? <span className="ftpnew"><input autoFocus maxLength={120} value={v} placeholder={t.hint} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} /><button type="button" className="btn s" onClick={send}>{t.save}</button><button type="button" className="btn s o" onClick={() => setOpen(false)}>{t.cancel}</button></span>
        : <>{shown && <blockquote>{shown}</blockquote>}{staff && <button type="button" className="btn s o medit-m" onClick={() => setOpen(true)}>{t.edit}</button>}</>}
    </div></section>
  );
}
