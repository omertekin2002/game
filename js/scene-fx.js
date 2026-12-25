// What only a scene script draws (S-066; docs/roadmap/bible/story.md#I.6 and #art): a light leaving an isle's window for the sky isle, the
// glint where it lands, and a painted actor far out on the water (the Dandelion). js/cutscenes.js SCENE_EVENTS starts them, its
// tickScene moves them in sim time and its renderCutscene poses them each frame; clear() ends all of it with the scene.
// - lights and glint hang in the sky as the painted cards do (js/sky.js): placed around the camera, drawn D m out at the size they have R m
//   away, so the far plane never cuts them and the island still stands in front of them
// - card(key): an upright painted card of the manifest, turned to the camera (a scene actor: js/cutscenes.js spawn)
// MeshBasicMaterials of two programs, the lights' and the painted cards'; a hidden quad of each (userData.warm) has the boot's warm-up compile them
// (js/perf/perf.js) and keeps them from one scene to the next.
// Without the paintings (?noassets): a gradient for the light, a warm dot in its glow for the boat (js/realms/fallbacks.js).
import * as THREE from 'three';
import { Assets } from './assets.js';
import { Ease, clamp, lerp } from './util.js';

/** a stolen light: s seconds from the window to the sky isle, w m wide (`bright`: the last, wider and paler), its tail as long as it flew in
 *  the last `tail` s (at most long × w); it stays `stay` s where it lands (the bright one longer). near: a light that leaves somebody close by is that much bigger there. glint: s, w and how long each ray is (× w) */
export const STREAK = { R: 700, D: 240, s: 1.6, w: 6, bright: 10, tail: 0.22, long: 14, stay: [1.2, 2.4], aspect: 8, near: 2.6, glint: { s: 2, w: 9, long: 7 } };
/** the painted actors: w (m), foot: its waterline over the picture's foot (× its height: the painted reflection lies on the water, so the card is
 *  drawn `near` m nearer, over the sea), and how it bobs (m, s) */
export const CARDS = { boat_far: { w: 6, foot: 0.19, near: 14, bob: 0.3, period: 3.2 } };

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3(), _w = new THREE.Vector3();
const FB = {};
/** the drawn stand-in of a painting that is not there */
function fallback(key) {
  if (FB[key]) return FB[key];
  const boat = key === 'boat_far', cv = document.createElement('canvas');
  cv.width = 64; cv.height = boat ? 64 : 256;
  const x = cv.getContext('2d'), glow = (cx, cy, r, c0, c1) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
  if (boat) { glow(32, 40, 24, 'rgba(255,211,107,0.8)', 'rgba(255,211,107,0)'); x.fillStyle = '#ffd36b'; x.beginPath(); x.arc(32, 40, 6, 0, Math.PI * 2); x.fill(); }
  else {
    const g = x.createLinearGradient(0, 20, 0, 256);
    g.addColorStop(0, 'rgba(255,241,196,0.9)'); g.addColorStop(1, 'rgba(255,241,196,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(20, 20); x.lineTo(44, 20); x.lineTo(33, 256); x.lineTo(31, 256); x.fill();
    glow(32, 22, 22, 'rgba(255,250,230,1)', 'rgba(255,241,196,0)');
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return (FB[key] = t);
}
const tex = (key) => Assets.billboards[key] || fallback(key);
// (a light is laid on as a screen: additive, but its gold stays gold on the violet sky instead of clipping to white)
const material = (key, add) => new THREE.MeshBasicMaterial({ map: tex(key), transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true, premultipliedAlpha: add,
  ...(add ? { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor } : {}) });

/** a point of the sky ({ az, R, y }: js/sky.js Sky.cardAt) as seen from `cam` → out, a unit direction */
export const skyDir = (p, cam, out) => out.set(Math.sin(p.az) * p.R, p.y - cam.y, Math.cos(p.az) * p.R).normalize();
/** k of the way from direction a to direction b along the great circle → out */
function arc(a, b, k, out) {
  const w = Math.acos(clamp(a.dot(b), -1, 1)), s = Math.sin(w);
  if (s < 1e-4) return out.copy(k < 0.5 ? a : b);
  return out.copy(a).multiplyScalar(Math.sin((1 - k) * w) / s).addScaledVector(b, Math.sin(k * w) / s);
}

export class SceneFx {
  constructor(scene) {
    this.scene = scene;
    this.lights = []; this.cards = [];
    for (const m of [this.quad('fx_streak'), this.quad('boat_far', false)]) { m.name = 'scene warm-up'; m.visible = false; m.userData.warm = true; scene.add(m); }
  }
  /** a quad whose corners pose() writes */
  quad(key, add = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.Mesh(g, material(key, add));
    m.name = 'scene light'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 3; m.userData.cull = { dist: Infinity };
    return m;
  }
  add(o) { for (const m of o.quads) this.scene.add(m); this.lights.push(o); return o; }
  /** a light leaves `from` for `to` (points of the sky). near: how many times its size it is as it leaves, from somewhere close by (S-090) */
  streak(from, to, bright = false, near = 1) {
    const o = this.add({ kind: 'streak', from, to, bright, near, t: 0, end: STREAK.s + STREAK.stay[+bright], quads: [this.quad('fx_streak')] });
    if (bright) o.quads[0].material.color.setRGB(1.05, 1.25, 2.4);   // its gold goes to #fff1c4 (linear)
    return o;
  }
  /** a glint at a point of the sky: two rays, one each way */
  glint(at) { return this.add({ kind: 'glint', from: at, to: at, t: 0, end: STREAK.glint.s, quads: [this.quad('fx_streak'), this.quad('fx_streak')] }); }
  /** a painted card that stands on `root`'s foot and turns to the camera → { root, height, free() } */
  card(key) {
    const K = CARDS[key], map = tex(key), im = map.image, h = im && im.width ? (K.w * im.height) / im.width : K.w;
    const root = new THREE.Group(), geo = new THREE.PlaneGeometry(K.w, h).translate(0, h * (0.5 - K.foot), 0), mat = material(key, false), mesh = new THREE.Mesh(geo, mat);
    geo.deleteAttribute('normal');   // (unlit; and with normals it would be another program than the warm-up's quad)
    mesh.userData.cull = { dist: Infinity }; mesh.renderOrder = 2; mesh.name = key;
    root.add(mesh);
    const c = { root, height: h, K, free: () => { geo.dispose(); mat.dispose(); const i = this.cards.indexOf(c); if (i >= 0) this.cards.splice(i, 1); } };
    this.cards.push(c);
    return c;
  }
  tick(dt) {
    for (let i = this.lights.length - 1; i >= 0; i--) { const o = this.lights[i]; if ((o.t += dt) >= o.end) { this.drop(o); this.lights.splice(i, 1); } }
  }
  drop(o) { for (const m of o.quads) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } }
  clear() { for (const o of this.lights) this.drop(o); this.lights.length = 0; }
  /** place everything around `cam` (a camera), `back` s before the last step (the frame between two steps) */
  pose(cam, back = 0) {
    const C = cam.position, S = STREAK;
    for (const c of this.cards) {
      const m = c.root.children[0], d = _d.subVectors(C, c.root.position), l = d.length() || 1, n = Math.min(c.K.near, l / 2);
      m.rotation.y = Math.atan2(d.x, d.z);
      m.position.copy(d).multiplyScalar(n / l); m.scale.setScalar((l - n) / l);
    }
    for (const o of this.lights) {
      const t = Math.max(0, o.t - back), k0 = S.D / S.R;
      skyDir(o.from, C, _a); skyDir(o.to, C, _b);
      if (o.kind === 'glint') {
        const u = clamp(t / o.end, 0, 1), up = Math.sin(Math.PI * u), w = S.glint.w * k0 * (0.7 + 0.3 * up);
        _t.crossVectors(_d.set(0, 1, 0), _a).normalize();   // sideways on the picture
        o.quads.forEach((m, i) => this.ray(m, C, _a, _w.copy(_t).multiplyScalar(i ? -1 : 1), w, w * S.glint.long * (0.35 + 0.65 * up), up));
        continue;
      }
      const at = (s) => Ease.inOutCubic(clamp(s / S.s, 0, 1)), w = (o.bright ? S.bright : S.w) * k0 * lerp(o.near, 1, at(t));
      arc(_a, _b, at(t), _d); arc(_a, _b, at(t - S.tail), _e);
      _t.subVectors(_d, _e).multiplyScalar(S.D);
      const flown = _t.length();
      if (flown < 0.5) { arc(_a, _b, 0.97, _t); _t.subVectors(_b, _t); }   // at rest: still the way it came
      _t.normalize();
      const land = clamp((t - S.s) / S.stay[+o.bright], 0, 1);
      this.ray(o.quads[0], C, _d, _t, w, clamp(flown, w, w * S.long), Math.min(1, t / 0.12) * (1 - land * land));
    }
  }
  /** quad m: its head's middle at direction d from the camera, its tail lying back along -dir: w wide, len long (m at D), light a. A short one
   *  shows only the head of the painting, so it stays round */
  ray(m, C, d, dir, w, len, a) {
    const p = m.geometry.attributes.position, uv = m.geometry.attributes.uv, D = STREAK.D, h = w / 2;
    _s.crossVectors(dir, d).normalize().multiplyScalar(h);
    const x = C.x + d.x * D, y = C.y + d.y * D, z = C.z + d.z * D, f = h, b = len - f, v = 1 - Math.min(1, len / (w * STREAK.aspect));
    p.setXYZ(0, x - _s.x - dir.x * b, y - _s.y - dir.y * b, z - _s.z - dir.z * b); p.setXYZ(1, x + _s.x - dir.x * b, y + _s.y - dir.y * b, z + _s.z - dir.z * b);
    p.setXYZ(2, x + _s.x + dir.x * f, y + _s.y + dir.y * f, z + _s.z + dir.z * f); p.setXYZ(3, x - _s.x + dir.x * f, y - _s.y + dir.y * f, z - _s.z + dir.z * f);
    uv.setY(0, v); uv.setY(1, v);
    p.needsUpdate = uv.needsUpdate = true;
    m.material.opacity = clamp(a, 0, 1);
  }
}
