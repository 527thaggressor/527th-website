import type { MetadataRoute } from "next";

// Home-screen app (iPhone "Aggiungi a Home", Android "Installa"): 527th patch
// on the site's dark grey.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "527th Aggressor Squadron",
    short_name: "527th",
    start_url: "/",
    display: "standalone",
    background_color: "#1e1e1e",
    theme_color: "#1e1e1e",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
