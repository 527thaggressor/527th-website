// Landing frame → ship frame (Tommy 16/12: the pattern is flown on the ship's course, the BRC, not on the final course).
// The landing frame has the ramp at 0,0, y along the final course (the angled deck) and x to its right; the ship's bow
// points `angled` degrees to the right of it. The ship frame keeps the ramp at 0,0 and turns about it: y along the
// ship's course, x to its right (starboard). Only the groove and the deck are flown on the final course.
export function toShip([x, y]: readonly [number, number], angled: number): [number, number] {
  const r = (angled * Math.PI) / 180, cs = Math.cos(r), sn = Math.sin(r);
  return [x * cs - y * sn, y * cs + x * sn];
}
