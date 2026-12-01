import { readSession } from "@/lib/revoke";
import { NextResponse, type NextRequest } from "next/server";
import { findEvent } from "@/lib/data";
import { eventEmbed } from "@/lib/embed";

export const dynamic = "force-dynamic";
// Posts the event embed in the events channel through the squadron bot.
// Officers and warrant officers only; needs DISCORD_EVENTS_CHANNEL_ID.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const s = await readSession(req);
  if (!s || !["officer", "warrant"].includes(s.level)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const e = await findEvent((await params).id);
  const channel = process.env.DISCORD_EVENTS_CHANNEL_ID, token = process.env.DISCORD_BOT_TOKEN;
  if (!e) return NextResponse.json({ error: "not found" }, { status: 404 });
  // Ops on the DKS ATO are announced by the DKS bot, with its sign-up buttons: ours stays quiet.
  if (e.dksOp) return NextResponse.json({ error: "handled by DKS" }, { status: 409 });
  if (!channel || !token) return NextResponse.json({ error: "channel not configured" }, { status: 501 });
  const r = await fetch(`https://discord.com/api/v10/channels/${channel}/messages`, {
    method: "POST", headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ embeds: [eventEmbed(e, req.nextUrl.origin)] }),
  });
  return NextResponse.json({ ok: r.ok }, { status: r.ok ? 200 : 502 });
}
