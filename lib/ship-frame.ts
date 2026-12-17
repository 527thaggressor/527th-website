// Landing frame → ship frame (Tommy 16/12: the pattern is flown on the ship's course, the BRC, not on the final course).
// The landing frame has the ramp at 0,0, y along the final course (the angled deck) and x to its right; the ship's bow
// points `angled` degrees to the right of it. The ship frame keeps the ramp at 0,0 and turns about it: y along the
// ship's course, x to its right (starboard). Only the groove and the deck are flown on the final course.
export function toShip([x, y]: readonly [number, number], angled: number): [number, number] {
  const r = (angled * Math.PI) / 180, cs = Math.cos(r), sn = Math.sin(r);
  return [x * cs - y * sn, y * cs + x * sn];
}

/** The standard Case I pattern in the ship frame (Tommy 17/12: round turns): the initial 250 m to starboard from `start`,
 *  a circular break from `brkY` to the downwind at `ab` to port, then a circular final turn that rolls out on the final
 *  course `groove` metres behind the ramp, and the groove to the ramp. Metres. */
export function caseIPattern(ab: number, brkY: number, groove: number, angled: number, start: number): [number, number][] {
  const out: [number, number][] = [];
  const a = (angled * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
  for (let y = start; y < brkY; y += 200) out.push([250, y]);
  const r = (250 + ab) / 2, cx = (250 - ab) / 2;
  for (let k = 0; k <= 36; k++) { const t = (Math.PI * k) / 36; out.push([cx + r * Math.cos(t), brkY + r * Math.sin(t)]); }
  // Final turn: a circle tangent to the downwind and to the final course at the groove start G.
  const [gx, gy] = toShip([0, -groove], angled);
  const R = (gx + ab) / (1 + ca), ccx = -ab + R, ccy = gy - R * sa;
  for (let y = brkY - 200; y > ccy; y -= 200) out.push([-ab, y]);
  const n = 48;
  for (let k = 0; k <= n; k++) { const t = Math.PI + ((Math.PI + a) * k) / n; out.push([ccx + R * Math.cos(t), ccy + R * Math.sin(t)]); }
  out.push([0, 0]);
  return out;
}
