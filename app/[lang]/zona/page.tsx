import { redirect } from "next/navigation";

// /zona opens the Plancia (Tommy 8/12/2026).
export default async function ZoneHome({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  redirect(`/${lang === "en" ? "en" : "it"}/zona/plancia`);
}
