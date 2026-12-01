import { notFound } from "next/navigation";

// Any unknown path under /it or /en shows our own 404 (app/[lang]/not-found.tsx)
// inside the site layout, instead of Next's bare default page.
export default function Missing() {
  notFound();
}
