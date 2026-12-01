import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import localFont from "next/font/local";
import { LANGS, isLang } from "@/lib/i18n";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "../globals.css";

// Headings: Chakra Petch 600; text: Saira (Tommy, 30/11/2026). The group name
// is SU-30SM (public/fonts, non-commercial licence: fine for our own site).
// Served from the project (app/fonts, latin subset from Google Fonts, OFL), so the
// build no longer downloads them: Google failing to answer had broken two deploys.
const display = localFont({ src: [{ path: "../fonts/ChakraPetch-600.woff2", weight: "600" }, { path: "../fonts/ChakraPetch-700.woff2", weight: "700" }], variable: "--font-display", display: "swap" });
const text = localFont({ src: "../fonts/Saira-variable.woff2", weight: "400 700", variable: "--font-text", display: "swap" });

export const metadata: Metadata = {
  title: { default: "527th Aggressor Squadron", template: "%s · 527th Aggressor Squadron" },
  description: "Squadriglia virtuale italiana di DCS World.",
  icons: { icon: "/img/patch.webp", apple: "/apple-touch-icon.png" },
  manifest: "/manifest.webmanifest",
  // "Add to Home Screen" on iPhone: 527th patch on the site's dark grey, opens full screen.
  appleWebApp: { capable: true, title: "527th", statusBarStyle: "black" },
};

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
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
