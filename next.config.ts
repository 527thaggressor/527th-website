import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Some client components import lib/data.ts, which can read the database on
  // the server (lib/sheet.ts): the database drivers never go to the browser.
  webpack(config, { isServer }) {
    if (!isServer) config.resolve.alias = { ...config.resolve.alias, pg: false, kysely: false, "kysely/migration": false };
    return config;
  },
  // The medal card (lib/medal-card.ts) is drawn in the API functions with these TTF fonts.
  outputFileTracingIncludes: { "/api/**/*": ["./assets/fonts/**"] },
  images: { formats: ["image/avif", "image/webp"], qualities: [75, 92] },
  // The squadron's Open Mod Manager repositories keep their old address
  // (http://www.527th.it/, names "mods" and "mods_main", JATF manual 4.5.5): www.527th.it
  // points straight at the Aruba hosting. Some OMM installs use the address without "www",
  // which lands here: they are sent to www.527th.it with a redirect, so the mod files go
  // from Aruba to the player and never pass through Vercel (Tommy, 17/12/2026: before, a
  // rewrite carried every file through the site and used up the free Fast Origin Transfer).
  // public/liveries became public/photos (11/12/2026): old links keep working.
  async redirects() {
    const R = "http://www.527th.it";
    return [
      { source: "/liveries/:path*", destination: "/photos/:path*", permanent: true },
      // Tommy 21/12/2026: Crea evento lives in Flight Ops (the ?id= of an event goes along by itself),
      // I miei debrief is the "Volati" tab of I miei voli.
      { source: "/:lang(it|en)/zona/nuovo-evento", destination: "/:lang/operazioni/nuovo", permanent: true },
      { source: "/:lang(it|en)/zona/debrief", destination: "/:lang/zona/eventi#volati", permanent: true },
      ...["mods", "mods_main"].flatMap((n) => [
        { source: `/${n}.xml`, destination: `${R}/${n}.xml`, permanent: false },
        { source: `/${n}/:path*`, destination: `${R}/${n}/:path*`, permanent: false },
      ]),
    ];
  },
};

export default nextConfig;
