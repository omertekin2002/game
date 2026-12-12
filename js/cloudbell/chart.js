// North-up chart in metres. The same parchment is downsampled for the
// rotating minimap. Type and checks go on the full map in screen pixels.
import { TAU, mulberry32 } from '../util.js';
import { ISLANDS, BELLS, HARP, DOCK, flag, SONG } from './gardens.js';

const ink = '#553758', cream = '#fff3ca', gold = '#ffc455';
const { sin, cos } = Math;
const hue = I => '#' + I.color.toString(16).padStart(6, '0');

export function chart(W) {
  const cv = document.createElement('canvas'), rnd = mulberry32(W.seed);
  cv.width = cv.height = W.size * 8;
  const g = cv.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, cv.height);
  sky.addColorStop(0, '#7969af'); sky.addColorStop(0.54, '#d990ac'); sky.addColorStop(1, '#ffaa84');
  g.fillStyle = sky; g.fillRect(0, 0, cv.width, cv.height);
  g.scale(8, 8); g.translate(W.half, W.half);
  function dot(x, z, r, fill, border, w = 0.45) {
    g.beginPath(); g.arc(x, z, r, 0, TAU);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (border) { g.lineWidth = w; g.strokeStyle = border; g.stroke(); }
  }
  for (let i = 0; i < 34; i++) {
    const x = (rnd() - 0.5) * W.size, z = (rnd() - 0.5) * W.size, r = 2 + 4 * rnd();
    g.beginPath(); g.fillStyle = '#fff3d638';
    g.moveTo(x - r * 2, z); g.arc(x - r, z, r, Math.PI, TAU);
    g.arc(x + r * 0.3, z - 0.48 * r, r * 1.21, Math.PI, TAU);
    g.arc(x + 1.5 * r, z, 0.75 * r, Math.PI, TAU); g.fill();
  }
  g.setLineDash([1.1, 1.1]);
  for (const r of [20.3, 31, 43]) dot(0, 0, r, null, '#ffe8b881', 0.25);
  g.setLineDash([]);
  for (let i = 0; i < 140; i++) {
    const x = rnd() * W.size - W.half, z = rnd() * W.size - W.half, r = 0.15 + rnd() ** 4 * 0.86;
    g.fillStyle = cream;
    g.beginPath(); g.moveTo(x - r, z); g.lineTo(x, z - 1.7 * r);
    g.lineTo(x + r, z); g.lineTo(x, z + 1.7 * r); g.fill();
  }
  for (const { ax, az, bx, bz, w } of W.bridges) {
    g.beginPath(); g.moveTo(ax, az); g.lineTo(bx, bz);
    for (const [width, col] of [[w + 0.9, ink], [w, gold], [w - 1.16, '#a85d52'], [w - 1.16, '#fac589']]) {
      g.strokeStyle = col; g.lineWidth = width;
      if (col === '#fac589') g.setLineDash([1.25, 0.39]);
      g.stroke();
    }
    g.setLineDash([]);
  }
  for (const I of ISLANDS) {
    const { x, z, r } = I;
    dot(x, z + 1.1, r, ink); dot(x, z, r, '#3d9f87', ink, 0.62);
    dot(x, z, r - 0.49, '#b2d574', cream, 0.26);
    for (let j = 0; j < 28; j++) {
      const a = TAU * (j + 0.5) / 28, d = r - rnd() - 1.53;
      if (Math.min(Math.abs(sin(a)), Math.abs(cos(a))) < 0.23) continue;
      dot(x + sin(a) * d, z + cos(a) * d, 0.61 + rnd() * 0.67, j % 3 ? '#7ebd65' : hue(I));
    }
    dot(x, z, 0.65 * r, cream, ink, 0.31);
    dot(x, z, 0.54 * r, hue(I), '#e69850', 0.28);
    dot(x, z, 0.49 * r, '#234868', cream, 0.18);
    // A little enamel star, winged travel bell or flower at each dock.
    g.save(); g.translate(x, z);
    if (I === HARP) {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = TAU * i / 10, d = i % 2 ? 2.48 : 5.19;
        g.lineTo(sin(a) * d, -cos(a) * d);
      }
      g.fillStyle = gold; g.fill();
    } else if (I === DOCK) {
      g.fillStyle = cream; g.beginPath(); g.moveTo(-3.73, -1.8);
      g.quadraticCurveTo(0, -0.79, 3.73, -1.8); g.quadraticCurveTo(0, 6.7, -3.73, -1.8); g.fill();
      dot(0, -0.27, 1.51, hue(I));
    } else {
      for (let i = 0; i < 5; i++) dot(2 * sin(TAU * i / 5), -2 * cos(TAU * i / 5), 1.34, hue(I), cream, 0.24);
      dot(0, 0, 1.29, gold, ink, 0.24);
    }
    g.restore();
  }
  return cv;
}

export function labelChart(g, w, scale, S) {
  const px = Math.min(21, Math.max(11, w / 27));
  g.save();
  g.font = '620 ' + px + 'px Fredoka, sans-serif';
  g.lineJoin = 'round'; g.lineWidth = px * 0.28; g.strokeStyle = ink;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const I of ISLANDS) {
    const active = I === HARP ? S.flags[SONG] : I !== DOCK && S.flags[flag(I)];
    const text = (active ? '✓ ' : '') + (I === DOCK ? 'Fly home' : I.name);
    const dy = I === HARP ? -10 : I === BELLS[1] ? 8.7 : I === DOCK ? 10.2 : 9.6;
    const x = I.x * scale, y = (I.z + dy) * scale;
    const max = I.x ? w * 0.28 : w * 0.44;
    g.fillStyle = active ? '#ffed83' : '#fffae7';
    g.strokeText(text, x, y, max); g.fillText(text, x, y, max);
  }
  g.restore();
}
