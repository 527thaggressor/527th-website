"use client";
import { useEffect, useState } from "react";
import type { MatrixRow, Section } from "@/lib/module-matrix";
import { useMe } from "./Zone";
import { MINE_KEY, readMine, useMatrix } from "./ModuleMatrix";

// Profile: tick the modules you own, same columns as the squadron table. Starts
// from your row in the sheet; saved on this device until the database exists.
export function ModulePicker({ sections, data, lang, saved, owned }: { sections: Section[]; data?: MatrixRow[]; lang: string; saved: string; owned: string }) {
  const me = useMe();
  const rows = useMatrix(data);
  const [have, setHave] = useState<string[] | null>(null);
  useEffect(() => {
    const local = readMine();
    if (local) return setHave(local);
    if (!rows || me === undefined) return;
    const row = me && rows.find((r) => r.modex === me.modex || r.name.toLowerCase() === me.name.toLowerCase());
    setHave(row ? row.has : []);
  }, [rows, me]);
  const list = have ?? [];
  const flip = (m: string) => {
    const n = list.includes(m) ? list.filter((x) => x !== m) : [...list, m];
    setHave(n);
    try { localStorage.setItem(MINE_KEY, JSON.stringify(n)); } catch {}
  };
  return (
    <div className="picker">
      {sections.map((g) => (
        <fieldset key={g.id}>
          <legend>{lang === "en" ? g.en : g.it} <small>{g.cols.filter((m) => list.includes(m)).length}/{g.cols.length} {owned}</small></legend>
          <div className="chips">{g.cols.map((m) => (
            <label key={m} className={list.includes(m) ? "chip on" : "chip"}><input type="checkbox" checked={list.includes(m)} onChange={() => flip(m)} />{m}</label>
          ))}</div>
        </fieldset>
      ))}
      <p className="meta">{saved}</p>
    </div>
  );
}
