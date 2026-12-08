"use client";
import { Fragment, useEffect, useState } from "react";
import { mapName } from "@/lib/dcs";
import type { MatrixRow, Section } from "@/lib/module-matrix";
import { useMe } from "./Zone";
import { ModulePicker } from "./ModulePicker";
import { STAFF } from "@/lib/hangar";

// The squadron's module table, like the sheet: one row per pilot, one column
// per module grouped by type, totals per pilot and per module. Read from the
// database: what anyone ticks in their profile shows here for everyone.
// Ticks saved on the device before the database (sent once from the profile).
const MINE_KEY = "527th_modules";
export function readMine(): string[] | null {
  try { const v = localStorage.getItem(MINE_KEY); return v ? JSON.parse(v) : null; } catch { return null; }
}
export function clearMine() { try { localStorage.removeItem(MINE_KEY); } catch {} }

/** The table: undefined while loading, null if the database doesn't answer. */
export function useMatrix(preset?: MatrixRow[]) {
  const [rows, setRows] = useState<MatrixRow[] | null | undefined>(preset);
  useEffect(() => {
    if (preset) return;
    fetch("/api/zone/modules", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then(setRows).catch(() => setRows(null));
  }, [preset]);
  return rows;
}

type MfT = { search: string; mods: string; add: string; all: string; any: string; showAll: string; hideEmpty: string; reset: string; remove: string; resAll: string; resAny: string; resQ: string; none: string; pickCol: string };
type Filter = { q: string; picks: string[]; mode: "all" | "any"; showAll: boolean; hideEmpty: boolean };
const EMPTY: Filter = { q: "", picks: [], mode: "all", showAll: false, hideEmpty: false };

/** The filter, kept in the address (?m=F-16C,Su-27&modo=uno&tutte=1&vuoti=1&q=…) so it can be shared. */
function useFilter(known: string[]) {
  const [f, setF] = useState<Filter>(EMPTY);
  useEffect(() => {
    const u = new URLSearchParams(location.search);
    // An old or mistyped link drops the module names that don't exist.
    setF({ q: u.get("q") ?? "", picks: (u.get("m") ?? "").split(",").filter((c) => known.includes(c)), mode: u.get("modo") === "uno" ? "any" : "all", showAll: u.get("tutte") === "1", hideEmpty: u.get("vuoti") === "1" });
  }, []);
  const save = (n: Filter) => {
    setF(n);
    const u = new URLSearchParams();
    if (n.q) u.set("q", n.q);
    if (n.picks.length) u.set("m", n.picks.join(","));
    if (n.mode === "any") u.set("modo", "uno");
    if (n.showAll) u.set("tutte", "1");
    if (n.hideEmpty) u.set("vuoti", "1");
    history.replaceState(null, "", `${location.pathname}${u.size ? `?${u}` : ""}${location.hash}`);
  };
  return {
    ...f,
    set: (p: Partial<Filter>) => save({ ...f, ...p }),
    toggle: (c: string) => save({ ...f, picks: f.picks.includes(c) ? f.picks.filter((x) => x !== c) : [...f.picks, c] }),
    reset: () => save(EMPTY),
  };
}

export function ModuleMatrix({ sections, groups, data, avatars, lang, t }: { sections: Section[]; groups: string[][]; data?: MatrixRow[]; avatars: Record<string, string>; lang: string; t: { pilot: string; total: string; perModule: string; owned: string; mf: MfT; db: { noDb: string; editFor: string; pickNone: string } } }) {
  const me = useMe();
  const loaded = useMatrix(data);
  const [edits, setEdits] = useState<Record<string, string[]>>({});
  const [who, setWho] = useState("");
  const staff = !!me && STAFF.includes(me.level) && !data;
  const f = useFilter(sections.flatMap((s) => s.cols));
  const all = loaded?.map((r) => (r.id && edits[r.id] ? { ...r, has: edits[r.id] } : r));
  if (loaded === undefined) return <p className="meta">…</p>;
  if (!all) return <p className="warn">{t.db.noDb}</p>;
  // Filter (Tommy, 6/12/2026): pilot search, chosen modules (all of them or at least
  // one), by default only the chosen columns, optionally without the empty ones.
  const q = f.q.trim().toLowerCase();
  const narrow = !!f.picks.length && !f.showAll;
  const rows = all.filter((r) => (!q || `${r.modex} ${r.name}`.toLowerCase().includes(q))
    && (!f.picks.length || (f.mode === "any" ? f.picks.some((c) => r.has.includes(c)) : f.picks.every((c) => r.has.includes(c)))));
  const owned = new Set(all.flatMap((r) => r.has));
  const keep = (c: string) => (!f.picks.length || f.showAll || f.picks.includes(c)) && (!f.hideEmpty || owned.has(c) || f.picks.includes(c));
  const shown = sections.map((s) => ({ ...s, cols: s.cols.filter(keep) })).filter((s) => s.cols.length);
  // Only the chosen columns: one table, side by side, wherever they are in the full one.
  const tables = f.picks.length && !f.showAll ? [shown.map((s) => s.id)] : groups.map((ids) => ids.filter((id) => shown.some((s) => s.id === id))).filter((ids) => ids.length);
  const filtering = !!(q || f.picks.length);
  const res = (f.picks.length ? (f.mode === "any" ? t.mf.resAny : t.mf.resAll) : t.mf.resQ).replace("{k}", String(rows.length)).replace("{n}", String(all.length)).replace("{list}", f.picks.join(", "));
  const allCols = sections.flatMap((s) => s.cols);
  const editing = rows.find((r) => r.id === who);
  const isMe = (r: MatrixRow) => !!me && (r.id ? r.id === me.id : r.modex === me.modex || r.name.toLowerCase() === me.name.toLowerCase());
  const n = all.length;
  // One table per group of sections, so each fits the page without scrolling sideways.
  return (
    <>
      {staff && (
        // Officers and warrants change anyone's modules from here (Tommy, 2/12/2026).
        <div className="mxedit">
          <label>{t.db.editFor} <select value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">{t.db.pickNone}</option>
            {rows.filter((r) => r.id).map((r) => <option key={r.id} value={r.id}>{r.modex ? `${r.modex} ` : ""}{r.name}</option>)}
          </select></label>
          {editing && <ModulePicker key={editing.id} sections={sections} data={undefined} lang={lang} t={t.db as never} owned={t.owned} who={{ id: editing.id!, name: editing.name }} onSaved={(list) => setEdits((x) => ({ ...x, [editing.id!]: list }))} />}
        </div>
      )}
      <div className="mfbar">
        <input type="search" placeholder={t.mf.search} value={f.q} onChange={(e) => f.set({ q: e.target.value })} />
        <span className="lbl">{t.mf.mods}</span>
        {f.picks.map((c) => <button type="button" key={c} className="chip" title={t.mf.remove} onClick={() => f.toggle(c)}>{mapName(c, lang)} <i aria-hidden>×</i></button>)}
        <select value="" onChange={(e) => e.target.value && f.toggle(e.target.value)} aria-label={t.mf.add}>
          <option value="">{t.mf.add}</option>
          {sections.map((s) => <optgroup key={s.id} label={lang === "en" ? s.en : s.it}>{s.cols.filter((c) => !f.picks.includes(c)).map((c) => <option key={c} value={c}>{mapName(c, lang)}</option>)}</optgroup>)}
        </select>
        <span className="seg" role="group">
          <button type="button" className={f.mode === "all" ? "on" : ""} aria-pressed={f.mode === "all"} onClick={() => f.set({ mode: "all" })}>{t.mf.all}</button>
          <button type="button" className={f.mode === "any" ? "on" : ""} aria-pressed={f.mode === "any"} onClick={() => f.set({ mode: "any" })}>{t.mf.any}</button>
        </span>
        <label className="chk"><input type="checkbox" checked={f.showAll} onChange={(e) => f.set({ showAll: e.target.checked })} /> {t.mf.showAll}</label>
        <label className="chk"><input type="checkbox" checked={f.hideEmpty} onChange={(e) => f.set({ hideEmpty: e.target.checked })} /> {t.mf.hideEmpty}</label>
        {(filtering || f.showAll || f.hideEmpty) && <button type="button" className="reset" onClick={f.reset}>{t.mf.reset}</button>}
      </div>
      {filtering && <p className="mfres">{rows.length ? res : t.mf.none}</p>}
      {tables.map((ids) => {
        const secs = ids.map((id) => shown.find((s) => s.id === id)!).filter(Boolean);
        return (
          <div className={narrow ? "mx-wrap narrow" : "mx-wrap"} key={ids.join()}>
            <table className={narrow ? "mx narrow" : "mx"}>
              <thead>
                <tr className="g">
                  <th rowSpan={2} className="p">{t.pilot}</th>
                  <th rowSpan={2} className="tot"><span>{t.total}</span></th>
                  {secs.map((s) => <th key={s.id} colSpan={s.cols.length + (narrow ? 0 : 1)} className="sec">{lang === "en" ? s.en : s.it}</th>)}
                </tr>
                <tr className="c">
                  {secs.map((s) => (
                    <Fragment key={s.id}>
                      {!narrow && <th className="st"><span>Tot</span></th>}
                      {s.cols.map((c) => <th key={c} className={f.picks.includes(c) ? "pick" : undefined} title={t.mf.pickCol} onClick={() => f.toggle(c)}><span>{mapName(c, lang)}</span></th>)}
                    </Fragment>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.modex + r.name} className={isMe(r) ? "mine" : undefined}>
                    <th className="p">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {avatars[r.modex] ? <img src={avatars[r.modex]} alt="" loading="lazy" /> : <b className="noav">{r.name[0]}</b>}
                      <i>{r.modex}</i> {r.name}
                    </th>
                    <td className="tot">{allCols.filter((c) => r.has.includes(c)).length}</td>
                    {secs.map((s) => (
                      <Fragment key={s.id}>
                        {!narrow && <td className="st">{(sections.find((x) => x.id === s.id)?.cols ?? s.cols).filter((c) => r.has.includes(c)).length}</td>}
                        {s.cols.map((c) => <td key={c} className={[r.has.includes(c) && "y", f.picks.includes(c) && "pick"].filter(Boolean).join(" ") || undefined}>{r.has.includes(c) ? "●" : ""}</td>)}
                      </Fragment>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th className="p">{t.perModule}</th>
                  <td className="tot" />
                  {secs.map((s) => (
                    <Fragment key={s.id}>
                      {!narrow && <td className="st" />}
                      {s.cols.map((c) => { const k = all.filter((r) => r.has.includes(c)).length; return <td key={c} className={k ? "k" : "k z"}>{k}<small>/{n}</small></td>; })}
                    </Fragment>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        );
      })}
    </>
  );
}
