// Pilot avatar: the Discord picture when the bot provides it, else the initial.
export function Avatar({ src, name }: { src?: string; name: string }) {
  return (
    <div className="av">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" loading="lazy" /> : name[0]?.toUpperCase()}
    </div>
  );
}
