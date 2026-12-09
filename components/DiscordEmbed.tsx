import type { Embed } from "@/lib/embed";
import { CopyButton } from "./CopyButton";
import icons from "@/public/discord-emoji/index.json";

/** Our bot icons for the preview, drawn from the site's own PNGs (id 0): the real ids exist only on Discord. */
export const previewEmoji: Record<string, string> = Object.fromEntries(Object.entries(icons as Record<string, string>).map(([k, n]) => [k, `<:${n}:0>`]));

// What the announcement looks like in Discord, with a button that copies the
// message JSON (webhook / Discohook format) and, once the channel is set, a
// button that posts it through the squadron bot.
const md = (s: string, when: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;")
    // ANSI code block (coalition names): blue / red as Discord shows them on PC.
    .replace(/```ansi\n([\s\S]*?)\n?```/g, (_, b: string) => `<pre class="dansi">${b.replace(/\u001b\[1;(34|31)m([^\u001b]*)\u001b\[0m/g, (_m, k: string, x: string) => `<span class="${k === "34" ? "ab" : "ar"}">${x}</span>`)}</pre>`)
    .replace(/&lt;t:\d+:F> \(&lt;t:\d+:R>\)/g, when)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/&lt;:(\w+):(\d+)>/g, (_, n: string, id: string) => `<img class="demoji" alt="" src="${id === "0" ? `/discord-emoji/${n}.png` : `https://cdn.discordapp.com/emojis/${id}.png`}">`)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    // Bold first (Discord's **…**), then italics: a lone * pair inside bold text stays italics.
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>")
    // Discord subtext (-# …): small and grey.
    .replace(/(^|\n)-# ([^\n]*)/g, '$1<small class="dsub">$2</small>').replace(/\n/g, "<br>");

export function DiscordEmbed({ embed, when, labels }: { embed: Embed; when: string; labels: { copy: string; copied: string; post: string; note: string } }) {
  return (
    <div className="dembed-wrap">
      <div className="dembed">
        {embed.thumbnail && <img className="dthumb" src={embed.thumbnail.url.replace(/^https?:\/\/[^/]+/, "")} alt="" />}
        {embed.author && <a className="dau" href={embed.author.url}>{embed.author.icon_url && <img src={embed.author.icon_url.replace(/^https?:\/\/[^/]+/, "")} alt="" />}{embed.author.name}</a>}
        <a className="dt" href={embed.url}>{embed.title}</a>
        {embed.description && <p dangerouslySetInnerHTML={{ __html: md(embed.description, when) }} />}
        <div className="df">
          {embed.fields.map((f, i) => (
            <div key={i} className={f.inline ? "i" : "w"} style={f.inline ? { gridColumn: `span ${12 / rowOf(embed.fields, i)}` } : undefined}>
              <b dangerouslySetInnerHTML={{ __html: md(f.name, when) }} />
              <span dangerouslySetInnerHTML={{ __html: md(f.value, when) }} />
            </div>
          ))}
        </div>
        {embed.image && <img src={embed.image.url.startsWith("data:") ? embed.image.url : embed.image.url.replace(/^https?:\/\/[^/]+/, "")} alt="" loading="lazy" />}
        {embed.footer && <small>{embed.footer.text}</small>}
      </div>
      <div className="actions">
        <CopyButton text={JSON.stringify({ embeds: [embed] }, null, 2)} label={labels.copy} done={labels.copied} />
        <span className="meta">{labels.note}</span>
      </div>
    </div>
  );
}

/** Like Discord: inline fields go up to 3 per row and share the row equally (2 → halves, 3 → thirds). */
function rowOf(fields: { inline?: boolean }[], i: number): number {
  let start = i;
  while (start > 0 && fields[start - 1].inline) start--;
  let end = i;
  while (end + 1 < fields.length && fields[end + 1].inline) end++;
  const run = end - start + 1, pos = i - start, full = Math.floor(run / 3) * 3;
  return pos < full ? 3 : run - full;
}
