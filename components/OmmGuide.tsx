import { OMM_REPOS, OMM_URL } from "@/lib/hangar";
import { CopyButton } from "./CopyButton";

type T = ReturnType<typeof import("@/lib/zone").zt>["omm"];
// Two short guides in the Hangar (members and cadets): set up Open Mod Manager,
// then add the 527th repositories. Steps follow the JATF manual, 4.5.
export function OmmGuide({ t }: { t: T }) {
  return (
    <div className="omm">
      <details>
        <summary>{t.g1}</summary>
        <p className="meta">{t.g1D}</p>
        <ol>{t.s1.map((s, i) => <li key={i}>{s}</li>)}</ol>
        <p><a className="btn s" href={OMM_URL} target="_blank" rel="noreferrer">{t.dl}</a></p>
      </details>
      <details>
        <summary>{t.g2}</summary>
        <p className="meta">{t.g2D}</p>
        <ol>{t.s2.map((s, i) => <li key={i}>{s}</li>)}</ol>
        <table className="admtbl ommt">
          <thead><tr><th>URL</th><th>{t.name}</th><th>{t.where}</th></tr></thead>
          <tbody>{OMM_REPOS.map((r) => (
            <tr key={r.name}><td><code>{r.url}</code> <CopyButton text={r.url} label={t.copy} done={t.copied} /></td><td><code>{r.name}</code> <CopyButton text={r.name} label={t.copy} done={t.copied} /></td><td>{t[r.where]}</td></tr>
          ))}</tbody>
        </table>
        <p className="meta">{t.after}</p>
      </details>
    </div>
  );
}
