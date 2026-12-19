// Landing frame → ship frame (Tommy 16/12: the pattern is flown on the ship's course, the BRC, not on the final course).
// The landing frame has the ramp at 0,0, y along the final course (the angled deck) and x to its right; the ship's bow
// points `angled` degrees to the right of it. The ship frame keeps the ramp at 0,0 and turns about it: y along the
// ship's course, x to its right (starboard). Only the groove and the deck are flown on the final course.
export function toShip([x, y]: readonly [number, number], angled: number): [number, number] {
  const r = (angled * Math.PI) / 180, cs = Math.cos(r), sn = Math.sin(r);
  return [x * cs - y * sn, y * cs + x * sn];
}

/** The approach turn of the standard pattern, seen from the ship (Tommy 19/12): a constant-rate turn in the air while the
 *  wind over the deck (25 kt, CV Ops p.84 "optimum 25–30 kt") carries the aircraft aft, so it is not a circle on the deck.
 *  It starts at the 180 on the downwind `ab` metres to port at y0 and rolls out on the final course; y0 and the rate are
 *  chosen so that the groove lasts `grooveS` seconds at on-speed (135 kt). */
function approachTurn(ab: number, a: number, grooveS: number, vKt = 135, wodKt = 25) {
  const V = vKt * 0.5144, W = wodKt * 0.5144, ca = Math.cos(a), sa = Math.sin(a), dt = 0.25;
  const fly = (y0: number, om: number, keep = false) => {
    let x = -ab, y = y0, psi = Math.PI; const pts: [number, number][] = [];
    while (psi > -a) { psi -= om * dt; x += V * Math.sin(psi) * dt; y += (V * Math.cos(psi) - W) * dt; if (keep) pts.push([x, y]); }
    return { x, y, pts };
  };
  const solve = (y0: number) => {
    let lo = 0.004, hi = 0.25;
    for (let k = 0; k < 32; k++) { const om = (lo + hi) / 2, e = fly(y0, om); if (e.x * ca + e.y * sa > 0) lo = om; else hi = om; }
    return (lo + hi) / 2;
  };
  let lo = -4000, hi = 1500, y0 = 0, om = 0.06;
  for (let k = 0; k < 28; k++) {
    y0 = (lo + hi) / 2; om = solve(y0);
    const e = fly(y0, om);
    if (Math.hypot(e.x, e.y) / (V - W) < grooveS) hi = y0; else lo = y0;
  }
  return { y0, pts: fly(y0, om, true).pts };
}

/** The standard Case I pattern in the ship frame (Tommy 17/12: round turns): the initial 250 m to starboard from `start`,
 *  a circular break from `brkY` to the downwind at `ab` to port, the downwind to the 180, the approach turn (see above) and
 *  the groove of `grooveS` seconds to the ramp. Metres; `y180` is where the approach turn starts. */
export function caseIPattern(ab: number, brkY: number, grooveS: number, angled: number, start: number): [number, number][] & { y180: number } {
  const out: [number, number][] = [];
  const a = (angled * Math.PI) / 180;
  for (let y = start; y < brkY; y += 200) out.push([250, y]);
  const r = (250 + ab) / 2, cx = (250 - ab) / 2;
  for (let k = 0; k <= 36; k++) { const t = (Math.PI * k) / 36; out.push([cx + r * Math.cos(t), brkY + r * Math.sin(t)]); }
  const turn = approachTurn(ab, a, grooveS);
  for (let y = brkY - 200; y > turn.y0; y -= 200) out.push([-ab, y]);
  out.push([-ab, turn.y0], ...turn.pts.filter((_, i) => i % 4 === 0), turn.pts[turn.pts.length - 1], [0, 0]);
  return Object.assign(out, { y180: turn.y0 });
}
