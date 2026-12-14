"use client";
// Showcase (Tommy 14/12/2026): someone shown the whole site, e.g. another group. They read
// everything as an officer; the server makes every change with their real Discord level, and
// what that level can't do is refused. Here the refusals are answered "ok" without anything
// changing, so the site looks and behaves the same, and the red box in the bottom-left corner
// lights up to say the click was only for show.
import { useEffect, useState } from "react";
import { useMe } from "./Zone";

const NAMES: Record<string, Record<string, string>> = {
  it: { officer: "Officer", warrant: "Warrant Officer", aggressor: "Aggressor", cadet: "Cadetto", guest: "Guest", none: "nessun ruolo" },
  en: { officer: "Officer", warrant: "Warrant Officer", aggressor: "Aggressor", cadet: "Cadet", guest: "Guest", none: "no role" },
};
let installed = false;
const flashers = new Set<() => void>();

function install() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const orig = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.href);
    const res = await orig(input, init);
    if (method === "GET" || method === "HEAD" || url.origin !== location.origin || !url.pathname.startsWith("/api/") || url.pathname.startsWith("/api/auth/")) return res;
    if (res.status !== 401 && res.status !== 403) return res;
    flashers.forEach((f) => f());
    return new Response(JSON.stringify({ ok: true, showcase: true }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
}

export function ShowcaseBox({ lang }: { lang: string }) {
  const me = useMe();
  const [flash, setFlash] = useState(false);
  const on = !!me?.showcase;
  useEffect(() => {
    if (!on) return;
    install();
    let t: ReturnType<typeof setTimeout> | undefined;
    const f = () => { setFlash(true); clearTimeout(t); t = setTimeout(() => setFlash(false), 3500); };
    flashers.add(f);
    return () => { flashers.delete(f); clearTimeout(t); };
  }, [on]);
  if (!on || !me) return null;
  const en = lang === "en", role = (NAMES[en ? "en" : "it"])[me.showcase!] ?? me.showcase;
  return (
    <div className={flash ? "showbox flash" : "showbox"} role="status" aria-live="polite">
      <b>⚠ {en ? "Showcase mode" : "Modalità showcase"}</b>
      <span>{flash
        ? (en ? "Only for show: this action changed nothing on the site." : "Solo per mostrare: questa azione non ha cambiato niente sul sito.")
        : (en ? `You see the site as an officer. What isn't part of your Discord role (${role}) has no effect.` : `Vedi il sito come un officer. Quello che non è del tuo ruolo Discord (${role}) non ha effetto.`)}</span>
    </div>
  );
}
