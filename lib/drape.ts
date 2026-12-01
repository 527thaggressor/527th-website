// Finds the medal's ribbon drape in a full-medal image: the opaque span of
// a row near the top. Returns left edge and width as fractions of the image
// width, so the drape can be scaled to match the ribbon bar exactly.
export function drapeSpan(alpha: (x: number) => number, width: number, threshold = 128) {
  let l = -1, r = -1;
  for (let x = 0; x < width; x++) if (alpha(x) > threshold) { if (l < 0) l = x; r = x; }
  if (l < 0) return { left: 0, width: 1 };
  return { left: l / width, width: (r - l + 1) / width };
}
