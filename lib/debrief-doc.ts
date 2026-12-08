// The debriefs as documents on the 527's Google Drive (design of 8/12/2026, thread
// "Progettare il debrief su Drive"): one Google Doc per flight in
// Hangar/Operazioni/<event>/Debrief, named "<Flight> - <author>", and a summary of the
// mission. The site's database stays the original: Drive is the archive to read,
// print or pass on. Never on Drive: the vote and comment to the editor and the
// negative Bravo Zulu (the Hangar folder is open to every Aggressor).
import type { Debrief, BravoZulu, Intel, Outcome } from "./debrief.ts";
import { eventFolder } from "./ops.ts";

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const nl = (s: string) => esc(s).replace(/\r?\n/g, "<br>");

export type DocEvent = { id: string; title: string; date: string; campaign?: { name: string; day: number } };
export type DocFlight = { coal?: string; pilots: string[] };
export type DocFile = { name: string; url?: string; where: "drive" | "site" };

/** Folder of the debriefs of an event, under the Hangar folder: same name as the event's Hangar folder (Tommy 6/12). */
export const debriefPath = (ev: Pick<DocEvent, "title" | "campaign">) => [...eventFolder(ev.title, ev.campaign).split("/"), "Debrief"];
/** Name of a flight's document: "Viper 1 - ienatom". */
export const docName = (d: Pick<Debrief, "label" | "byName">) => `${d.label} - ${d.byName}`.replace(/[\\/]/g, "-").slice(0, 120);
export const summaryName = (ev: Pick<DocEvent, "title" | "campaign">) => `Riepilogo ${ev.campaign ? `Day ${ev.campaign.day}` : ev.title}`.replace(/[\\/]/g, "-").slice(0, 120);

export const OUTCOME: Record<Outcome, [string, string]> = { success: ["RAGGIUNTO", "#1e7a45"], partial: ["PARZIALE", "#8a5a00"], fail: ["NON RAGGIUNTO", "#b3101f"] };
const COAL: Record<string, string> = { blue: "BLU", red: "ROSSA" };

const when = (iso: string) => {
  const d = new Date(iso);
  const rome = d.toLocaleString("it-IT", { timeZone: "Europe/Rome", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const z = d.toISOString().slice(11, 16).replace(":", "");
  return `${rome} (Roma) · ${z}Z`;
};
const stamp = (iso: string) => new Date(iso).toLocaleString("it-IT", { timeZone: "Europe/Rome", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });

// Google Docs keeps tables, bold, colours and headings from HTML; not CSS classes or flex.
const H = (t: string) => `<h2 style="font-family:Arial;font-size:13pt;color:#b3101f;text-transform:uppercase;letter-spacing:1px;border-bottom:1px solid #dddddd;margin:16pt 0 4pt">${esc(t)}</h2>`;
const TD = "border:1px solid #dddddd;padding:4pt 6pt;vertical-align:top";
const table = (head: string[], rows: string[][]) => `<table style="border-collapse:collapse;width:100%">${head.length ? `<tr>${head.map((h) => `<th style="${TD};background:#f3f3f5;text-align:left">${esc(h)}</th>`).join("")}</tr>` : ""}${rows.map((r) => `<tr>${r.map((c, i) => `<td style="${TD}${!head.length && i === 0 ? ";background:#f8f8fa;color:#555555;width:28%" : ""}">${c}</td>`).join("")}</tr>`).join("")}</table>`;
const pill = (text: string, color: string) => `<b style="color:${color}">${esc(text)}</b>`;
const coords = (i: Intel) => (i.lat != null && i.lon != null ? `${i.lat.toFixed(4)}, ${i.lon.toFixed(4)}${i.alt != null ? ` · ${i.alt} ft` : ""}${i.approx ? " (circa)" : ""}` : "—");
const STATE: Record<string, string> = { active: "attivo", unconfirmed: "da confermare", destroyed: "distrutto" };

function header(ev: DocEvent, kicker: string, title: string) {
  return `<p style="font-family:Arial;font-size:9pt;letter-spacing:2px;color:#b3101f"><b>527TH AGGRESSOR SQUADRON · ${esc(kicker)}</b></p>
<h1 style="font-family:Arial;font-size:20pt;margin:0">${esc(title)}</h1>
<p style="color:#555555;margin:2pt 0 10pt">${esc(when(ev.date))}</p>`;
}
function footer(ev: DocEvent, site: string) {
  return `<p style="color:#888888;font-size:8pt;border-top:1px solid #dddddd;margin-top:18pt;padding-top:4pt">Copia generata dal sito 527th.it il ${esc(stamp(new Date().toISOString()))}. Originale e Intel aggiornata: <a href="${esc(site)}/it/operazioni/${esc(ev.id)}#debrief">${esc(site.replace(/^https?:\/\//, ""))}/it/operazioni/${esc(ev.id)}</a>. Non modificare qui: le correzioni si fanno sul sito e il documento viene riscritto.</p>`;
}

function flightBody(d: Debrief, f: DocFlight, at: string, bz: BravoZulu[], intel: Intel[], files: DocFile[]) {
  const [ot, oc] = OUTCOME[d.outcome] ?? OUTCOME.partial;
  const pos = bz.filter((z) => z.kind === "pos" && z.flight === d.flight);
  return `${table([], [
    ["Volo", `${esc(d.label)} · ${esc(d.aircraft)} · ${esc(d.task)}${d.taskOrig && d.taskOrig !== d.task ? ` (nell'evento: ${esc(d.taskOrig)})` : ""}${f.coal ? ` · ${pill(COAL[f.coal] ?? f.coal, f.coal === "red" ? "#b3101f" : "#1d4fb8")}` : ""}`],
    ["Piloti", f.pilots.length ? esc(f.pilots.join(", ")) : "—"],
    ["Compilato da", `${esc(d.byName)} · ${esc(stamp(at))}`],
    ["Esito", `${pill(ot, oc)}${d.outcomeNote ? ` ${nl(d.outcomeNote)}` : ""}`],
  ])}
${H("Statistiche del volo")}
${table(["Kill aria-aria", "Bersagli a terra", "Aerei persi", "Eiezioni"], [[String(d.stats.aa), String(d.stats.ag), String(d.stats.losses), String(d.stats.ejections)]])}
<p style="color:#777777;font-size:8pt">${d.stats.fromTacview ? "Dal Tacview ufficiale" : "Scritte dal pilota"}</p>
${H("Ricostruzione")}<p>${nl(d.recon)}</p>
${d.points.length ? `${H("Punti chiave")}${table(["Cosa è successo", "Causa", "Correzione"], d.points.map((p) => [nl(p.effect), nl(p.cause), nl(p.fix)]))}` : ""}
${pos.length ? `${H("Bravo Zulu")}${pos.map((z) => `<p>▲ <b>${esc(z.toName)}</b>${z.reason ? ` — ${esc(z.reason)}` : ""}</p>`).join("")}` : ""}
${intel.length ? `${H("Intel segnalata")}${table(["Tipo", "Cosa", "Coordinate", "Stato"], intel.map((i) => [esc(i.type), esc(i.what) + (i.desc ? `<br><span style="color:#666666">${nl(i.desc)}</span>` : ""), coords(i), STATE[i.state] ?? i.state]))}` : ""}
${files.length ? `${H("Allegati")}<p>${files.map((x) => `📎 ${x.url ? `<a href="${esc(x.url)}">${esc(x.name)}</a>` : esc(x.name)}${x.where === "drive" ? " (in Allegati)" : " (sul sito)"}`).join("<br>")}</p>` : ""}`;
}

/** One flight's debrief as a document. Intel: the ones written in this debrief. */
export function debriefHtml(p: { ev: DocEvent; d: Debrief; at: string; flight: DocFlight; bz: BravoZulu[]; intel: Intel[]; files: DocFile[]; site: string }) {
  const { ev, d } = p;
  return `<html><head><meta charset="utf-8"></head><body style="font-family:Arial;font-size:10.5pt;color:#1d1d1f">
${header(ev, "DEBRIEF DI VOLO", `${d.label} · ${ev.title}`)}
${flightBody(d, p.flight, p.at, p.bz, p.intel, p.files)}
${footer(ev, p.site)}
</body></html>`;
}

/** The whole mission in one document: every debrief, the Intel, the positive Bravo Zulu, who was there. */
export function summaryHtml(p: { ev: DocEvent; debriefs: { d: Debrief; at: string; flight: DocFlight; files: DocFile[] }[]; missing: string[]; bz: BravoZulu[]; intel: Intel[]; present?: string[]; site: string }) {
  const { ev } = p;
  const pos = p.bz.filter((z) => z.kind === "pos");
  const count = (k: Outcome) => p.debriefs.filter((x) => x.d.outcome === k).length;
  return `<html><head><meta charset="utf-8"></head><body style="font-family:Arial;font-size:10.5pt;color:#1d1d1f">
${header(ev, "RIEPILOGO DELLA MISSIONE", ev.title)}
${table([], [
    ["Debrief", `${p.debriefs.length} di ${p.debriefs.length + p.missing.length} voli${p.missing.length ? ` · mancano: ${esc(p.missing.join(", "))}` : ""}`],
    ["Esiti", `${count("success")} raggiunti · ${count("partial")} parziali · ${count("fail")} non raggiunti`],
    ...(p.present ? [["Presenti", p.present.length ? esc(p.present.join(", ")) : "—"]] : []),
  ])}
${H("Voli")}
${table(["Volo", "Aereo · compito", "Esito", "A/A", "A/G", "Persi", "Compilato da"], p.debriefs.map(({ d }) => { const [t, c] = OUTCOME[d.outcome] ?? OUTCOME.partial; return [`<b>${esc(d.label)}</b>`, `${esc(d.aircraft)} · ${esc(d.task)}`, pill(t, c), String(d.stats.aa), String(d.stats.ag), String(d.stats.losses), esc(d.byName)]; }))}
${pos.length ? `${H("Bravo Zulu")}${pos.map((z) => `<p>▲ <b>${esc(z.toName)}</b>${z.byName ? ` da ${esc(z.byName)}` : ""}${z.reason ? ` — ${esc(z.reason)}` : ""}</p>`).join("")}` : ""}
${p.intel.length ? `${H("Intel della giornata")}${table(["Tipo", "Cosa", "Coordinate", "Stato", "Da"], p.intel.map((i) => [esc(i.type), esc(i.what), coords(i), STATE[i.state] ?? i.state, esc(i.byName)]))}` : ""}
${p.debriefs.map((x) => `<h1 style="font-family:Arial;font-size:15pt;margin:22pt 0 4pt;border-top:3px solid #ec1b30;padding-top:6pt">${esc(x.d.label)}</h1>${flightBody(x.d, x.flight, x.at, [], [], x.files)}`).join("\n")}
${footer(ev, p.site)}
</body></html>`;
}
