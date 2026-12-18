import { notFound } from "next/navigation";
import { pageMeta, langOf } from "@/lib/page-meta";
import type { Metadata } from "next";
import { mapName } from "@/lib/dcs";
import { EVENTS, AIRCRAFT, findEvent } from "@/lib/data";
import { zt } from "@/lib/zone";
import { EventSignupGate } from "@/components/EventSignupGate";
import { formatPosition } from "@/lib/callsign";
import { t, isLang, LANGS, type Lang } from "@/lib/i18n";
import { EventIcon, slotCount } from "@/components/EventCard";
import { When } from "@/components/When";
import { fromSquadEvent, googleAddLink } from "@/lib/ical";
import { DebriefBar } from "@/components/ops/DebriefBar";
import { OpEventHead } from "@/components/ops/OpEventHead";
import { GuideHost } from "@/components/guide/Guide";
import { SavedBanner } from "@/components/ops/SavedBanner";
import { OpEventBody } from "@/components/ops/OpEventBody";
import { AfterMission } from "@/components/ops/AfterMission";
import { MeetingBody } from "@/components/ops/MeetingBody";
import { TranslateScope, TranslateBar, Tr } from "@/components/ops/Translate";
import { eventTexts } from "@/lib/translate";

const SITE = process.env.SITE_URL ?? "https://527th.it";

export function generateStaticParams() {
  // Real events are rendered on first visit (database and DKS); the sample ones only in the static preview.
  return process.env.PREVIEW_EXPORT === "1" ? LANGS.flatMap((lang) => EVENTS.map((e) => ({ lang, id: e.id }))) : [];
}

// Changes on the site and from the sync (DKS every 2 hours) refresh the page at once (lib/revalidate-event.ts);
// the 15 minutes only catch the JATF calendar, which has no tag (Vercel ISR Writes, 18/12/2026: it was 60 seconds).
export const revalidate = 900;

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }): Promise<Metadata> {
  const { lang: l, id } = await params;
  const e = await findEvent(id);
  return pageMeta(langOf(l), `/operazioni/${id}`, e?.title);
}

export default async function EventPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: l, id } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const e = await findEvent(id);
  if (!e) notFound();
  const d = t(lang);
  if (e.op) {
    // v2 events (Crea evento 6/12/2026): own head, files, flights by coalition, after-mission section.
    let initial: import("@/lib/op-signup").OpState = { rows: [], flights: [], reserves: [], holds: [] };
    if (process.env.DATABASE_URL) { try { initial = await (await import("@/lib/db/op")).readOpState(e.id); } catch { /* database down: empty board */ } }
    const meeting = e.op.kind === "meeting";
    // PvP: when the other coalition opens (Tommy 15/12); a campaign day may open the whole campaign.
    let openAt: number | null = null;
    if (e.op.coals.length > 1) {
      let sib: { date: string; op?: import("@/lib/ops").OpData }[] = [];
      if (e.op.campaign && process.env.DATABASE_URL) { try { sib = (await (await import("@/lib/db/events")).listEvents()).filter((x) => x.published).map((x) => ({ date: x.event.date, op: x.event.op })); } catch { /* no siblings */ } }
      openAt = (await import("@/lib/ops")).sideOpenAt(e.op, e.date, sib);
    }
    return (
      <>
      <DebriefBar lang={lang} />
      <section className="band">
        <div className="in opev">
          <SavedBanner lang={lang} />
          <OpEventHead e={e} lang={lang} google={googleAddLink(fromSquadEvent(e, SITE, lang))} ics={`/api/events/${e.id}/ics?lang=${lang}`} />
          {meeting ? <MeetingBody ev={e} lang={lang} /> : <>
            <AfterMission ev={e} lang={lang} />
            <OpEventBody ev={e} lang={lang} initial={initial} openAt={openAt} />
          </>}
        </div>
      </section>
      <GuideHost lang={lang} />
      </>
    );
  }
  const { taken, total } = slotCount(e);
  return (
    <TranslateScope src={eventTexts(e)}>
    <section className="band">
      <div className="in">
        <div className="evh">
          <div className="ico big"><EventIcon e={e} /></div>
          <div>
            <span className={`tag t-${e.type}`}>{d.types[e.type]}</span>
            <span className="meta"><When iso={e.date} lang={lang} /> · {mapName(e.theatre, lang)} · {taken}/{total} {d.ev.slots}</span>
            <h1 className="disp page">{e.cancelled && <span className="tag no">{d.ev.cancelled}</span>} <Tr k="title">{e.title}</Tr></h1>
            {lang === "en" && <TranslateBar />}
            <p className="meta">{e.mode === "dynamic" ? d.ev.dynamic : d.ev.fixed}</p>
          </div>
        </div>
        <p className="addcal"><span className="meta">{d.ev.addCal}:</span> <a className="btn s o" href={googleAddLink(fromSquadEvent(e, SITE, lang))} target="_blank" rel="noopener noreferrer">{d.ev.addGoogle}</a> <a className="btn s o" href={`/api/events/${e.id}/ics?lang=${lang}`}>{d.ev.addIcs}</a></p>
        {e.image && <figure className="evimg"><img src={e.image} alt={e.title} /></figure>}
        {e.brief && <p className="lead brief"><Tr k="brief">{e.brief}</Tr></p>}
        <EventSignupGate ev={e} t={zt(lang)} aircraft={AIRCRAFT} next={`/${lang}/operazioni/${e.id}`}>
        <div className="ato">
          <div className="hd"><b>{d.sections.flights}</b><span><When iso={e.date} lang={lang} /></span></div>
          <div className="scroll">
            <table>
              <thead><tr><th>{d.ev.flight}</th><th>{d.ev.aircraft}</th><th>{d.ev.task}</th><th>{d.ev.pilots}</th></tr></thead>
              <tbody>
                {e.flights.map((f) => (
                  <tr key={`${f.name}${f.number}`}>
                    <td><b>{f.name} {f.number}</b></td>
                    <td>{f.aircraft}</td>
                    <td>{f.task}</td>
                    <td>
                      {Array.from({ length: f.size }, (_, i) => (
                        <span key={i} className={f.pilots[i] ? "slot" : "slot free"}>
                          <small>{formatPosition(f.name, f.number, i + 1)}</small> {f.pilots[i] ?? d.ev.free}
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {e.dksOp ? (
            <div className="actions">
              <a className="btn s" href={e.dksOp} target="_blank" rel="noopener noreferrer">{d.ev.onDks} ↗</a>
              {e.dks && <a className="btn s o" href={e.dks} target="_blank" rel="noopener noreferrer">{d.ev.dks} ↗</a>}
              {e.rsvp && <span className="meta">{e.rsvp.yes.length} {d.ev.yes} · {e.rsvp.maybe.length} {d.ev.maybe}{e.dksFrom ? ` · ${e.dksFrom}` : ""}</span>}
              <p className="meta">{d.ev.dksManaged}</p>
            </div>
          ) : (
            <div className="actions">
              {e.dks && <a className="btn s o" href={e.dks} target="_blank" rel="noopener noreferrer">{d.ev.dks} ↗</a>}
              <span className="meta">{d.ev.fromDiscord}</span>
            </div>
          )}
        </div>
        </EventSignupGate>
      </div>
    </section>
    </TranslateScope>
  );
}
