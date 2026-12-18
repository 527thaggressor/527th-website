import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import localFont from "next/font/local";
import { LANGS, isLang } from "@/lib/i18n";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { GulagCorner } from "@/components/Gulag";
import { ShowcaseBox } from "@/components/Showcase";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "../globals.css";
import "../ops.css";
import "../stats.css";

// Headings: Chakra Petch 600; text: Saira (Tommy, 30/11/2026). The group name
// is SU-30SM (public/fonts, non-commercial licence: fine for our own site).
// Served from the project (app/fonts, latin subset from Google Fonts, OFL), so the
// build no longer downloads them: Google failing to answer had broken two deploys.
const display = localFont({ src: [{ path: "../fonts/ChakraPetch-600.woff2", weight: "600" }, { path: "../fonts/ChakraPetch-700.woff2", weight: "700" }], variable: "--font-display", display: "swap" });
const text = localFont({ src: "../fonts/Saira-variable.woff2", weight: "400 700", variable: "--font-text", display: "swap" });

const BASE = {
  title: { default: "527th Aggressor Squadron", template: "%s · 527th Aggressor Squadron" },
  description: "Squadriglia virtuale italiana di DCS World.",
  icons: { icon: "/img/patch.webp", apple: "/apple-touch-icon.png" },
  manifest: "/manifest.webmanifest",
  // "Add to Home Screen" on iPhone: 527th patch on the site's dark grey, opens full screen.
  appleWebApp: { capable: true, title: "527th", statusBarStyle: "black" },
} satisfies Metadata;

// Preview of shared links (WhatsApp, Discord, Facebook, X): a 1200x630 card with
// the patch, the group name and the motto, one per language (Tommy, 7/12/2026).
const SHARE = {
  it: "Squadriglia virtuale italiana di DCS World. Prendiamo la simulazione sul serio. Noi stessi, un po' meno.",
  en: "Italian DCS World virtual squadron. We take the simulation seriously. Ourselves, a bit less.",
};
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang: l } = await params;
  const lang = isLang(l) ? l : "it";
  const site = process.env.SITE_URL || "https://527th.it";
  const image = { url: `/img/og-527th-${lang}.jpg`, width: 1200, height: 630, alt: "527th Aggressor Squadron" };
  return {
    ...BASE,
    description: SHARE[lang],
    metadataBase: new URL(site),
    openGraph: { siteName: "527th Aggressor Squadron", type: "website", locale: lang === "it" ? "it_IT" : "en_GB", description: SHARE[lang], images: [image] },
    twitter: { card: "summary_large_image", description: SHARE[lang], images: [image.url] },
  };
}

export const viewport: Viewport = { themeColor: "#1e1e1e" };

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export default async function LangLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <html lang={lang} className={`${display.variable} ${text.variable}`}>
      <body>
        <Header lang={lang} />
        <main>{children}</main>
        <Footer lang={lang} />
        <GulagCorner lang={lang} />
        <ShowcaseBox lang={lang} />
        <Analytics />
        <SpeedInsights sampleRate={0.3} />{/* 30% of the visits: 10,000 events a month on the free plan (18/12/2026) */}
      </body>
    </html>
  );
}
