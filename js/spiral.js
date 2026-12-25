// The Lamplighters' Spiral (docs/roadmap/bible/atlas-isles.md, "The Spiral"): the sign of a way in, or of something to find. Pure.
import { TAU } from './util.js';

/** the points of the Spiral, centred on 0: clockwise from its middle with y down (a canvas), two and a half turns out to r, then
 *  the short tick outward. Another number of `turns` is a plain spiral with no tick: it is nobody's sign (S-090b) */
export function spiralPoints(r = 1, n = 90, turns = 2.5) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const k = i / n, a = Math.PI * 0.5 + k * turns * TAU, q = r * (0.08 + 0.8 * k); pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
  if (turns !== 2.5) return pts;
  const a = Math.PI * 0.5 + 2.5 * TAU + 0.16;
  pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  return pts;
}
/** the Spiral on canvas context x round (cx, cy), r across from its middle: one stroke for each [width, colour] of `lines`, the
 *  widest first */
export function drawSpiral(x, cx, cy, r, lines, n = 90) {
  const P = spiralPoints(r, n);
  x.save();
  x.translate(cx, cy); x.lineCap = x.lineJoin = 'round';
  for (const [w, col] of lines) {
    x.beginPath(); P.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.lineWidth = w; x.strokeStyle = col; x.stroke();
  }
  x.restore();
}
