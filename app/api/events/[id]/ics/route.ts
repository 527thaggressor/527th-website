import { findEvent } from "@/lib/data";
import { toIcs, fromSquadEvent, REMINDER_MIN } from "@/lib/ical";

// "Aggiungi al calendario" for one event: an .ics file that Apple Calendar,
// Outlook and Google open directly.
export const dynamic = "force-dynamic";
const SITE = process.env.SITE_URL ?? "https://527th.it";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const e = await findEvent((await params).id);
  if (!e) return new Response("Not found", { status: 404 });
  const lang = new URL(req.url).searchParams.get("lang") === "en" ? "en" : "it";
  return new Response(toIcs([{ ...fromSquadEvent(e, SITE, lang), alarm: REMINDER_MIN }], { name: e.title }), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="${e.id}.ics"`, "Cache-Control": "public, max-age=300" },
  });
}
