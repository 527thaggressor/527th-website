"use client";
import Link from "next/link";
import { useEffect, useRef, useState, createContext, useContext } from "react";

export type Me = { id: string; name: string; modex?: string; avatar?: string; level: string; ref?: boolean; showcase?: string } | null;
type Txt = { group?: string; newEv: string; zone: string; profile: string; modules: string; admin: string; events: string; debriefs: string; greenie?: string; hangar: string; pubs?: string; plancia: string; menuD: Record<string, string>; loginT: string; loginD: string; login: string; logout: string; close: string; locked: string };

// Who is signed in, from /api/auth/me (null when signed out or offline).
// Re-read when the tab comes back into view, so signing in (or out) in one tab
// carries over to the others without asking again.
let meP: Promise<Me> | null = null;
const subs = new Set<(m: Me) => void>();
const fetchMe = (): Promise<Me> => fetch("/api/auth/me", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
export const loadMe = (fresh = false) => {
  if (fresh || !meP) { meP = fetchMe(); meP.then((m) => subs.forEach((f) => f(m))); }
  return meP;
};
if (typeof window !== "undefined") {
  const again = () => { if (document.visibilityState === "visible") loadMe(true); };
  document.addEventListener("visibilitychange", again);
  window.addEventListener("focus", again);
}
export function useMe() {
  const [me, setMe] = useState<Me | undefined>(undefined);
  useEffect(() => { subs.add(setMe); loadMe().then(setMe); return () => { subs.delete(setMe); }; }, []);
  return me;
}

const LoginCtx = createContext<(next?: string) => void>(() => {});

// Square sign-in window inside the site; the button goes to Discord.
function LoginDialog({ t, open, next, onClose, lang }: { t: Txt; open: boolean; next: string; onClose: () => void; lang: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (open) dlg.current?.showModal(); else dlg.current?.close(); }, [open]);
  return (
    <dialog ref={dlg} className="login" onClose={onClose} onClick={(e) => { if (e.target === dlg.current) onClose(); }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/img/patch.webp" alt="" width={84} height={96} />
      <h2 className="disp">{t.loginT}</h2>
      <p>{t.loginD}</p>
      <a className="btn discord" href={`/api/auth/login?next=${encodeURIComponent(next)}`}>{t.login}</a>
      <small className="lnote">{lang === "en" ? "Signing in, the site gets your name, avatar and roles from Discord. " : "Accedendo, il sito riceve da Discord nome, avatar e ruoli. "}<Link href={`/${lang}/privacy`} onClick={onClose}>{lang === "en" ? "Privacy notice" : "Informativa privacy"}</Link></small>
      <button className="x" onClick={onClose} aria-label={t.close}>×</button>
    </dialog>
  );
}

/** One entry of a drop-down menu: name, and a short line under it (Tommy 8/12/2026). */
export const MenuItem = ({ href, name, desc, staff, onClick }: { href: string; name: string; desc: string; staff?: boolean; onClick?: (e: React.MouseEvent) => void }) => (
  <Link href={href} onClick={onClick} className={staff ? "staff" : undefined}><b>{name}</b><i>{desc}</i></Link>
);

/** "Flight Ops" menu: Nuovo evento first (officers and warrants), then Operazioni and Intel. */
export function FlightOpsMenu({ lang, label, items, newEv }: { lang: string; label: string; items: { href: string; name: string; desc: string }[]; newEv: { name: string; desc: string } }) {
  const me = useMe();
  const staff = !!me && ["officer", "warrant"].includes(me.level);
  return (
    <div className="navdd">
      <Link href={`/${lang}/operazioni`} className="ndbtn">{label} <span aria-hidden>▾</span></Link>
      <div className="dd dsc">
        {(staff || !!me?.ref) && <MenuItem href={`/${lang}/zona/nuovo-evento`} name={`+ ${newEv.name}`} desc={newEv.desc} staff />}
        {items.map((i) => <MenuItem key={i.href} {...i} />)}
      </div>
    </div>
  );
}

/** "Zona Aggressors" menu with its drop-down, plus the sign-in button / avatar. */
export function ZoneMenu({ lang, t }: { lang: string; t: Txt }) {
  const me = useMe();
  const [open, setOpen] = useState<string | null>(null);
  const items: [string, string][] = [["plancia", t.plancia], ["profilo", t.profile], ["moduli", t.modules], ["eventi", t.events], ["debrief", t.debriefs], ...(t.greenie ? [["greenie", t.greenie] as [string, string]] : []), ["hangar", t.hangar], ...(t.pubs ? [["pubblicazioni", t.pubs] as [string, string]] : [])];
  // Signed out here? Check once more (another tab may have signed in) before asking.
  const go = (e: React.MouseEvent, href: string) => {
    if (me) return;
    e.preventDefault();
    loadMe(true).then((m) => { if (m) window.location.href = href; else setOpen(href); });
  };
  return (
    <LoginCtx.Provider value={(n) => setOpen(n ?? `/${lang}`)}>
      <div className="zone">
        <button className="zbtn" aria-haspopup="true">{t.zone} <span aria-hidden>▾</span></button>
        <div className="dd dsc">
          {items.map(([p, label]) => <MenuItem key={p} href={`/${lang}/zona/${p}`} name={label} desc={t.menuD[p === "pubblicazioni" ? "pubs" : p]} onClick={(e) => go(e, `/${lang}/zona/${p}`)} />)}
          {me?.ref && t.group && <MenuItem href={`/${lang}/zona/gruppo`} name={t.group} desc={t.menuD.gruppo} staff />}
          {!!me && ["officer", "warrant"].includes(me.level) && <MenuItem href={`/${lang}/zona/admin`} name={t.admin} desc={t.menuD.admin} staff />}
        </div>
      </div>
      {me
        ? <span className="meuser">
            {/* The avatar opens the profile; signing out has its own button (Tommy, 1/12/2026). */}
            <Link href={`/${lang}/zona/profilo`} title={t.profile}>{me.avatar ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={me.avatar} alt="" /> : me.name[0]}<span>{me.name}</span></Link>
            <a className="out" href="/api/auth/logout" title={t.logout} aria-label={t.logout}>⏻</a>
          </span>
        : <button className="btn s" onClick={() => setOpen(`/${lang}/zona/profilo`)}>{t.login}</button>}
      <LoginDialog t={t} lang={lang} open={open !== null} next={open ?? "/"} onClose={() => setOpen(null)} />
    </LoginCtx.Provider>
  );
}

/** Members' pages: the content shows only to signed-in squadron members. */
export function MembersOnly({ t, next, guests = false, children }: { t: Txt; next: string; guests?: boolean; children: React.ReactNode }) {
  const signed = useMe();
  // Allied guests (Alleati, Flying Donkeys, 10° Stormo) only get the event pages.
  const me = signed && signed.level === "guest" && !guests ? null : signed;
  return (
    <>
      <div className="locked" hidden={!!me}>
        <p>{me === undefined ? "…" : t.locked}</p>
        {me === null && <a className="btn discord" href={`/api/auth/login?next=${encodeURIComponent(next)}`}>{t.login}</a>}
      </div>
      <div className="members" hidden={!me}>{children}</div>
    </>
  );
}
export const useLogin = () => useContext(LoginCtx);
