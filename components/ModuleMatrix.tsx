"use client";
import { Fragment, useEffect, useState } from "react";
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

export function ModuleMatrix({ sections, groups, data, avatars, lang, t }: { sections: Section[]; groups: string[][]; data?: MatrixRow[]; avatars: Record<string, string>; lang: string; t: { pilot: string; total: string; perModule: string; owned: string; db: { noDb: string; editFor: string; pickNone: string } } }) {
  const me = useMe();
  const loaded = useMatrix(data);
  const [edits, setEdits] = useState<Record<string, string[]>>({});
  const [who, setWho] = useState("");
  const staff = !!me && STAFF.includes(me.level) && !data;
  const rows = loaded?.map((r) => (r.id && edits[r.id] ? { ...r, has: edits[r.id] } : r));
  if (loaded === undefined) return <p className="meta">…</p>;
  if (!rows) return <p className="warn">{t.db.noDb}</p>;
  const editing = rows.find((r) => r.id === who);
  const isMe = (r: MatrixRow) => !!me && (r.id ? r.id === me.id : r.modex === me.modex || r.name.toLowerCase() === me.name.toLowerCase());
  const n = rows.length;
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
      {groups.map((ids) => {
        const secs = ids.map((id) => sections.find((s) => s.id === id)!).filter(Boolean);
        const cols = secs.flatMap((s) => s.cols);
        return (
          <div className="mx-wrap" key={ids.join()}>
            <table className="mx">
              <thead>
                <tr className="g">
                  <th rowSpan={2} className="p">{t.pilot}</th>
                  <th rowSpan={2} className="tot"><span>{t.total}</span></th>
                  {secs.map((s) => <th key={s.id} colSpan={s.cols.length + 1} className="sec">{lang === "en" ? s.en : s.it}</th>)}
                </tr>
                <tr className="c">
                  {secs.map((s) => (
                    <Fragment key={s.id}>
                      <th className="st"><span>Tot</span></th>
                      {s.cols.map((c) => <th key={c}><span>{c}</span></th>)}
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
                    <td className="tot">{cols.filter((c) => r.has.includes(c)).length}</td>
                    {secs.map((s) => (
                      <Fragment key={s.id}>
                        <td className="st">{s.cols.filter((c) => r.has.includes(c)).length}</td>
                        {s.cols.map((c) => <td key={c} className={r.has.includes(c) ? "y" : undefined}>{r.has.includes(c) ? "●" : ""}</td>)}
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
                      <td className="st" />
                      {s.cols.map((c) => { const k = rows.filter((r) => r.has.includes(c)).length; return <td key={c} className={k ? "k" : "k z"}>{k}<small>/{n}</small></td>; })}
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
