// Public channels of the squadron (Operations Manual 527-OM-R03, sec. 1).
export const YOUTUBE_CHANNEL = "UC0uiQF0V7Q7qeZt8o69c0MQ";
export const SOCIAL = [
  { id: "youtube", name: "YouTube", href: `https://www.youtube.com/channel/${YOUTUBE_CHANNEL}` },
  { id: "twitch", name: "Twitch", href: "https://www.twitch.tv/527th_aggressor" },
  { id: "instagram", name: "Instagram", href: "https://www.instagram.com/527th_aggressor" },
  { id: "facebook", name: "Facebook", href: "https://www.facebook.com/527thaggressor" },
  { id: "discord", name: "Discord", href: "https://discord.gg/mrPjCTAhkc" },
] as const;
// The channel's uploads playlist: "UC…" channel id -> "UU…" playlist id.
export const YOUTUBE_UPLOADS = `https://www.youtube-nocookie.com/embed/videoseries?list=UU${YOUTUBE_CHANNEL.slice(2)}`;
// The squadron's presentation video, shown on the Media page.
export const PROMO_VIDEO = {
  title: "We Are The Aggressors",
  embed: "https://www.youtube-nocookie.com/embed/1_g-znhWIfg?rel=0",
} as const;
