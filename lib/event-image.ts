// Event pictures made on the site (Tommy, 17/12/2026): kept in event_images, apart from the
// event, so the lists of events don't carry them. The draft keeps STORED_IMAGE in their place.
export const STORED_IMAGE = "stored";
/** The event has its own picture, served by /api/events/<id>/image (older rows: a data: URL inline). */
export const hasSiteImage = (v: unknown) => typeof v === "string" && (v === STORED_IMAGE || v.startsWith("data:"));
