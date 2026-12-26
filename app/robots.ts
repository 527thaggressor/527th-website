import type { MetadataRoute } from "next";

// What the search engines may read (Tommy, 26/12/2026): the public pages, not the members' area and not
// what costs free Vercel traffic and CPU at every visit (API, uploaded pictures, resized pictures).
// The picture of an event stays open: it is the preview of a shared link.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: ["/", "/api/events/*/image"], disallow: ["/api/", "/_next/image", "/it/zona/", "/en/zona/"] } };
}
