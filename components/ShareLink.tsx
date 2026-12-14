"use client";
// "Condividi" (Tommy 14/12/2026): copies the file's download link through the site, to paste on
// Discord or anywhere. Whoever opens it downloads the file directly if signed in and allowed to
// see it; otherwise «Accedi con Discord» first (app/api/zone/files/download). Never a Drive or
// FTP address: the files stay inside the squadron.
import { useState } from "react";

const TX = { it: { share: "Condividi", copied: "Link copiato ✓", hint: "Copia il link per scaricare il file (chi lo apre deve essere entrato nel sito)" },
  en: { share: "Share", copied: "Link copied ✓", hint: "Copy the link to download the file (whoever opens it must be signed in to the site)" } };

export const shareUrl = (src: "drive" | "ftp", path: string) =>
  `${typeof window === "undefined" ? "" : window.location.origin}/api/zone/files/download?src=${src}&path=${encodeURIComponent(path)}`;

export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const a = document.createElement("textarea");
    a.value = text; a.style.position = "fixed"; a.style.opacity = "0";
    document.body.appendChild(a); a.select();
    const ok = document.execCommand("copy");
    a.remove();
    return ok;
  }
}

export function ShareButton({ lang, src, path, url, className = "shareb", plain }: { lang: string; src?: "drive" | "ftp"; path?: string; url?: string; className?: string; plain?: boolean }) {
  const T = TX[lang === "en" ? "en" : "it"];
  const [ok, setOk] = useState(false);
  const go = async () => {
    const link = url ?? shareUrl(src ?? "drive", path ?? "");
    if (await copyText(link)) { setOk(true); setTimeout(() => setOk(false), 1800); }
  };
  return <button type="button" className={`${className}${ok ? " ok" : ""}`} title={T.hint} onClick={go}>{ok ? T.copied : plain ? T.share : <>🔗 {T.share}</>}</button>;
}
