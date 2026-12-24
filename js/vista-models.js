// Hoot's vista posts and his Board in the plaza (S-076), code-built, in metres, standing on the origin and facing +z. ART BRIEFs:
// docs/roadmap/bible/atlas-isles.md#kit-vista (kit_vista) and atlas-home.md#vistas (hoots_board); GLB slots in assets/manifest.js.
// One canvas, the sheet, holds every picture a world's posts and Board show and a white strip that the wood reads, so each of them
// is one draw however it is dressed: the Board's cork with the sketches pinned to it, and a card for each post, blank until its
// view is sketched.
//  sheetLayout(n, board) → where things are on it; kitVista(L, i) / hootsBoard(L) → { geo, ol }, dressed from sheet L; cardFace(L, i) /
//  corkFace(L): the picture alone, for a GLB in the piece's slot (S-079)
//  drawCork / drawCard(x, L, …) → paint them on its 2D context x; drawSketch(x, x0, y0, w, h, name): a sketch without its painting
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GB } from './toon.js';
import { BOARD } from './content/vistas.js';

const WOOD = 0x9b7b56, WOOD_D = 0x7a5e40, CARD = 0xf4efe2, OWL = 0x7a5a3e, EYE = 0xe8c46a, INK = 0x3a2a20;
const B_WOOD = 0xa8723e, B_DARK = 0x84562c, B_ROOF = 0x8a5a32, BRASS = 0xc9a14a;
/** the post: 1.3 m tall; its card w × h, its middle y up, leaning back by `lean`, its face z in front of the axis */
export const EASEL = { h: 1.3, w: 0.6, card: [0.56, 0.315], y: 0.86, z: 0.075, lean: 0.14 };
/** the Board: 2.2 × 1.4 m, 2.3 m tall with its roof; the cork inside its frame, its middle y up */
export const HOOTS_BOARD = { w: 2.2, h: 1.4, cork: [2.04, 1.24], y: 1.22, z: 0.05, top: 2.3 };

/** a picture's quad: w × h at (0, y, z), leaning back, showing the px rect [x, y, w, h] of sheet L; glow: how much of it shows
 *  whatever the light (its face is often in its own shade) */
function picture(w, h, y, z, lean, glow, L, [rx, ry, rw, rh]) {
  const g = new THREE.PlaneGeometry(w, h).toNonIndexed(), uv = g.attributes.uv, n = uv.count;
  for (let i = 0; i < n; i++) uv.setXY(i, (rx + uv.getX(i) * rw) / L.w, 1 - (ry + (1 - uv.getY(i)) * rh) / L.h);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
  return g.rotateX(-lean).translate(0, y, z);
}
/** builder b's model with the picture `pic` on it, its own faces on the sheet's white strip */
function dressed(b, L, pic) {
  const m = b.build(), g = m.geo, n = g.attributes.position.count, uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { uv[i * 2] = 0.5; uv[i * 2 + 1] = 1 - STRIP / 2 / L.h; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const geo = mergeGeometries([g, pic], false);
  geo.computeBoundingSphere(); geo.computeBoundingBox();
  return { geo, ol: m.ol };
}
/** an owl's face, r across its middle, on a flat stamp: two tufts, two round eyes, a beak */
function owlFace(b, r, y, z, lean, o = {}) {
  const flat = (g, color, x, dy, dz) => b.add(g, color, { x, y: y + dy * Math.cos(lean), z: z + dz - dy * Math.sin(lean), rx: -lean, outline: false, glow: o.glow || 0 });
  for (const s of [-1, 1]) {
    flat(new THREE.CircleGeometry(r * 0.34, 8), o.eye ?? EYE, s * r * 0.4, r * 0.14, 0.004);
    flat(new THREE.CircleGeometry(r * 0.17, 6), INK, s * r * 0.36, r * 0.14, 0.008);
  }
  flat(new THREE.CircleGeometry(r * 0.17, 3).rotateZ(-Math.PI / 2), o.eye ?? EYE, 0, -r * 0.26, 0.006);
}

/** the vista post: an easel of three legs with a card on its ledge and Hoot's owl stamped on a round of wood at the top
 *  (≤ 160 triangles) */
export function kitVista(L, i) {
  const E = EASEL, b = new GB(), a = E.lean, [w, h] = E.card;
  const leg = (x, z, rx, rz, len) => b.box(0.045, len, 0.035, WOOD, { x, y: len / 2 * Math.cos(rx) * Math.cos(rz) - 0.05, z, rx, rz });
  for (const s of [-1, 1]) leg(s * 0.17, 0.05, -a, s * 0.1, 1.2);
  leg(0, -0.19, a * 1.9, 0, 1.12);
  b.box(E.w, 0.04, 0.075, WOOD_D, { y: E.y - h / 2 - 0.02, z: E.z + 0.032 });                                    // the ledge
  b.box(w + 0.05, h + 0.045, 0.018, WOOD_D, { y: E.y, z: E.z - 0.014, rx: -a });                                 // the board behind the card
  const y = E.h - 0.115;
  b.cyl(0.115, 0.115, 0.035, OWL, { y, z: 0.012, rx: Math.PI / 2 - a, seg: 10 });
  for (const s of [-1, 1]) b.add(new THREE.ConeGeometry(0.036, 0.075, 3, 1, true), OWL, { x: s * 0.075, y: y + 0.1, z: -0.004, rz: -s * 0.5 });
  owlFace(b, 0.115, y, 0.031, a);
  return dressed(b, L, cardFace(L, i));
}
/** post i's card alone */
export const cardFace = (L, i) => picture(EASEL.card[0], EASEL.card[1], EASEL.y, EASEL.z, EASEL.lean, 0.05, L, L.cards[i]);

/** Hoot's Board: a cork board in a frame on two posts, under a little shingled roof with a brass owl's head on its ridge
 *  (≤ 300 triangles) */
export function hootsBoard(L) {
  const B = HOOTS_BOARD, b = new GB(), t = 0.08, px = B.w / 2 - 0.045;
  for (const s of [-1, 1]) {
    b.cyl(0.055, 0.065, 2.08, B_WOOD, { x: s * px, y: 0.94, seg: 6, colorFn: (x, y) => (y < 0.35 ? B_DARK : B_WOOD) });
    b.box(t, B.h, 0.09, B_WOOD, { x: s * (B.w / 2 - t / 2 - 0.0), y: B.y, z: 0.02 });
  }
  for (const s of [-1, 1]) b.box(B.w, t, 0.1, B_WOOD, { y: B.y + s * (B.h / 2 - t / 2), z: 0.02 });
  b.box(B.w - 0.1, B.h - 0.1, 0.04, B_DARK, { y: B.y, z: 0.0 });                                                 // its back
  // the roof: two slopes with a step of shingles, open under the ridge
  const e = 0.31, rise = 0.17, len = B.w + 0.34, ry = B.top - 0.17 - rise;
  for (const s of [-1, 1]) {
    const rx = s * Math.atan2(rise, e), l = Math.hypot(rise, e);
    b.box(len, 0.035, l + 0.03, B_ROOF, { y: ry + rise / 2, z: s * e / 2, rx });
    b.box(len + 0.03, 0.03, l * 0.45, B_DARK, { y: ry + rise * 0.24, z: s * e * 0.8, rx });
  }
  b.cyl(0.035, 0.035, len + 0.05, B_DARK, { y: ry + rise + 0.012, rz: Math.PI / 2, seg: 5 });
  // the brass owl on the ridge, looking out over the plaza
  const y = B.top - 0.105;
  b.sphere(0.1, BRASS, { y, sy: 1.02, ws: 8, hs: 5, glow: 0.12 });
  for (const s of [-1, 1]) b.add(new THREE.ConeGeometry(0.032, 0.075, 3, 1, true), BRASS, { x: s * 0.06, y: y + 0.095, rz: -s * 0.45, glow: 0.12 });
  owlFace(b, 0.1, y, 0.094, 0, { eye: 0xf6e3a8, glow: 0.12 });
  return dressed(b, L, corkFace(L));
}
/** the Board's cork alone */
export const corkFace = (L) => picture(HOOTS_BOARD.cork[0], HOOTS_BOARD.cork[1], HOOTS_BOARD.y, HOOTS_BOARD.z, 0, 0.1, L, L.cork);


// ---------------------------------------------------------------- the sheet
const W = 1024, STRIP = 8, CORK_H = Math.round((W * HOOTS_BOARD.cork[1]) / HOOTS_BOARD.cork[0]), CARD_W = 336, CARD_H = 189, GAP = 6;
export const FONT = "'Fredoka', 'Nunito', 'Varela Round', ui-rounded, 'Segoe UI', system-ui, sans-serif";
const PAPER = '#f4efe2', CREAM = '#f4e9c4', PENCIL = '#7a5a3e';
/** the sheet of a world with n posts, and the Board or not → { w, h, cork: [x, y, w, h] | null, cards: [[x, y, w, h]] } in px */
export function sheetLayout(n, board) {
  const y0 = STRIP + GAP, y1 = board ? y0 + CORK_H + GAP : y0;
  return { w: W, h: y1 + Math.ceil(n / 3) * (CARD_H + GAP), cork: board ? [0, y0, W, CORK_H] : null,
    cards: Array.from({ length: n }, (_, i) => [(i % 3) * (CARD_W + GAP), y1 + Math.floor(i / 3) * (CARD_H + GAP), CARD_W, CARD_H]) };
}
/** the sheet's ground: the white strip, paper everywhere else */
export function drawGround(x, L) { x.fillStyle = PAPER; x.fillRect(0, 0, L.w, L.h); x.fillStyle = '#fff'; x.fillRect(0, 0, L.w, STRIP + 1); }
/** picture `img` (or, without one, the drawn sketch called `name`) into a rect, its colours laid on twice: daylight and the tone
 *  mapping wash a pale watercolour out */
function put(x, img, name, a, b, w, h) {
  if (!img) return drawSketch(x, a, b, w, h, name);
  x.drawImage(img, a, b, w, h);
  x.save(); x.globalCompositeOperation = 'multiply'; x.globalAlpha = 0.85; x.drawImage(img, a, b, w, h); x.restore();
}
/** post i's card: { img, name } its sketch, or null: blank, with a pencilled edge */
export function drawCard(x, L, i, sketch) {
  const [a, b, w, h] = L.cards[i];
  x.fillStyle = PAPER; x.fillRect(a - GAP / 2, b - GAP / 2, w + GAP, h + GAP);
  if (sketch) return put(x, sketch.img, sketch.name, a, b, w, h);
  x.strokeStyle = 'rgba(122, 90, 62, 0.35)'; x.lineWidth = 2; x.strokeRect(a + 12, b + 12, w - 24, h - 24);
}
/** the cork with the sketches pinned on: `slots` has { img, name } or null for each of the Board's places, `cork` its painting */
export function drawCork(x, L, slots, cork) {
  const [a, b, w, h] = L.cork, cw = w / BOARD.cols, ch = h / BOARD.rows, sw = cw * 0.86, sh = (sw * 9) / 16;
  if (cork) x.drawImage(cork, a, b, w, h); else { x.fillStyle = '#c98b4b'; x.fillRect(a, b, w, h); }
  slots.forEach((s, i) => {
    if (!s) return;
    const cx = a + ((i % BOARD.cols) + 0.5) * cw, cy = b + (Math.floor(i / BOARD.cols) + 0.5) * ch + 2;
    x.save();
    x.translate(cx, cy); x.rotate((((i * 37) % 7) - 3) * 0.012);
    x.fillStyle = 'rgba(74, 44, 26, 0.35)'; x.fillRect(-sw / 2 - 2, -sh / 2 + 1, sw + 9, sh + 9);
    x.fillStyle = '#fffaf0'; x.fillRect(-sw / 2 - 4, -sh / 2 - 4, sw + 8, sh + 8);
    put(x, s.img, s.name, -sw / 2, -sh / 2, sw, sh);
    x.fillStyle = '#84562c'; x.beginPath(); x.arc(1, -sh / 2 - 1, 6, 0, 7); x.fill();
    x.fillStyle = '#e8c46a'; x.beginPath(); x.arc(0, -sh / 2 - 3, 5, 0, 7); x.fill();
    x.restore();
  });
}
/** a sketch whose painting is not there: cream paper, a frame gone over twice with a pencil, the view's name */
export function drawSketch(x, a, b, w, h, name) {
  x.save();
  x.fillStyle = CREAM; x.fillRect(a, b, w, h);
  x.strokeStyle = PENCIL; x.globalAlpha = 0.5; x.lineWidth = Math.max(1, w / 220); x.lineJoin = 'round';
  for (const [k, d] of [[0.045, 0], [0.055, 0.008]]) {
    const m = w * k, q = w * d;
    x.beginPath(); x.moveTo(a + m, b + m + q); x.lineTo(a + w - m + q, b + m); x.lineTo(a + w - m, b + h - m - q); x.lineTo(a + m - q, b + h - m); x.closePath(); x.stroke();
  }
  x.globalAlpha = 1; x.fillStyle = PENCIL; x.textAlign = 'center'; x.textBaseline = 'middle';
  let size = h * 0.17;
  const lines = [];
  for (; size > 4; size *= 0.92) {   // (two lines at most)
    x.font = `600 ${size}px ${FONT}`;
    lines.length = 0;
    for (const word of String(name).split(' ')) { const l = lines.length - 1; if (l >= 0 && x.measureText(lines[l] + ' ' + word).width < w * 0.8) lines[l] += ' ' + word; else lines.push(word); }
    if (lines.length <= 2 && lines.every((l) => x.measureText(l).width < w * 0.84)) break;
  }
  lines.forEach((l, i) => x.fillText(l, a + w / 2, b + h / 2 + (i - (lines.length - 1) / 2) * size * 1.2));
  x.restore();
}
