// Mail from the site, through the 527 Gmail account (Tommy, 6/12/2026):
// SMTP_USER (the address) and SMTP_PASS (an app password of that account, made
// at myaccount.google.com/apppasswords; never the real password). MAIL_TO
// picks where the confirmations go; by default the same 527 address.
// One frame for every 527 mail: logo, name, red bar, motto and links at the foot.

export const mailReady = () => !!(process.env.SMTP_USER && process.env.SMTP_PASS);
export const mailTo = () => process.env.MAIL_TO || process.env.SMTP_USER || "";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const FONT = "'Chakra Petch',Arial,sans-serif", TEXT = "Arial,sans-serif";

export type MailParts = {
  kicker: string;                         // small line under the name, e.g. "Sito · richiesta di conferma"
  title: string;
  lines: string[];                        // paragraphs; **bold** allowed
  facts?: [string, string][];             // label → value, in the yellow box
  buttons?: { label: string; url: string; main?: boolean }[];
  foot?: string;                          // small grey line under the buttons
  raw?: string;                           // extra table rows (site pages only, e.g. a form)
};

const bold = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");

/** The HTML of a 527 mail. */
export function frame(p: MailParts, site = process.env.SITE_URL || "https://527th.it"): string {
  const facts = p.facts?.length ? `<tr><td style="padding:0 28px 18px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#25262a;border-left:3px solid #f3b223;"><tr><td style="padding:12px 14px;font-family:${TEXT};font-size:13px;line-height:1.6;color:#cacaca;">${p.facts.map(([k, v]) => `${esc(k)}: <b style="color:#f4f5f7;">${esc(v)}</b>`).join("<br>")}</td></tr></table></td></tr>` : "";
  const btn = (b: NonNullable<MailParts["buttons"]>[number]) => `<a href="${esc(b.url)}" style="display:inline-block;margin:4px;background:${b.main ? "#ec1b30" : "#30323a"};color:${b.main ? "#ffffff" : "#cacaca"};font-family:${FONT};font-size:14px;letter-spacing:2px;text-transform:uppercase;text-decoration:none;padding:12px 26px;border-radius:2px;${b.main ? "" : "border:1px solid #3a3c42;"}">${esc(b.label)}</a>`;
  const buttons = p.buttons?.length ? `<tr><td align="center" style="padding:4px 24px 22px;">${p.buttons.map(btn).join("")}</td></tr>` : "";
  const foot = p.foot ? `<tr><td style="padding:0 28px 22px;font-family:${TEXT};font-size:12px;line-height:1.5;color:#9a9ea6;">${bold(p.foot)}</td></tr>` : "";
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(p.title)}</title></head>
<body style="margin:0;padding:0;background:#141414;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#141414;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#1e1e1e;border:1px solid #3a3c42;border-top:3px solid #ec1b30;">
<tr><td align="center" style="padding:28px 24px 8px;"><img src="${site}/img/embed-527th.png" width="88" height="88" alt="527th Aggressor" style="display:block;border:0;"></td></tr>
<tr><td align="center" style="padding:4px 24px 0;font-family:${FONT};font-size:22px;letter-spacing:2px;color:#cacaca;">527<sup style="font-size:12px;">th</sup> aggressor</td></tr>
<tr><td align="center" style="padding:2px 24px 20px;font-family:${TEXT};font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#9a9ea6;">${esc(p.kicker)}</td></tr>
<tr><td style="padding:0 28px;"><div style="height:1px;background:#3a3c42;"></div></td></tr>
<tr><td style="padding:22px 28px 6px;font-family:${FONT};font-size:18px;color:#f4f5f7;text-transform:uppercase;letter-spacing:1px;">${esc(p.title)}</td></tr>
<tr><td style="padding:0 28px 16px;font-family:${TEXT};font-size:15px;line-height:1.55;color:#f4f5f7;">${p.lines.map(bold).join("<br>")}</td></tr>
${facts}${buttons}${p.raw ?? ""}${foot}
<tr><td align="center" style="background:#25262a;padding:16px 28px;font-family:${TEXT};font-size:11px;line-height:1.6;color:#9a9ea6;"><i style="color:#cacaca;">In arduis intrepidus</i><br><a href="${site}" style="color:#9a9ea6;">527th.it</a> · <a href="https://discord.gg/mrPjCTAhkc" style="color:#9a9ea6;">Discord</a> · <a href="https://www.youtube.com/channel/UC0uiQF0V7Q7qeZt8o69c0MQ" style="color:#9a9ea6;">YouTube</a><br>Mail automatica del sito del 527th Aggressor Squadron.</td></tr>
</table></td></tr></table></body></html>`;
}

/** Plain-text twin of the mail, for clients that don't show HTML. */
export function plain(p: MailParts): string {
  return [p.title.toUpperCase(), "", ...p.lines.map((l) => l.replace(/\*\*/g, "")), "", ...(p.facts ?? []).map(([k, v]) => `${k}: ${v}`), "", ...(p.buttons ?? []).map((b) => `${b.label}: ${b.url}`), "", p.foot?.replace(/\*\*/g, "") ?? "", "", "527th Aggressor Squadron · In arduis intrepidus"].join("\n");
}

/** Sends a 527 mail; false when the mail is not set up or Gmail refuses. */
export async function sendMail(to: string, subject: string, p: MailParts): Promise<boolean> {
  if (!mailReady() || !to) return false;
  try {
    const { createTransport } = await import("nodemailer");
    const t = createTransport({ host: process.env.SMTP_HOST || "smtp.gmail.com", port: Number(process.env.SMTP_PORT || 465), secure: (process.env.SMTP_PORT || "465") === "465", auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
    await t.sendMail({ from: { name: "527th Aggressor", address: process.env.SMTP_USER! }, to, subject, html: frame(p), text: plain(p) });
    return true;
  } catch (e) { console.error("mail", e); return false; }
}
