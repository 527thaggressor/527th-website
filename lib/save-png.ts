// Saves an element as a PNG on desktop and on phones.
// Phones: big canvases fail silently on iOS (about 16 million pixels), and
// <a download> with a data: URL is ignored by iOS Safari. So we cap the pixel
// ratio, build a Blob, and offer the system share sheet ("Salva immagine")
// when the browser supports sharing files; otherwise a blob link download.
type Opts = { pixelRatio?: number; backgroundColor?: string; filter?: (n: HTMLElement) => boolean };

const MAX_PIXELS = 12_000_000;

export async function savePng(el: HTMLElement, name: string, opts: Opts = {}) {
  const { toBlob } = await import("html-to-image");
  const { width, height } = el.getBoundingClientRect();
  const want = opts.pixelRatio ?? 2;
  const pixelRatio = Math.max(1, Math.min(want, Math.sqrt(MAX_PIXELS / Math.max(1, width * height))));
  const o = { ...opts, pixelRatio, cacheBust: false } as Parameters<typeof toBlob>[1];
  // First pass warms the image cache (Safari often draws blank images the first time).
  if (/iP(hone|ad|od)|Safari/.test(navigator.userAgent) && !/Chrome|Android/.test(navigator.userAgent)) await toBlob(el, o).catch(() => null);
  const blob = await toBlob(el, o);
  if (!blob) return;
  const file = new File([blob], name, { type: "image/png" });
  const mobile = matchMedia("(pointer:coarse)").matches;
  if (mobile && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
