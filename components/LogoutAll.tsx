"use client";
import { useEffect, useState } from "react";
import { useMe } from "./Zone";

const T = {
  it: { h: "Sicurezza", d: "Disconnette tutti i membri collegati al sito, te compreso: ognuno dovrà rifare l'accesso con Discord. Da usare se un account viene compromesso.", b: "Disconnetti tutti", q: "Confermi? Tutti i membri verranno disconnessi.", y: "Sì, disconnetti tutti", n: "Annulla", ok: "Fatto: tutte le sessioni sono chiuse.", err: "Non riuscito, riprova.", off: "Da configurare su Vercel (EDGE_CONFIG e VERCEL_API_TOKEN)." },
  en: { h: "Security", d: "Signs out every member signed in to the site, you included: everyone will sign in again with Discord. Use it if an account is compromised.", b: "Sign everybody out", q: "Are you sure? Every member will be signed out.", y: "Yes, sign everybody out", n: "Cancel", ok: "Done: every session is closed.", err: "It did not work, try again.", off: "Needs setting up on Vercel (EDGE_CONFIG and VERCEL_API_TOKEN)." },
};

// Officers only (Tommy, 1/12/2026): one button, then a confirmation step.
export function LogoutAll({ lang }: { lang: "it" | "en" }) {
  const t = T[lang];
  const me = useMe();
  const officer = me?.level === "officer";
  const [ready, setReady] = useState<boolean | null>(null);
  const [step, setStep] = useState<"idle" | "ask" | "busy" | "ok" | "err">("idle");
  useEffect(() => {
    if (!officer) return;
    fetch("/api/zone/logout-all", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { ready: false })).then((j) => setReady(!!j.ready)).catch(() => setReady(false));
  }, [officer]);
  if (!officer) return null;
  const go = async () => {
    setStep("busy");
    const r = await fetch("/api/zone/logout-all", { method: "POST" }).catch(() => null);
    setStep(r?.ok ? "ok" : "err");
    if (r?.ok) window.setTimeout(() => { window.location.href = `/${lang}`; }, 1500);
  };
  return (
    <div className="lgall">
      <h3>{t.h}</h3>
      <p className="meta">{t.d}</p>
      {ready === false && <p className="meta">{t.off}</p>}
      {step === "idle" && <button className="btn s danger" disabled={!ready} onClick={() => setStep("ask")}>{t.b}</button>}
      {step === "ask" && (
        <div className="ask"><b>{t.q}</b><button className="btn s danger" onClick={go}>{t.y}</button><button className="btn s o" onClick={() => setStep("idle")}>{t.n}</button></div>
      )}
      {step === "busy" && <p className="meta">…</p>}
      {step === "ok" && <p>{t.ok}</p>}
      {step === "err" && <p>{t.err} <button className="btn s o" onClick={() => setStep("idle")}>{t.n}</button></p>}
    </div>
  );
}
