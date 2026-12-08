import type { NextRequest } from "next/server";
import { dbReady } from "@/lib/db";
import { frame, type MailParts } from "@/lib/mail";
import { requestByToken, decideByMail, label, EXPIRES_H, type RoleRequest } from "@/lib/role-requests";

export const dynamic = "force-dynamic";

// The page the confirmation mail links to (Tommy, 6/12/2026). Opening it changes
// nothing (mail programs open links on their own to check them): the change is
// made only by the Conferma button, which sends the form back here.
const KICKER = "Sito · richiesta di conferma";
const page = (p: Omit<MailParts, "kicker">, status = 200) =>
  new Response(frame({ kicker: KICKER, ...p }), { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" } });
const msg = (title: string, line: string, status = 200) => page({ title, lines: [line] }, status);
const target = (r: RoleRequest) => (r.from !== r.to ? label(r.to) : r.blocked ? "bloccato" : "sbloccato");
const btn = (main: boolean) => `display:inline-block;margin:4px;cursor:pointer;background:${main ? "#ec1b30" : "#30323a"};color:${main ? "#fff" : "#cacaca"};font:14px 'Chakra Petch',Arial,sans-serif;letter-spacing:2px;text-transform:uppercase;padding:12px 26px;border-radius:2px;border:1px solid ${main ? "#ec1b30" : "#3a3c42"};`;
const closed = () => msg("Richiesta già chiusa", "Questa richiesta è già stata confermata o rifiutata, oppure il link non è valido.", 404);
const late = () => msg("Richiesta scaduta", `Sono passate più di ${EXPIRES_H} ore: chiedi a un officer di rifarla dal Pannello admin.`, 410);

export async function GET(req: NextRequest) {
  const t = (req.nextUrl.searchParams.get("t") ?? "").replace(/[^\w-]/g, "");
  if (!dbReady() || !t) return msg("Link non valido", "Questo link non corrisponde a nessuna richiesta.", 400);
  const r = await requestByToken(t).catch(() => null);
  if (!r || r.state === "approved" || r.state === "denied" || r.state === "replaced") return closed();
  if (r.state === "expired") return late();
  const change = r.from !== r.to ? `da **${label(r.from)}** a **${label(r.to)}**` : r.blocked ? "**bloccato** sul sito" : "**sbloccato** sul sito";
  return page({
    title: "Confermi il cambio?",
    lines: [`**${r.by}** ha chiesto di cambiare **${r.targetName}** ${change}.`, "Il cambio vale da subito dopo la conferma."],
    facts: [["Pilota", r.targetName], ["Da", label(r.from)], ["A", target(r)]],
    raw: `<tr><td align="center" style="padding:4px 24px 22px;"><form method="post" style="margin:0"><input type="hidden" name="t" value="${t}"><button name="ok" value="1" style="${btn(true)}">Conferma</button><button name="ok" value="0" style="${btn(false)}">Rifiuta</button></form></td></tr>`,
    foot: "Se non sai di cosa si tratta, premi Rifiuta: non cambia niente.",
  });
}

export async function POST(req: NextRequest) {
  const f = await req.formData().catch(() => null);
  const t = String(f?.get("t") ?? "").replace(/[^\w-]/g, ""), ok = f?.get("ok") === "1";
  if (!dbReady() || !t) return msg("Link non valido", "Questo link non corrisponde a nessuna richiesta.", 400);
  const d = await decideByMail(t, ok).catch(() => null);
  if (!d) return msg("Errore", "Il database non risponde: riprova tra qualche minuto.", 502);
  if (!d.ok) return d.error === "expired" ? late() : closed();
  const r = d.request;
  await (await import("@/lib/audit")).audit({ id: "mail", name: "mail 527", level: "officer" }, { section: "permessi", action: ok ? "request-approved" : "request-denied", target: r.targetName, targetId: r.targetId,
    before: r.from, after: r.to, details: `chiesto da ${r.by}, risposta dalla mail 527`, ref: `role:${r.id}`, outcome: ok ? "approved" : "denied" });
  return page({
    title: ok ? "Cambio confermato" : "Richiesta rifiutata",
    lines: [ok ? `**${r.targetName}** ora è **${target(r)}** sul sito.` : `Non è cambiato niente per **${r.targetName}**.`],
    buttons: [{ label: "Vai al sito", url: process.env.SITE_URL || req.nextUrl.origin }],
  });
}
