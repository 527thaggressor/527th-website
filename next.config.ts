import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Some client components import lib/data.ts, which can read the database on
  // the server (lib/sheet.ts): the database drivers never go to the browser.
  webpack(config, { isServer }) {
    if (!isServer) config.resolve.alias = { ...config.resolve.alias, pg: false, kysely: false, "kysely/migration": false };
    return config;
  },
  // /api/media/<id>?v=… are the Drive pictures (lib/drive-media.ts), resized here.
  images: { formats: ["image/avif", "image/webp"], qualities: [75, 92], localPatterns: [{ pathname: "/api/media/**" }, { pathname: "/**", search: "" }] },
  // The squadron's Open Mod Manager repositories keep their old address
  // (http://www.527th.it/, names "mods" and "mods_main", JATF manual 4.5.5):
  // the files stay on the Aruba hosting, reached as repo.527th.it (Tommy, 1/12/2026).
  async rewrites() {
    const R = process.env.OMM_REPO_ORIGIN ?? "http://repo.527th.it";
    return {
      beforeFiles: ["mods", "mods_main"].flatMap((n) => [
        { source: `/${n}.xml`, destination: `${R}/${n}.xml` },
        { source: `/${n}/:path*`, destination: `${R}/${n}/:path*` },
      ]),
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
