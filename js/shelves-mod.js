// Module shelves (S-056b; docs/roadmap/bible/atlas-home.md#pips-nook): what changes on the Keepsake Hollow's shelves. The
// shelf itself is a piece of furniture (nook_shelf, js/props-interior-home.js); the rules are js/shelves.js. In a house whose
// W.furniture has shelves (`land`), drawn with the dungeon module's kit (its meshes, freed with it):
// - each niche: the keepsake's own small model (js/props.js secretModel; the bottle opened), fitted to a 0.3 m box, or a
//   faint dotted ring (#c8b890 at 40 %) while it is not found. A land's step gives its keepsakes a model there.
// - the plaques: one canvas of eleven strips, each blank brass until its land has been visited, then its name. A shelf with
//   all four found lights up over 0.6 s (#ffd98a) as Pip steps into the Hollow, and stays lit while he is in the house.
// - W.interact 'plaque' records: off while blank.
// - S-067: every niche is a ring until chapter 7's scene ch7-keepsakes has filled them (js/shelves.js keepsakesHome). That scene shows it: game.keepsakes(false)
//   empties them for the picture, (true) lets each found one grow into its niche, one after the other, with a sparkle; (null) back to what the save says.
// The save is looked at four times a second and at every session start.
import * as THREE from 'three';
import { sfx } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonMat } from './toon.js';
import { secretModel } from './props.js';
import { SHELF, NOOK } from './props-interior-home.js';
import { KEEPSAKE_SHELVES } from './content/nook.js';
import { shelfState } from './shelves.js';

const FONT = "'Fredoka', 'Nunito', ui-rounded, system-ui, sans-serif";
const LOOK_EVERY = 0.25, LIGHT_T = 0.6, POP_T = 0.35, POP_GAP = 0.22, BOX = 0.3, HIDE = 0.001;
const LIT = 0xffd98a, INK = '#4a2f14', RING = 'rgba(200, 184, 144, 0.4)', LIT_GLOW = 0.3;
const ROW = [768, 108];   // a plaque's strip on the canvas (px), as wide for its height as the plaque
const _c = new THREE.Color(), _u = new THREE.Color();

/** shelf-local (x, y, z) of shelf f in the world */
function at(f, x, y, z) {
  const s = Math.sin(f.rot), c = Math.cos(f.rot);
  return { x: f.x + x * c + z * s, y: f.y + y, z: f.z - x * s + z * c };
}
function canvasTex(cv) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** an empty niche's back: the shelf's shade and a dotted ring */
function ringTex() {
  const n = 128, cv = document.createElement('canvas'), x = cv.getContext('2d');
  cv.width = cv.height = n;
  x.fillStyle = '#' + NOOK.rootDark.toString(16).padStart(6, '0'); x.fillRect(0, 0, n, n);
  x.fillStyle = RING;
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; x.beginPath(); x.arc(n / 2 + Math.cos(a) * n * 0.31, n / 2 + Math.sin(a) * n * 0.31, n * 0.034, 0, Math.PI * 2); x.fill(); }
  return canvasTex(cv);
}

export default {
  name: 'shelves',
  attach(game) { this.game = game; this.view = null; this.hand = null; game.keepsakes = (on) => this.show(on); this.onWorld(game.world); },
  onSession() { this.hand = null; if (this.view) { for (const q of this.view.shelves) this.light(q, 0); this.view.in = false; this.refresh(); } },

  onWorld(W) {
    this.dispose();
    const dungeon = (this.game.modules || []).find((m) => m && m.name === 'dungeon'), kit = dungeon && dungeon.view && dungeon.view.kit;
    const list = ((W && W.furniture) || []).filter((f) => f.land);
    if (!list.length || !kit) return;
    this.view = this.build(W, kit, list);
    this.refresh();
  },
  build(W, kit, list) {
    const { r, sill, niches, back, plaque: P } = SHELF, rings = [], quads = [], shelves = [];
    const keepMat = toonMat({ color: 0xc6ccd6, glow: true, glowBase: 0.2, rim: 0.6 });   // (dimmer than out in the grass: a warm sconce is near, and would bleach the pale ones)
    list.forEach((f, i) => {
      const data = KEEPSAKE_SHELVES.find((s) => s.land === f.land), q = { data, i, k: 0, room: W.roomAt(at(f, 0, 0, 1).x, at(f, 0, 0, 1).z), use: W.interact.find((o) => o.kind === 'plaque' && o.land === f.land), niches: [] };
      niches.forEach(([x, y], n) => {
        const id = data.ids[n], m = secretModel(id), ring = `ring:${id}`;
        rings.push({ piece: 'nook_ring', ...at(f, x, y, back + 0.004), rot: f.rot, id: ring });
        let size = 0;
        if (m) {   // its feet on the sill, its middle over it
          const g = m.main.geo;
          g.computeBoundingBox();
          const b = g.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z;
          size = BOX / Math.max(w, h, d);
          const p = at(f, x - ((b.min.x + b.max.x) / 2) * size, y - sill - b.min.y * size, SHELF.depth / 2 + 0.02 - ((b.min.z + b.max.z) / 2) * size);
          kit.mesh('nook_keepsake', g, keepMat, [{ piece: 'keepsake', ...p, rot: f.rot, id }], m.main.ol, kit.mats.ol);
        }
        q.niches.push({ id, ring, size, shown: null });
      });
      // its plaque: a strip of the canvas, tinted down to brass until it is lit
      const g = new THREE.PlaneGeometry(P.w, P.h).toNonIndexed(), uv = g.attributes.uv, n = uv.count, c = at(f, 0, P.y, P.z);
      for (let v = 0; v < n; v++) uv.setY(v, 1 - (i + 1 - uv.getY(v)) / list.length);
      g.rotateY(f.rot); g.translate(c.x, c.y, c.z);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n), 1));
      q.v0 = i * n; q.vn = n;
      quads.push(g); shelves.push(q);
    });
    const ringMap = ringTex(), cv = document.createElement('canvas');
    cv.width = ROW[0]; cv.height = ROW[1] * list.length;
    const plaqueMap = canvasTex(cv);
    const ringMat = toonMat({ map: ringMap, vc: false, glow: true, side: THREE.DoubleSide, rim: 0 }), plaqueMat = toonMat({ map: plaqueMap, glow: true });
    ringMat.alphaTest = 0.4;   // (the kit's cards' program)
    const disc = new THREE.CircleGeometry(r, 16);
    disc.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(disc.attributes.position.count), 1));
    kit.mesh('nook_ring', disc, ringMat, rings, null);
    const geo = mergeGeometries(quads, false);
    for (const g of quads) g.dispose();
    kit.mesh('nook_plaques', geo, plaqueMat, [{ x: 0, y: 0, z: 0, rot: 0 }], null);
    const v = { W, kit, shelves, geo, cv, plaqueMap, ringMap, mats: [keepMat, ringMat, plaqueMat], names: null, in: false, t: 0 };
    for (const q of shelves) this.paint(v, q);
    try { if (document.fonts && document.fonts.load) document.fonts.load(`600 60px ${FONT}`).then(() => { if (this.view === v && v.names) this.letter(v, v.names); }, () => {}); } catch (e) { /* the system font stays */ }
    return v;
  },
  dispose() {
    const v = this.view;
    if (!v) return;
    this.view = null;   // (the meshes and geometries are the kit's, freed with it)
    for (const x of [...v.mats, v.ringMap, v.plaqueMap]) x.dispose();
  },

  /** a scene's hand on them (S-067): false none there, true each into its niche, null as the save has it */
  show(on) {
    const v = this.view;
    this.hand = on;
    if (!v) return;
    for (const p of v.pop || []) this.pose(p.c, 1);
    v.pop = null;
    if (on) {   // (from empty, whatever they showed)
      v.pop = [];
      for (const q of v.shelves) shelfState(this.game.S, q.data, true).found.forEach((got, n) => { if (got && q.niches[n].size > 0) v.pop.push({ c: q.niches[n], t: -v.pop.length * POP_GAP }); });
    }
    this.refresh();
    if (v.pop) for (const p of v.pop) this.pose(p.c, 0);
  },
  /** niche c's keepsake k grown (0-1), over its ring */
  pose(c, k) {
    const e = k < 1 ? k * (1 + 0.6 * Math.sin(Math.PI * k)) : 1;   // (a little over, and back)
    this.view.kit.pose(c.ring, ['nook_ring'], { s: k > 0 ? HIDE : 1 });
    this.view.kit.pose(c.id, ['keepsake'], { s: k > 0 ? Math.max(HIDE, c.size * e) : HIDE });
  },
  /** the ones on their way into their niches */
  pops(dt) {
    const v = this.view, fx = this.game.fx;
    for (const p of v.pop) {
      const was = p.t;
      if (was >= POP_T) continue;
      p.t = Math.min(POP_T, was + dt);
      if (p.t <= 0) continue;
      if (was <= 0) { sfx('sparkle'); const at = this.view.kit.slots[p.c.ring][0].p; fx.sparkle(at.x, at.y, at.z, 0xfff4a0, 5, 0.18); }
      this.pose(p.c, p.t / POP_T);
    }
  },
  /** the shelves as the save has them now */
  refresh() {
    const v = this.view, S = this.game.S;
    v.t = 0;
    const names = v.shelves.map((q) => {
      const st = shelfState(S, q.data, this.hand ?? undefined);
      q.lit = st.lit;
      if (q.use) q.use.off = !st.visited;
      q.niches.forEach((c, n) => {
        const on = st.found[n] && c.size > 0;
        if (c.shown === on) return;
        c.shown = on;
        v.kit.pose(c.ring, ['nook_ring'], { s: on ? HIDE : 1 });
        v.kit.pose(c.id, ['keepsake'], { s: on ? c.size : HIDE });
      });
      return st.name;
    });
    if (!v.names || names.some((n, i) => n !== v.names[i])) this.letter(v, names);
  },
  /** the plaques' names onto their strips ('' leaves one blank) */
  letter(v, names) {
    const x = v.cv.getContext('2d'), [w, h] = ROW;
    v.names = names;
    names.forEach((name, i) => {
      const y = h * i, g = x.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, '#ffe3a0'); g.addColorStop(0.55, '#ffd98a'); g.addColorStop(1, '#f2c873');
      x.fillStyle = g; x.fillRect(0, y, w, h);
      x.fillStyle = 'rgba(74, 47, 20, 0.55)';   // a pin at either end
      for (const px of [30, w - 30]) { x.beginPath(); x.arc(px, y + h / 2, 8, 0, Math.PI * 2); x.fill(); }
      if (!name) return;
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 64px ${FONT}`;
      x.fillStyle = 'rgba(255, 250, 225, 0.7)'; x.fillText(name, w / 2, y + h / 2 + 5, w - 110);
      x.fillStyle = INK; x.fillText(name, w / 2, y + h / 2 + 3, w - 110);
    });
    v.plaqueMap.needsUpdate = true;
  },
  /** plaque q lit by k (0 brass, 1 aglow) */
  light(q, k) {
    if (q.k === k) return;
    q.k = k;
    this.paint(this.view, q);
  },
  paint(v, q) {
    const col = v.geo.attributes.color, glow = v.geo.attributes.glow;
    // the strip is drawn in the lit colour: brass over it is the tint of an unlit one
    _c.setHex(NOOK.brass); _u.setHex(LIT);
    const r = _c.r / _u.r, g = _c.g / _u.g, b = _c.b / _u.b, k = q.k;
    for (let i = q.v0; i < q.v0 + q.vn; i++) { col.setXYZ(i, r + (1 - r) * k, g + (1 - g) * k, b + (1 - b) * k); glow.setX(i, LIT_GLOW * k); }
    col.needsUpdate = glow.needsUpdate = true;
  },
  afterStep(dt) {
    const v = this.view, g = this.game;
    if (!v || g.world !== v.W || !g.S) return;
    v.t += dt;
    if (v.t >= LOOK_EVERY) this.refresh();
    if (v.pop) this.pops(dt);
    const p = g.player.pos;
    if (!v.in) v.in = v.W.roomAt(p.x, p.z) === v.shelves[0].room;
    for (const q of v.shelves) this.light(q, q.lit && v.in ? Math.min(1, q.k + dt / LIGHT_T) : 0);
  },
};
