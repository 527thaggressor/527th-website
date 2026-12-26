// Addresses of the squadron's pictures. Uploaded ones (/api/media/<id>) are kept as they were
// uploaded (PNG/JPG up to 4 MB, else a WebP at 95%): big views show that file untouched,
// with no second compression (Tommy, 11/12/2026: the liveries came out blurred). Pictures in
// module folders (public/photos/<module>/, public/livree/<module>/<livery>/) can be raw DCS
// PNGs of 10 MB: big views get them through the image optimizer at full size and 92%.
// Thumbnails always go through the optimizer, small and light; those of uploaded pictures start from
// a reduced copy (/api/media/<id>/small), not from the original of many MB (Tommy, 26/12/2026).
/** Long side of the reduced copy: about twice the widest thumbnail (828 px), so nothing is lost. */
export const SMALL_PX = 1600;
const inFolder = (src: string) => /^\/(photos|livree)\/[^/]+\//.test(src);
const opt = (src: string, w: number, q: number) => `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=${q}`;

/** A small picture (cards, thumbnails, previews). */
export const picUrl = (src: string, w = 1920) => (src.startsWith("/api/media/") ? opt(`${src}/small`, w, 75) : inFolder(src) ? opt(src, w, 75) : src);
/** A picture shown big (pop-ups, slideshows, full screen): the original, or as close as it gets. */
export const fullUrl = (src: string) => (inFolder(src) ? opt(src, 3840, 92) : src);
