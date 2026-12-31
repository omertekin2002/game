// The view through a home interior's window (S-054, S-056b), for the interior kit (js/props-interior.js cardMat).
import * as THREE from 'three';
import { Assets } from './assets.js';

/** S-054: the outside through a home interior's window: a canvas of two halves, day (left) and night (right), each a sky
 *  gradient over a rounded hill; two stars at night (atlas-home.md #interiors: no image file). key (S-056b, a house whose
 *  shell names a `card`): the billboards painted for it, <key> and <key>_night, in place of the drawn halves */
export const WINDOW_SKY = { day: ['#bfe4f7', '#e8f6d8'], night: ['#1c2a63', '#3d4c8f'] };
export function windowCard(key) {
  const art = [key, key + '_night'].map((k) => (key && Assets.billboards[k] ? Assets.billboards[k].image : null)), painted = art.some(Boolean);
  const w = painted ? 512 : 192, h = painted ? 512 : 160, cv = document.createElement('canvas');
  cv.width = w * 2; cv.height = h;
  const x = cv.getContext('2d');
  [WINDOW_SKY.day, WINDOW_SKY.night].forEach(([top, low], i) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, top); g.addColorStop(1, low);
    x.save();
    x.beginPath(); x.rect(w * i, 0, w, h); x.clip();
    if (art[i]) { x.drawImage(art[i], w * i, 0, w, h); x.restore(); return; }
    if (key === 'lh_window') {
      x.translate(w * i, 0); x.scale(w / 512, h / 512);
      const sky = x.createLinearGradient(0, 0, 0, 252);
      sky.addColorStop(0, i ? top : '#8fd0f5'); sky.addColorStop(1, i ? low : '#fdf0d8');
      x.fillStyle = sky; x.fillRect(0, 0, 512, 252);
      const oval = (u, v, a, b, color) => {
        x.fillStyle = color; x.beginPath(); x.ellipse(u, v, a, b, 0, 0, Math.PI * 2); x.fill();
      };
      if (i) {
        for (const [u, v, r] of [[124, 156, 3], [260, 61, 3], [197, 135, 4], [355, 204, 2], [239, 183, 2], [388, 111, 3]]) oval(u, v, r, r, '#fff6d0');
        oval(318, 141, 41, 41, '#fff0b8'); oval(334, 125, 38, 38, sky);
      } else {
        for (const [u, v] of [[136, 142], [378, 184]]) {
          oval(u, v, 64, 12, '#fff8ed'); oval(u - 7, v - 10, 31, 24, '#fff8ed');
        }
      }
      oval(125, 260, 113, 45, i ? '#2c406d' : '#8cb7af');
      (i ? ['#4777a1', '#385f90', '#2d5083'] : ['#7fd0d4', '#4fb0c4', '#3a94b4']).forEach((color, j) => {
        x.fillStyle = color; x.fillRect(0, [252, 315, 393][j], 512, 260);
      });
      if (i) for (let j = 0; j < 15; j++) oval(318 + 13 * Math.sin(j * 4), 258 + j * 13, 10 + 2 * j, 2, '#ffe6ab');
      const u = i ? 194 : 302;
      x.fillStyle = i ? '#a6bdd8' : '#fff9e6';
      x.beginPath(); x.moveTo(u, 262); x.lineTo(u, 314); x.lineTo(u - 30, 314); x.fill();
      oval(u, 321, 30, 6, i ? '#26345f' : '#b76753');
      x.restore(); return;
    }
    x.fillStyle = g; x.fillRect(w * i, 0, w, h);
    x.fillStyle = i ? '#2f4a5e' : '#a9d58a';
    x.beginPath(); x.ellipse(w * (i + 0.68), h * 1.12, w * 0.62, h * 0.42, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = i ? '#263c52' : '#8cc46e';
    x.beginPath(); x.ellipse(w * (i + 0.2), h * 1.1, w * 0.5, h * 0.3, 0, 0, Math.PI * 2); x.fill();
    if (i) { x.fillStyle = '#fff6d0'; for (const [u, v, r] of [[0.27, 0.26, 4.5], [0.72, 0.42, 3.4]]) { x.beginPath(); x.arc(w * (i + u), h * v, r, 0, Math.PI * 2); x.fill(); } }
    x.restore();
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(0.5, 1);
  t.userData.painted = painted;
  return t;
}
