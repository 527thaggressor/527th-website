import type { Embed } from "@/lib/embed";
import { CopyButton } from "./CopyButton";

// What the announcement looks like in Discord, with a button that copies the
// message JSON (webhook / Discohook format) and, once the channel is set, a
// button that posts it through the squadron bot.
const md = (s: string, when: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/&lt;t:\d+:F> \(&lt;t:\d+:R>\)/g, when)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*([^*]+)\*/g, "<em>$1</em>").replace(/\n/g, "<br>");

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
            <div key={i} className={f.inline ? "i" : "w"}>
              <b>{f.name}</b>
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
