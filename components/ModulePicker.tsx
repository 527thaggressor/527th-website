"use client";
import { useEffect, useRef, useState } from "react";
import { mapName } from "@/lib/dcs";
import type { MatrixRow, Section } from "@/lib/module-matrix";
import { useMe } from "./Zone";
import { readMine, clearMine, useMatrix } from "./ModuleMatrix";

type DbT = ReturnType<typeof import("@/lib/zone").zt>["db"];

// Profile: tick the modules you own, same columns as the squadron table. Saved in
// the database at every tick. Officers and warrants use it from the admin panel
// for another member (who = their Discord id).
const abc = (a: string, b: string) => a.localeCompare(b, "it", { numeric: true, sensitivity: "base" });

export function ModulePicker({ sections, data, lang, t, owned, who, onSaved }: { sections: Section[]; data?: MatrixRow[]; lang: string; t: DbT; owned: string; who?: { id: string; name: string }; onSaved?: (list: string[]) => void }) {
  const me = useMe();
  const rows = useMatrix(data);
  const [have, setHave] = useState<string[] | null>(null);
  const [state, setState] = useState<"" | "busy" | "ok" | "err">("");
  const target = who?.id ?? me?.id;
  const seq = useRef(0);
  const save = async (list: string[]) => {
    if (data) return;   // static preview: nothing to save to
    const n = ++seq.current;
    setState("busy");
    try {
      const r = await fetch("/api/zone/modules", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: target, modules: list, name: who?.name }) });
      if (n === seq.current) setState(r.ok ? "ok" : "err");
      if (r.ok) onSaved?.(list);
      return r.ok;
    } catch { if (n === seq.current) setState("err"); return false; }
  };
  useEffect(() => {
    if (!rows || me === undefined || !target) return;
    const row = rows.find((r) => r.id === target) ?? (!who && me ? rows.find((r) => !r.id && (r.modex === me.modex || r.name.toLowerCase() === me.name.toLowerCase())) : undefined);
    // Ticks kept on this device before the database: sent once, then forgotten.
    const local = who ? null : readMine();
    if (!row && local?.length) { setHave(local); save(local).then((ok) => ok && clearMine()); return; }
    setHave(row ? row.has : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, me, target]);
  if (rows === null) return <p className="warn">{t.noDb}</p>;
  const list = have ?? [];
  const flip = (m: string) => {
    const n = list.includes(m) ? list.filter((x) => x !== m) : [...list, m];
    setHave(n);
    save(n);
  };
  return (
    <div className="picker">
      {sections.map((g) => (
        <fieldset key={g.id}>
          <legend>{lang === "en" ? g.en : g.it} <small>{g.cols.filter((m) => list.includes(m)).length}/{g.cols.length} {owned}</small></legend>
          <div className="chips">{[...g.cols].sort(abc).map((m) => (
            <label key={m} className={list.includes(m) ? "chip on" : "chip"}><input type="checkbox" checked={list.includes(m)} disabled={have === null} onChange={() => flip(m)} />{mapName(m, lang)}</label>
          ))}</div>
        </fieldset>
      ))}
      <p className={state === "err" ? "warn" : "meta"} aria-live="polite">{state === "busy" ? t.saving : state === "err" ? t.saveErr : t.saved}</p>
    </div>
  );
}
