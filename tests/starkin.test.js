// S-090: Mote the Lamp Thief as data and as a figure (js/content/looks.js, js/models.js starkinDef, js/starkin.js), his glimpse
// (js/content/scenes/duskwick.js), his page (js/content/friends.js) and the Tower's door (js/realms/duskwick/tower.js), against the bible's
// words. The scene plays in the page: js/debug/tests/duskwick-thief.js. Run with `bun test`.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { NPC_LOOKS } from '../js/content/looks.js';
import { FRIENDS, friend, friends } from '../js/content/friends.js';
import { TOWER_DOOR } from '../js/realms/duskwick/tower.js';
import { ANCHOR_RE, SceneRun, allScenes, canStart, getScene, staged, walkIns } from '../js/scenes.js';
import { apply, parseEffect, test as cond } from '../js/cond.js';
import { matchFlag } from '../js/content/flags.js';
import { entries, tally } from '../js/bestiary.js';
import { has, t } from '../js/text/index.js';
import { freshState, normalize } from '../js/save.js';
import { SPOT, deckHit, hoverSpot, inSight } from '../js/scene-spot.js';
import { CFG } from '../js/data.js';

const ROOT = join(import.meta.dir, '..'), doc = (f) => readFileSync(join(ROOT, 'docs/roadmap/bible', f), 'utf8');
const NAMES = ['location', 'window'];
let before, S, M;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  S = await import('../js/starkin.js'); M = await import('../js/models.js');
  const { Assets } = await import('../js/assets.js');
  Assets.billboards.fx_mote_glow = new THREE.Texture();
});
afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });

/** what the figure asks of the game */
function stub() {
  const sparks = [], game = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), player: { pos: new THREE.Vector3(0, 0, 50) }, starkin: [], calm: false,
    settings: { get: (k) => k === 'reduceMotion' && game.calm }, fx: { add: { count: () => sparks.length, spawn: (o) => sparks.push({ ...o }) } },
  };
  game.camera.position.set(0, 1, 5); game.sparks = sparks;
  game.add = (o) => { const m = new S.Starkin(game, S.starkinLook('mote'), o); game.starkin.push(m); return m; };
  return game;
}
const tick = (m, n, f = () => {}) => { for (let i = 1; i <= n; i++) { m.step(1 / 60); m.render(1, m.game.camera); f(i); } };

describe('the look (cast.md#mote)', () => {
  test('a Starkin 1.0 m tall that hovers 0.2 m up, first seen cloaked, in the bible\'s colours', () => {
    const L = NPC_LOOKS.mote, C = doc('cast.md'), mote = C.slice(C.indexOf('<a id="mote"></a>'), C.indexOf('<a id="nimbles"></a>') + 1 || undefined);
    expect({ rig: L.rig, h: L.h, hover: L.hover, state: L.state }).toEqual({ rig: 'starkin', h: 1.0, hover: 0.2, state: 'cloaked' });
    const { stitch, ...pal } = L.pal;                      // (the thread is the painted portraits')
    expect(Object.values(pal).flat().filter((c) => !mote.includes('`' + c + '`'))).toEqual([]);
    expect(pal.patches.length).toBe(4);
    expect(S.starkinLook('npc_mote').id).toBe('mote');
    expect(S.starkinLook('npc:mote').id).toBe('mote');
    expect(S.starkinLook('shellby')).toBeNull();
    expect(S.starkinLook(undefined)).toBeNull();
  });
  test('the rig: 1 m from the wisp to the top, no feet, and every part a form shows is there; at most 1,500 triangles in each', () => {
    const def = M.starkinDef(S.starkinLook('mote')), P = def.byName, box = new THREE.Box3();
    const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
    const always = ['cloak', 'light', 'wisp', 'jars', 'face'];
    for (const [state, K] of Object.entries(S.STATES)) {
      const parts = [...always, ...K.show];
      expect(parts.filter((k) => !P[k] || !P[k].built.geo)).toEqual([]);
      const n = parts.reduce((a, k) => a + tris(P[k].built.geo), 0);
      expect(n).toBeGreaterThan(800); expect(n).toBeLessThanOrEqual(1500);
      box.makeEmpty(); for (const k of parts) box.union(P[k].built.geo.boundingBox);
      expect(box.min.y).toBeCloseTo(0, 2); expect(box.max.y).toBeGreaterThan(0.93); expect(box.max.y).toBeLessThan(1.1);
    }
    // the lowest 5 cm of him is the wisp alone, thinning to a point
    expect(def.parts.filter((p) => p.built.geo && p.built.geo.boundingBox.min.y < 0.12).map((p) => p.name)).toEqual(['wisp']);
    const w = P.wisp.built.geo.attributes.position, low = [...Array(w.count).keys()].filter((i) => w.getY(i) < 0.01).map((i) => w.getX(i));
    expect(Math.max(...low) - Math.min(...low)).toBeLessThan(0.02);
    expect(def.parts.every((p) => p.noShadow)).toBe(true);
  });
  test('the family without its things (the Twinklings, S-266): a plain little light with a face, in any form', () => {
    const g = stub(), pal = { core: '#cfe0ff', glow: '#8fa8ff', face: '#ffffff', ink: '#2a1a12', mouth: '#c98b4b' }, look = { id: 'plain', rig: 'starkin', h: 0.45, hover: 0.2, state: 'open', acc: [], pal };
    const m = new S.Starkin(g, look, {}); g.starkin.push(m);
    expect(['cloak', 'hood', 'cowl', 'jars', 'brooch', 'pendant'].filter((k) => m.nodes[k])).toEqual([]);
    for (const s of Object.keys(S.STATES)) { m.setState(s); m.pose('startle'); tick(m, 5); }
    expect(m.nodes.skull.visible && m.nodes.eyes.visible).toBe(true); m.remove(); expect(g.scene.children.length).toBe(0);
  });
  test('the hood\'s and the cloak\'s cloth faces outward, their lining inward', () => {
    const def = M.starkinDef(S.starkinLook('mote')), c = { cloak: [0, 0.45, 0], hood: [0, 0.765, -0.02] };
    for (const k of ['cloak', 'hood']) {
      const g = def.byName[k].built.geo, p = g.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3(...c[k]);
      let out = 0, all = 0;
      for (let i = 0; i < p.count; i += 3) {
        a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2);
        n.crossVectors(b.clone().sub(a), d.clone().sub(a)); const area = n.length() / 2;
        a.add(b).add(d).divideScalar(3).sub(o); if (k === 'cloak') a.y = 0;
        all += area; if (n.dot(a) > 0) out += area;
      }
      expect(out / all).toBeGreaterThan(0.55);
    }
  });
});

describe('the figure (js/starkin.js)', () => {
  test('charter decision 21: never hittable, never lockable; no light, no shadow; gone without a trace, twice over', () => {
    const g = stub(), m = g.add({ x: 1, y: 2, z: 3 });
    expect([m.hittable, m.lockable]).toEqual([false, false]);
    let lights = 0, shadows = 0; g.scene.traverse((o) => { if (o.isLight) lights++; if (o.castShadow) shadows++; });
    expect([lights, shadows, g.scene.children.length]).toEqual([0, 0, 3]);
    let freed = 0; for (const x of m.mats) x.addEventListener('dispose', () => freed++);
    m.remove(); m.remove();
    expect([g.scene.children.length, g.starkin.length, freed]).toEqual([0, 0, m.mats.length]);
  });
  test('cloaked: the hood up and the face at 0.15; open: the face; bright: a white core, no patch lit, a smile; an unknown form throws', () => {
    const m = stub().add({}), seen = (k) => m.nodes[k].visible, eye = (c) => c.r ** (1 / 2.2);
    expect(m.state).toBe('cloaked');
    expect([seen('hood'), seen('glints'), seen('eyes'), seen('skull')]).toEqual([true, true, false, false]);
    expect(eye(m.face.color)).toBeGreaterThan(0.12); expect(eye(m.face.color)).toBeLessThan(0.2);
    expect(m.light.color.r).toBeCloseTo(1, 5);
    m.setState('open');
    expect([seen('hood'), seen('glints'), seen('eyes'), seen('skull'), seen('brooch'), seen('pendant')]).toEqual([false, false, true, true, true, false]);
    expect(m.face.color.r).toBeCloseTo(1, 5); expect(m.nodes.mouth.rotation.z).toBe(0);
    m.setState('bright');
    const core = new THREE.Color(NPC_LOOKS.mote.pal.core).multiply(m.light.color);
    expect(core.getHexString()).toBe('ffffff'); expect('#' + m.halo.getHexString()).toBe('#ffe9a8');
    expect([seen('pendant'), seen('brooch'), seen('brows'), m.cloth.userData.glowK.value.x]).toEqual([true, false, false, 0]);
    expect(m.nodes.mouth.rotation.z).toBeCloseTo(Math.PI, 5);
    expect(() => m.setState('angry')).toThrow('no state angry');
  });
  test('the startle: 0.15 m back, the hood dips, the light between 0.6 and 1 for 0.8 s; then all is as it was', () => {
    const m = stub().add({ yaw: 0 }); tick(m, 30);
    m.pose('startle'); let back = 0, dip = 0, lo = 1, dims = 0, was = 1;
    tick(m, 48, () => { back = Math.max(back, -m.model.position.z); dip = Math.max(dip, m.nodes.head.rotation.x); lo = Math.min(lo, m.lit); if (m.lit < 0.8 && was >= 0.8) dims++; was = m.lit; });
    expect(back).toBeCloseTo(0.15, 2); expect(dip).toBeGreaterThan(0.45); expect(lo).toBeGreaterThanOrEqual(0.6); expect(lo).toBeLessThan(0.65);
    expect(dims).toBeGreaterThanOrEqual(7);                 // 9 a second
    tick(m, 6); expect([m.lit, m.model.position.z, m.nodes.head.rotation.x].map((v) => +v.toFixed(5))).toEqual([1, 0, 0]);
  });
  test('the flight: 60 m straight up in 2.5 s, faster and faster, at most 24 sparks; `s` is metres a second', () => {
    const g = stub(), m = g.add({ x: 4, y: 32, z: 5 });
    m.fly(new THREE.Vector3(4, 92, 5), { dur: 2.5 }); const ys = [];
    tick(m, 150, () => { ys.push(m.pos.y); expect([m.pos.x, m.pos.z]).toEqual([4, 5]); });
    const v = ys.slice(1).map((y, i) => y - ys[i]);
    expect(ys.at(-1)).toBeCloseTo(92, 4); expect(v.every((x, i) => i === 0 || x >= v[i - 1] - 1e-6)).toBe(true);
    expect(ys[29]).toBeLessThan(35);                        // half a second in he is still by the ledge
    expect(g.sparks.length).toBe(S.SPARKS); expect(S.SPARKS).toBe(24);
    m.fly(new THREE.Vector3(4, 92, 12), { s: 2 }); tick(m, 60); expect(m.pos.z).toBeCloseTo(7, 1);
  });
});

describe('where he hovers (js/scene-spot.js): in sight from anywhere on the top of the flight', () => {
  const deck = (id, ax, az, bx, bz, h0, h1, w) => { const len = Math.hypot(bx - ax, bz - az); return { id, ax, az, bx, bz, dx: (bx - ax) / len, dz: (bz - az) / len, len, w, h0, h1, arch: 0 }; };
  // steps/M09-M12.md R40 round the top of the fourth flight (0, 0, 0): the ledge 6 m up and 3.1 m aside, the fifth and the sixth flight, their landing, the walkway over his head
  const q = 1.2 / Math.SQRT2, L = { x: 3, y: 6, z: 0.9 }, ledge = deck('ledge', L.x + q, L.z - q, L.x - q, L.z + q, 6, 6, 3);
  const R40 = [ledge, deck('walkway', -0.6, 0, 2.2, 0, 6, 6, 1.2), deck('f6', 0, -7, 0, 0, 3, 6, 1.2), deck('f5', 1.4, 0, 1.4, -7, 0, 3, 1.2), deck('landing', 0.7, -7, 0.7, -8.6, 3, 3, 2.6)];
  /** the deck a line really goes through, by walking along it: nothing of js/scene-spot.js */
  const through = (decks, a, p) => {
    for (const b of decks) for (let k = 0; k <= 1; k += 0.002) {
      const x = a.x + (p.x - a.x) * k - b.ax, y = a.y + (p.y - a.y) * k, z = a.z + (p.z - a.z) * k - b.az, t = (x * b.dx + z * b.dz) / b.len, h = b.h0 + (b.h1 - b.h0) * t;
      if (t >= 0 && t <= 1 && Math.abs(z * b.dx - x * b.dz) <= b.w / 2 && y <= h && y >= h - 0.3) return b.id;
    }
    return null;
  };
  // his eye 0.88 m over every place within the 2 m where he can stand: the landing, down the fourth flight, up the foot of the fifth
  const eyes = [], put = (x, y, z) => { if (Math.hypot(x, z) <= 2) eyes.push({ x, y: y + 0.88, z }); };
  for (let x = -0.5; x <= 2; x += 0.25) for (let z = 0; z <= 1.6; z += 0.2) put(x, 0, z);
  for (let z = -2; z < 0; z += 0.2) for (const e of [-0.5, 0, 0.5]) { put(e, (z * 3) / 7, z); put(1.4 + e, (-z * 3) / 7, z); }
  test('all of him, and all his way up, from every place where the scene can start; the ledge alone or the whole stair', () => {
    expect(eyes.length).toBeGreaterThan(120);
    for (const bridges of [[ledge], R40]) for (const eye of eyes) {
      const s = hoverSpot({ bridges }, eye, L, { out: 1.6, up: 60, h: 1 }), bad = [];
      for (const y of [0.1, 0.7, 1.4]) { const b = through(bridges, eye, { x: s.x, y: L.y + y, z: s.z }); if (b) bad.push(b + ' ' + y); }
      for (let up = 0.5; up <= 60; up += up < 4 ? 0.5 : 4) { const b = through(bridges, eye, { x: s.x + s.slant.x * up, y: L.y + up + 0.7, z: s.z + s.slant.z * up }); if (b) bad.push(b + ' up ' + up); }
      const way = through(bridges, { x: s.x, y: L.y - 0.3, z: s.z }, { x: s.x + s.slant.x * 60, y: L.y + 60, z: s.z + s.slant.z * 60 });
      // to that eye he goes straight up: he drifts neither left nor right
      const side = (s.x - eye.x) * s.slant.z - (s.z - eye.z) * s.slant.x, d = Math.hypot(s.x - eye.x, s.z - eye.z);
      expect({ eye, clear: s.clear, bad, way, side: Math.abs(side) < 1e-9, over: d < SPOT.off - 1e-6, far: Math.hypot(s.x - L.x, s.z - L.z) > 5 }).toEqual({ eye, clear: true, bad: [], way: null, side: true, over: false, far: false });
    }
  });
  test('toward Pip and plumb where nothing is in the way; not into the Tower\'s wall; where nowhere is clear it says so', () => {
    const a = hoverSpot({ bridges: [] }, { x: -5, y: 0.88, z: 0.9 }, L, { out: 1.6, up: 60 });
    expect([a.x, a.z, a.slant.x, a.slant.z, a.clear].map((v) => (typeof v === 'number' ? +v.toFixed(6) : v))).toEqual([1.4, 0.9, 0, 0, true]);
    // a round wall by the ledge: from the north the best place would be in it
    const C = { x: 7.4, z: -3.5, r: 4.5 }, wall = (ax, ay, az, bx, by, bz, r) => { for (let k = 0; k <= 1; k += 0.005) if (Math.hypot(ax + (bx - ax) * k - C.x, az + (bz - az) * k - C.z) < C.r + r && ay + (by - ay) * k < 16) return k; return 1; };
    const eye = { x: 0, y: 0.03, z: -1.99 }, b = hoverSpot({ bridges: R40, probeSegment: wall }, eye, L, { out: 1.6, up: 60 });
    expect(b.clear).toBe(true); expect(Math.hypot(b.x - C.x, b.z - C.z)).toBeGreaterThan(C.r + 0.25);
    // a roof over everything
    expect(hoverSpot({ bridges: [deck('roof', -30, 0, 30, 0, 5, 5, 60)] }, eye, L, { out: 1.6, up: 60 }).clear).toBe(false);
  });
  test('a line and a deck: under it, over it, past its edge, along a slope', () => {
    const d = R40[1], at = (x, y, z) => ({ x, y, z });
    expect(deckHit(d, at(0, 0, 0), at(0, 9, 0))).toBe(true); expect(deckHit(d, at(0, 0, 0), at(0, 5, 0))).toBe(false); expect(deckHit(d, at(0, 7, 0), at(1, 9, 0))).toBe(false);
    expect(deckHit(d, at(0, 0, 0.7), at(0, 9, 0.7))).toBe(false); expect(deckHit(d, at(0, 0, 0.7), at(0, 9, 0.7), 0.2)).toBe(true);
    const f6 = R40[2]; expect(deckHit(f6, at(0, 3.5, -3.5), at(0, 5, -3.5))).toBe(true); expect(deckHit(f6, at(0, 0, -6.9), at(0, 2.5, -6.9))).toBe(false); expect(deckHit(f6, at(0, 0, -6.9), at(0, 3.5, -6.9))).toBe(true);
    expect(inSight({ bridges: R40 }, at(0, 0.88, 0), at(0.48, 6.7, 0.14))).toBe(false);          // where he hovered before: behind the walkway
  });
  test('the flight drifts with him by his slant, and only straight up', () => {
    const m = stub().add({ x: 1, y: 6, z: 2, slant: { x: 0.1, z: -0.2 } });
    m.fly(new THREE.Vector3(1, 66, 2), { dur: 1 }); tick(m, 61); expect(m.pos.toArray().map((v) => +v.toFixed(4))).toEqual([7, 66, -10]);
    m.fly(new THREE.Vector3(9, 70, 2), { dur: 1 }); tick(m, 61); expect(m.pos.toArray()).toEqual([9, 70, 2]);
  });
});

describe('the glimpse (ch8-thief)', () => {
  const def = getScene('ch8-thief');
  test('starts at the top of the Tower\'s fourth flight, once, after the knock; its save is one flag and a page', () => {
    expect(def).toMatchObject({ realm: 'duskwick', start: 'enter:w:site:towerF4', r: 2, when: ['flag:towerKnocked', '!flag:thiefSeen', 'calm'], after: ['set:thiefSeen', 'journal:thief'], skippable: true, replay: true });
    expect(walkIns().filter((d) => d.realm === 'duskwick')).toEqual([def]);
    const s = { ...freshState(CFG.seed), flags: {} }, ctx = { calm: true };
    expect(canStart(def, s, ctx)).toBe(false);
    apply(s, TOWER_DOOR.set); expect(s.flags.towerKnocked).toBe(true);
    expect(canStart(def, s, {})).toBe(false); expect(canStart(def, s, ctx)).toBe(true);
    const evs = apply(s, new SceneRun(def).skipRest(s));
    expect(evs).toEqual([{ ev: 'flag', key: 'thiefSeen', value: true }, { ev: 'journal', id: 'thief' }]);
    expect(canStart(def, s, ctx)).toBe(false);
    expect(new SceneRun(def, { replay: true }).skipRest(s)).toEqual([]);
    expect(normalize(structuredClone(s)).flags).toMatchObject({ towerKnocked: true, thiefSeen: true });
    for (const k of ['towerKnocked', 'thiefSeen']) expect(matchFlag(k).kind).toBe('story');
  });
  test('the step\'s beats in its order; it is staged in its own land', () => {
    expect(def.steps.map((x) => x.emit || x.shot || x.anim || (x.say ? 'say' : 'wait'))).toEqual(['sfx.mote', 'spawn', 'wide', 'startle', 'actor.path', 'wait', 'sky.streak', 'despawn', 'say']);
    expect(def.steps[1]).toMatchObject({ model: 'mote', at: 'w:site:towerLedge', out: 'w:site:towerPerch', state: 'cloaked' });
    expect(def.steps[2]).toMatchObject({ at: 'actor:thief', from: 'w:site:towerView' });   // (a place of its own: from Pip's eye the stair is before him)
    expect(def.steps[4]).toMatchObject({ to: 'xyz:+0,+60,+0', dur: 2.5, go: true });
    expect(t(def.steps[8].t)).toBe('A little cloaked light, and then nothing. It went straight up.');
    expect(staged(def)).toBe(false);   // (it takes Pip where he stands)
    for (const a of ['xyz:+0,+60,+0', 'xyz:1,-2,3.5', 'w:site:towerLedge']) expect(ANCHOR_RE.test(a)).toBe(true);
    for (const a of ['xyz:++1,2,3', 'xyz:1,2']) expect(ANCHOR_RE.test(a)).toBe(false);
    // time to read the card: at the shipped 52 characters a second, then at least three seconds
    expect(def.steps[8].wait - t(def.steps[8].t).length / 52).toBeGreaterThan(3);
  });
  test('nothing in the game says his name before he does', () => {
    const page = [def.title, 'cc.scene.thief.1', 'cc.journal.thief', 'cc.journal.thief.name', 'cc.tower.door'];
    for (const id of page) { expect(has(id)).toBe(true); expect(t(id)).not.toMatch(/\bmote\b/i); }
  });
});

describe('the Friends page', () => {
  test('there once he was seen, as the Lamp Thief, in no count of the Bestiary', () => {
    const s = { ...freshState(CFG.seed), flags: {} }, n = tally(s);
    expect(friends(s)).toEqual([]);
    s.flags.thiefSeen = true;
    expect(friends(s).map((f) => f.id)).toEqual(['thief']);
    expect(t(friend('thief').name)).toBe('The Lamp Thief');
    expect(t(friend('thief').note)).toBe('The Lamp Thief. A little cloaked light, seen once, going up. I have started a page. It is mostly a drawing of up.');
    expect(tally(s)).toEqual(n); expect(entries(s).some((e) => /thief|mote/.test(e.key))).toBe(false);
    expect(parseEffect('journal:thief')).toEqual({ effect: 'journal:thief', kind: 'journal', id: 'thief' });
    expect(() => parseEffect('journal:')).toThrow();
    for (const f of FRIENDS) { expect(cond(freshState(CFG.seed), f.when)).toBe(false); for (const l of f.lands) expect(has('ui.realm.' + l)).toBe(true); }
  });
  test('the paintings: sizes and byte limits (steps/M09-M12.md S-090), core files, at most 300 KB in all', () => {
    const w = {}; new Function('window', readFileSync(join(ROOT, 'assets/manifest.js'), 'utf8'))(w);
    const { ui, billboards } = w.ASSET_MANIFEST, KB = 1024;
    const rows = [['portrait_mote_cloaked', ui, 512, 60], ['portrait_mote', ui, 512, 60], ['portrait_mote_cross', ui, 512, 60], ['portrait_mote_bright', ui, 512, 60], ['card_mote', ui, 384, 40], ['fx_mote_glow', billboards, 256, 20]];
    let sum = 0;
    for (const [k, sec, px, kb] of rows) {
      const e = sec[k], f = join(ROOT, e.src), b = readFileSync(f); sum += statSync(f).size;
      const x = b.toString('latin1', 12, 16) === 'VP8X' ? [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)] : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
      expect({ k, x, realm: e.realm, small: statSync(f).size <= kb * KB }).toEqual({ k, x: [px, px], realm: undefined, small: true });
      if (k !== 'card_mote') expect(b.toString('latin1', 12, 16)).toBe('VP8X');   // with an alpha channel
    }
    expect(sum).toBeLessThanOrEqual(300 * KB);
  });
});
