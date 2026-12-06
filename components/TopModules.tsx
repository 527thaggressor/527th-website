"use client";
import { useEffect, useState } from "react";

// Profile: the 3 modules the pilot flies most, picked by hand, or "automatic"
// (from the DKS statistics, once they're connected to the site).
const abc = (a: string, b: string) => a.localeCompare(b, "it", { numeric: true, sensitivity: "base" });

export function TopModules({ options, t }: { options: string[]; t: { title: string; hint: string; auto: string; autoD: string; pick: string; save: string; done: string; off: string } }) {
  const [top, setTop] = useState<string[]>(["", "", ""]);
  const [auto, setAuto] = useState(false);
  const [online, setOnline] = useState<boolean | null>(null);
  const [st, setSt] = useState<"" | "ok" | "err">("");
  useEffect(() => {
    fetch("/api/zone/profile", { cache: "no-store" }).then(async (r) => {
      if (!r.ok) return setOnline(false);
      setOnline(true);
      const p = await r.json();
      if (p.top === "auto") setAuto(true);
      else if (Array.isArray(p.top)) setTop([0, 1, 2].map((i) => p.top[i] ?? ""));
    }).catch(() => setOnline(false));
  }, []);
  const send = async () => {
    const r = await fetch("/api/zone/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ top: auto ? "auto" : top.filter(Boolean) }) }).catch(() => null);
    setSt(r?.ok ? "ok" : "err");
  };
  return (
    <div className="topm">
      <h3>{t.title}</h3>
      <p className="meta">{t.hint}</p>
      <label className="chk"><input type="checkbox" checked={auto} onChange={(e) => { setAuto(e.target.checked); setSt(""); }} /> {t.auto}</label>
      {auto ? <p className="meta">{t.autoD}</p> : (
        <div className="topsel">{top.map((v, i) => (
          <select key={i} value={v} aria-label={`${t.pick} ${i + 1}`} onChange={(e) => { setTop((x) => x.map((y, j) => (j === i ? e.target.value : y))); setSt(""); }}>
            <option value="">{i + 1}. {t.pick}</option>
            {[...options].sort(abc).filter((o) => o === v || !top.includes(o)).map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        ))}</div>
      )}
      {online ? <span className="wrow"><button type="button" className="btn s" onClick={send}>{t.save}</button>{st === "ok" && <span className="meta">{t.done}</span>}{st === "err" && <span className="warn">✕</span>}</span> : online === false && <p className="meta">{t.off}</p>}
    </div>
  );
}
