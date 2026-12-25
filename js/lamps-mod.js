// Module stiltLamps (S-091b, the Lamp Round; docs/roadmap/bible/story.md#set-pieces, atlas-isles.md#duskwick-wickhaven): Wickhaven's eight stilt lamps. The data is js/realms/duskwick/stories.js, the rules js/lamp-round.js, the posts
// W.storyMarks (js/realms/isle-finds.js placeIsleStories); every other land and home have none, and then this does nothing.
//  - A lamp is cold until Pip kindles it (`Kindle · Lamp`, his Lantern up; with it down the lamp only says what it wants), and then burns for good: S.flags `cc.lamp<n>`, their number `cc.lamps`. The
//    flame takes over LAMP.take s, a note of a rising tune sounds (one higher with every lamp, whichever it is), the two moths that belong to it wake, and it is saved.
//    By day a lit lamp burns low; from LAMP.eve o'clock on it burns up, one after the other from the jetty on, until LAMP.morn. Glass and glow are module kit's (Beacon.drive: no draw call more
//    for all eight than for one), their light on the planks the sky's lamps' (W.lamps: its pool of four goes to the nearest).
//  - W.lampNext: the nearest lamp that is still cold, what the quest's step points at (js/content/quests/duskwick.js `before`) and where Flick flies: while the round is on she keeps LEAD.ahead m ahead of Pip
//    on the straight line to it, and hovers beside it once he is there. She calls to him when he has come, and again when half of them burn (her lines: js/content/dialogue/duskwick.js).
//  - All eight: the scene ch8-lampround (js/content/scenes/duskwick.js) starts by itself and sets cc.lampRound. Until then Granny Wick sleeps in the Long House (js/content/folk.js PLACES), and its door answers a knock;
//    from then on it stands open.
//  - A save that is past Granny Wick already (settle) has the town lit, without a word.
//  game.stiltLamps: { list, next, pulse(), spread(at), door(on | null) } (the scene's hands on it: js/cutscenes.js). G.debug.duskwick: lightAll() → Promise: Pip put before each cold lamp in turn, and a
//  real Use; unlightAll(): all cold again, the quest back at Granny Wick; lamps().
import * as THREE from 'three';
import { G, sfx } from './core.js';
import { test } from './cond.js';
import { EV } from './events.js';
import { JETTY_LAMP } from './props-kit.js';
import { ALL, LAMP, PAST, ROUND, burnAt, flag, lampsLit, lightLamp, nextLamp, roundOn, settle } from './lamp-round.js';
import { LAMPS, LONG_DOOR, awake, lampFlag } from './realms/duskwick/stories.js';
import { longHouseDoor } from './realms/props/duskwick-landmarks.js';
import { U, meshWithOutline, sharedOutline, toonMat } from './toon.js';
import { t } from './text/index.js';
import { clamp, len2, smoothstep } from './util.js';
import { shapeDist } from './world-collide.js';

/** Flick: how far ahead of Pip she keeps, how high over the planks she flies there and beside a lamp, how near a lamp he is then; from how far off she comes to him, how near she calls, and how long after what */
export const LEAD = { ahead: 3, high: 0.55, perch: 2.05, by: 4, side: 0.85, town: 62, call: 4.4, wait: [1.1, 2.2] };
/** the round of light on the planks: how wide (m), and the squares it is laid in */
const POOL = { r: 3.6, cell: 0.24 };
/** the door swings over `t` s to `open` rad */
const DOOR = { t: 1.35, open: 2.86 };
/** who is awake by which lamps: { a Wickling's id: the condition } */
const AWAKE = Object.fromEntries(['taper', 'mallow', 'dimmity', '1', '2', '3'].map((id) => ['wickling_' + id, awake(id)]));
const _p = { x: 0, z: 0 };

export default {
  name: 'stiltLamps',
  attach(game) {
    this.game = game;
    game.stiltLamps = this;
    this.list = []; this.next = null; this.use = null; this.leaf = null; this.group = null; this.pools = null;
    this.awake = new WeakMap();   // each Wickling as she was last told to be: a new World builds them drowsy
    game.events.on(EV.INTERACT, (p) => { if (p && p.target && p.target.lamp && p.target.wont) game.ui.hint('lamp', t('cc.lamp.hint')); });
    game.events.on(EV.SCENE_END, (p) => { if (p && p.id === 'ch8-lampround' && !p.replay) { game.syncFolk(true); this.sync(); } });
    if (game.registerDebug) game.registerDebug('duskwick', { lightAll: () => this.lightAll(), unlightAll: () => this.unlightAll(), lamps: () => this.list.map((l) => ({ n: l.n, lit: l.lit, k: +l.k.toFixed(3), level: +l.level.toFixed(3), glow: +l.drive.glow.toFixed(3) })) });
    this.onWorld(game.world);
  },
  /** the lamps of world W, each with its place in what draws and lights it; and the Long House's door */
  onWorld(W) {
    this.free();
    const game = this.game, marks = ((W && W.storyMarks) || []).filter((m) => m.kind === 'lamp');
    this.list = marks.map((m) => {
      const row = LAMPS.find((l) => l.n === m.n), drive = { lit: 0, glow: 0, swell: 1, warm: 0.85 }, b = game.kit.beacon(m.post || m.id), l = { n: m.n, id: m.id, x: m.x, y: m.y, z: m.z, i: m.n - 1, wakes: row.wakes, lit: false, k: 0, level: LAMP.low, flare: 0, drive, eve: null };
      if (b) b.drive = drive;
      l.lamp = { id: m.id, x: m.x, y: m.y, z: m.z, rot: inward(W, m), out: 0.6, light: 2.05, color: LAMP.color, reach: LAMP.reach, decay: 1.25, power: 0, bare: true };   // (before the post and under the cage: in them it would bleach the wood and the brass)
      l.use = (W.interact || []).find((q) => q.lamp === m.id) || null;
      if (l.use) { l.use.fx = { x: m.x, y: m.y + JETTY_LAMP.glass, z: m.z }; l.use.soft = true; l.use.light = () => this.kindled(l); }
      return l;
    });
    if (W && W.lamps) W.lamps = W.lamps.filter((q) => !q.bare);   // (this World was here before: they come again as they burn)
    this.next = null; this.pulseT = Infinity; this.since = 0; this.doorSet = null; this.t = 0; this.called = {};
    this.use = this.list.length ? (W.interact || []).find((q) => q.kind === 'door' && q.house === 'Long') || null : null;
    this.house = this.list.length ? (W.props || []).find((p) => p.type === 'duskwick_long_house') : null;
    if (this.house) this.buildDoor(this.house);
    if (this.list.length) this.buildPools(W);
    // what Flick keeps clear of: the mast and the Long House
    this.round = this.house ? [[...((q) => [q.x, q.z])((W.props || []).find((p) => p.type === 'duskwick_wick_mast') || { x: 1e4, z: 1e4 }), 1.9], [this.house.x, this.house.z - 2, 6], [this.house.x, this.house.z + 3, 6]] : [];
    this.sync();
  },
  onSession() { this.called = {}; this.next = null; this.pulseT = Infinity; this.doorSet = null; this.sync(); },
  onTitle() { this.sync(); },
  free() {
    if (this.pools) { const q = this.pools.mesh; q.removeFromParent(); q.geometry.dispose(); q.material.dispose(); this.pools = null; }
    if (this.group) { this.group.removeFromParent(); for (const o of this.own) o.dispose(); this.group = null; this.leaf = null; }
    for (const l of this.list) if (l.use) l.use.light = null;
    this.list = [];
  },
  /** the round of light each lamp throws on the planks about it, and on them only (the real lights go to the four nearest): small squares of deck, one mesh for all eight */
  buildPools(W) {
    const pos = [], at = [], idx = [], c = POOL.cell, n = Math.ceil(POOL.r / c);
    for (const l of this.list) for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) {
      const q = [[0, 0], [0, 1], [1, 1], [1, 0]].map(([a, b]) => [l.x + (i + a) * c, l.z + (j + b) * c]), y = q.map(([x, z]) => W.bridgeAt(x, z));
      if (y.includes(null) || q.every(([x, z]) => len2(x - l.x, z - l.z) > POOL.r)) continue;
      const o = pos.length / 3;
      q.forEach(([x, z], k) => { pos.push(x, y[k] + 0.03, z); at.push((x - l.x) / POOL.r, (z - l.z) / POOL.r, l.i); });
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const geo = new THREE.BufferGeometry(), how = new Float32Array(ALL);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3)); geo.setIndex(idx); geo.computeBoundingSphere();
    const mat = new THREE.ShaderMaterial({
      name: 'lampPool', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uHow: { value: how }, uNight: U.uNight },
      vertexShader: `attribute vec3 aAt; uniform float uHow[${ALL}]; varying vec2 vAt; varying float vK; varying float vD;
        void main() { vAt = aAt.xy; vK = uHow[int(aAt.z + 0.5)]; vec4 mv = viewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uNight; varying vec2 vAt; varying float vK; varying float vD;
        void main() { float d = length(vAt); if (d > 1.0 || vK < 0.004) discard; float s = 1.0 - d; gl_FragColor = vec4(1.0, 0.56, 0.2, vK * mix(0.05, 0.42, uNight) * s * s * (1.0 + 0.6 * s) * (1.0 - smoothstep(120.0, 200.0, vD)));
        #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'lamp pools'; mesh.renderOrder = 2; mesh.raycast = () => {}; mesh.matrixAutoUpdate = false; mesh.userData.warm = true; mesh.userData.cull = { dist: Infinity };
    this.pools = { mesh, how };
    this.game.scene.add(mesh);
  },
  /** the way into the Long House: what is seen of its room, and its round door on its hinge */
  buildDoor(h) {
    const m = longHouseDoor(), mat = toonMat({ occ: true, glow: true, nightGlow: true, glowBase: 0.35 }), g = (this.group = new THREE.Group());
    this.own = [mat, m.room.geo, m.room.ol, m.leaf.geo, m.leaf.ol].filter(Boolean);
    this.room = meshWithOutline(m.room, mat, null, { cast: false, receive: true });
    this.leaf = meshWithOutline(m.leaf, mat, sharedOutline('prop'), { cast: true, receive: true });
    this.leaf.position.set(...m.hinge);
    g.add(this.room, this.leaf); g.name = 'long house door';
    g.position.set(h.x, h.y, h.z); g.rotation.y = h.rot || 0;
    g.traverse((o) => { o.userData.warm = true; });
    g.userData.cull = { dist: 90, fade: 0 };
    this.game.scene.add(g);
    this.swing(0);
  },
  swing(k) {
    this.doorK = k;
    if (!this.group) return;
    this.room.visible = this.leaf.visible = k > 0;   // (shut, the house's own painted one is there)
    this.leaf.rotation.y = -DOOR.open * smoothstep(0, 1, k);
  },
  /** everything at once as the save has it: a new session, a new World, the title */
  sync() {
    const S = this.game.state === 'title' ? null : this.game.S;
    settle(S);
    for (const l of this.list) { l.lit = flag(S, lampFlag(l.n)); l.k = l.lit ? 1 : 0; l.flare = 0; l.eve = null; this.shine(l); }
    this.swing(this.doorOpen() ? 1 : 0);
    this.wakeAll(S);
    this.offer(S);
  },
  /** the Wicklings as the save has them, told once each time it changes: whoever was woken in the picture (NPC.wake) is left to it */
  wakeAll(S) {
    for (const n of this.game.npcs) {
      const when = AWAKE[n.id];
      if (!when) continue;
      const on = !!S && test(S, when);
      if ((this.awake.get(n) || false) === on) continue;
      this.awake.set(n, on);
      if (n.wakeT === Infinity) n.setDrowsy(!on);
    }
  },
  /** what Use offers: a lamp that burns nothing, a cold one what it wants while the Lantern is down; the Long House's door a knock while it is shut */
  offer(S) {
    const L = this.game.lantern, up = !!(L && L.on);
    for (const l of this.list) if (l.use) { l.use.off = l.lit; l.use.wont = up ? null : l.use.no; }
    if (this.use) this.use.off = flag(S, ROUND);
    const cold = this.list.filter((l) => !l.lit), p = this.game.player ? this.game.player.pos : null, W = this.game.world;
    const was = this.next;
    this.next = p && cold.length ? nextLamp(cold, p.x, p.z, this.next) : null;
    if (W && this.list.length) W.lampNext = this.next || W.lampNext || this.list[0];
    if (was !== this.next && this.game.ui) this.game.ui.markersDirty = true;
  },
  // ------------------------------------------------------------------ a lamp is lit
  /** Use on cold lamp l with the Lantern up (js/tools/lantern.js kindle) → was it dark? */
  kindled(l) {
    const g = this.game, S = g.S, n = S && !l.lit ? lightLamp(S, l.n) : 0;
    if (!n) return false;
    l.lit = true; l.k = 0; l.flare = 1; l.use.off = true; this.since = 0;
    const at = { x: l.x, y: l.y + JETTY_LAMP.glass, z: l.z }, calm = g.calmFx(), p = g.player.pos;
    // the light goes over from his Lantern in a little arc
    for (let i = 0, m = calm ? 4 : 10; i < m; i++) g.later(i * 0.035, () => { const k = i / (m - 1); g.fx.sparkle(p.x + (at.x - p.x) * k, p.y + 1 + (at.y - p.y - 1) * k + 0.5 * Math.sin(k * Math.PI), p.z + (at.z - p.z) * k, 0xffd98a, 1, 0.06); });
    sfx('lampNote', { n, ...at });
    // he looks up at it: over his head it is out of the picture (first person)
    if (g.view.mode === 'fp') g.view.faceTo(l.x, l.y + 2.1, l.z, { dur: 0.45, hold: 0.5, give: 0.2 });
    // the two that belong to it, the nearer first
    const near = l.wakes.map((id) => g.npcs.find((q) => q.id === 'wickling_' + id)).filter(Boolean).sort((a, b) => len2(a.pos.x - l.x, a.pos.z - l.z) - len2(b.pos.x - l.x, b.pos.z - l.z));
    near.forEach((q, i) => { this.awake.set(q, true); q.wake(0.55 + 0.4 * i); });
    const F = g.npcs.find((q) => q.id === 'flick');
    if (F && F.flight) { F.bounce(3.4); F.spread(0.15); }
    g.ui.selfFloater(t('cc.lamp.lit', { n }), '#ffe2a0');
    g.ui.updateHud(S);
    this.offer(S);
    g.save(true);
    return true;
  },
  // ------------------------------------------------------------------ the scene's hands (js/cutscenes.js)
  /** all of them burn up once, in the order of the walk */
  pulse() { this.pulseT = 0; this.sounded = 0; },
  /** every moth of the town opens her wings, the nearer to `at` the sooner */
  spread(at) { for (const n of this.game.npcs) if (n.moth && n.id !== 'wick') n.spread(Math.min(1.2, len2(n.pos.x - at.x, n.pos.z - at.z) * 0.022)); sfx('wingBuzz', { x: at.x, y: at.y, z: at.z, rate: 0.8 }); },
  /** the Long House's door for the picture: shut at once (false), or swinging open (true); null: as the save has it */
  door(on) {
    this.doorSet = on;
    if (on) { const h = LONG_DOOR; sfx('doorOld', { x: h.x, y: 3, z: h.z }); } else this.swing(this.doorOpen() ? 1 : 0);
  },
  doorOpen() { return this.doorSet ?? flag(this.game.S, ROUND); },
  // ------------------------------------------------------------------ each step
  afterStep(dt) {
    const g = this.game, S = g.S;
    if (!this.list.length || !S) return;
    if (settle(S)) { this.sync(); g.save(true); }
    this.t += dt; this.since += dt;
    this.offer(S);
    this.wakeAll(S);
    const h = g.shownHour, pt = (this.pulseT += dt), p = g.player.pos, step = dt / LAMP.ease;
    for (const l of this.list) {
      const on = flag(S, lampFlag(l.n)), want = burnAt(h, l.n);
      if (on !== l.lit) { l.lit = on; l.k = on ? 1 : 0; }   // (a debug call, a save put in place)
      if (l.lit) l.k = Math.min(1, l.k + dt / LAMP.take);
      // the evening comes: they burn up one by one, and whoever is about hears it
      if (l.eve !== null && want === 1 && l.eve < 1 && l.lit && flag(S, ROUND) && !g.cutscene) {
        l.flare = 0.8;
        if (len2(p.x - l.x, p.z - l.z) < LAMP.hear) { sfx('lampNote', { n: l.n, x: l.x, y: l.y + 2.8, z: l.z, vol: 0.45 }); g.fx.sparkle(l.x, l.y + JETTY_LAMP.glass, l.z, 0xffd98a, g.calmFx() ? 1 : 3, 0.2); }
      }
      l.eve = want;
      l.level += clamp(want - l.level, -step, step);
      l.flare = Math.max(0, l.flare - dt / LAMP.flare);
      this.shine(l, pt - (l.n - 1) * LAMP.gap);
    }
    if (this.pools) this.pools.mesh.visible = this.list.some((l) => l.k > 0);
    if (pt < ALL * LAMP.gap + LAMP.pulse) while (this.sounded < ALL && pt >= this.sounded * LAMP.gap) {
      const n = ++this.sounded, l = this.list.find((q) => q.n === n);
      if (l && l.lit) { sfx('lampNote', { n: l.n }); g.fx.sparkle(l.x, l.y + JETTY_LAMP.glass, l.z, 0xffd98a, g.calmFx() ? 2 : 6, 0.45); }
    }
    const to = this.doorOpen() ? 1 : 0;
    if (this.doorK !== to) this.swing(clamp(this.doorK + (to ? dt : -dt) / DOOR.t, 0, 1));
    this.guide(S, p);
  },
  /** lamp l as it burns now: its glass and glow (module kit), its light (the sky's); pt: s into its own swell in the scene */
  shine(l, pt = -1) {
    const D = l.drive, W = this.game.world, swell = pt > 0 && pt < LAMP.pulse ? Math.sin((pt / LAMP.pulse) * Math.PI) : 0, hot = 0.7 * Math.sin(Math.PI * Math.min(1, l.flare)) + 1.5 * swell;
    D.lit = l.k; D.swell = 1.12 + 0.3 * (l.level - LAMP.low) + 0.5 * hot + 0.5 * swell;
    D.glow = l.k * (0.5 + 0.6 * l.level + 0.5 * hot);
    if (this.pools) this.pools.how[l.i] = l.k * (l.level + 0.45 * hot);
    l.lamp.power = LAMP.power * l.k * (l.level + 0.5 * hot);
    const list = W && W.lamps, i = list ? list.indexOf(l.lamp) : -1;
    if (list && l.k > 0 && i < 0) list.push(l.lamp); else if (i >= 0 && l.k <= 0) list.splice(i, 1);
  },
  // ------------------------------------------------------------------ Flick shows him the way
  guide(S, p) {
    const g = this.game, F = g.npcs.find((q) => q.id === 'flick'), l = this.next;
    if (!F) return;
    if (!roundOn(S) || !l) {   // over: home she flies, and lands
      if (!F.flight) return;
      const y = g.world.ground(F.home.x, F.home.z);
      if (len2(F.pos.x - F.home.x, F.pos.z - F.home.z) < 0.12 && F.pos.y - y < 0.05) { F.flight = null; F.lift = 0; F.pos.y = y; } else if (!g.cutscene) Object.assign(F.flight, { x: F.home.x, z: F.home.z, y: len2(F.pos.x - F.home.x, F.pos.z - F.home.z) > 1.5 ? l0(this) + LEAD.high : y, face: null });
      return;
    }
    if (g.state !== 'play') return;
    const f = F.flight || (F.flight = { x: F.pos.x, y: F.pos.y, z: F.pos.z, face: null }), d = len2(l.x - p.x, l.z - p.z), bob = g.calmFx() ? 0 : 0.09 * Math.sin(this.t * 2.6), deck = l0(this);
    if (len2(p.x - this.list[0].x, p.z - this.list[0].z) > LEAD.town) { f.x = F.home.x; f.z = F.home.z; f.y = deck + LEAD.high + bob; f.face = null; }   // (he has left the town: she waits on the square)
    else if (d > LEAD.by) {
      _p.x = p.x + ((l.x - p.x) / d) * LEAD.ahead; _p.z = p.z + ((l.z - p.z) / d) * LEAD.ahead;
      for (const [x, z, r] of this.round) { const q = len2(_p.x - x, _p.z - z); if (q < r) { const k = r / (q || 1); _p.x = x + (_p.x - x) * k; _p.z = z + (_p.z - z) * k; } }
      f.x = _p.x; f.z = _p.z; f.y = deck + LEAD.high + bob; f.face = null;
    } else {   // beside it, on the far side from him, up by its glass
      const ux = (l.x - p.x) / (d || 1), uz = (l.z - p.z) / (d || 1);
      f.x = l.x + ux * 0.35 + uz * LEAD.side; f.z = l.z + uz * 0.35 - ux * LEAD.side; f.y = deck + LEAD.perch + bob; f.face = d > 2.2 ? null : l;
    }
    this.call(S, F, p);
  },
  /** she has something to say: when he has come, and when half of them burn. Once each, in a quiet moment, when she is by him */
  call(S, F, p) {
    const g = this.game, what = !flag(S, 'met:flick') ? 0 : lampsLit(S) >= ALL / 2 && !flag(S, 'seen:cc.flick.half') ? 1 : -1;
    if (what < 0 || this.called[what] || this.since < LEAD.wait[what] || len2(F.pos.x - p.x, F.pos.z - p.z) > LEAD.call) return;
    const N = g.ui.notices;
    if (!g.playing || g.player.state !== 'normal' || (N && N.bannerUp) || !g.sceneCtx().calm || g.sceneQueue.length) return;
    this.called[what] = true;
    g.interact({ o: F, kind: 'npc', x: F.pos.x, y: F.pos.y, z: F.pos.z, px: F.pos.x, py: F.pos.y + F.height * 0.62, pz: F.pos.z });
  },
  // ------------------------------------------------------------------ G.debug.duskwick
  async lightAll() {
    const g = this.game, D = G.debug, run = (n) => D.advance(n, 1 / 60, { render: false }), out = [];
    const quiet = () => { for (let i = 0; i < 60 && g.ui.dlg; i++) { D.press('interact', 0); run(6); } };
    for (const l of this.list) {
      if (l.lit) continue;
      let ok = false;
      for (let k = 0; k < 24 && !ok; k++) {
        const a = (k / 24) * Math.PI * 2, x = l.x + Math.sin(a) * 1.7, z = l.z + Math.cos(a) * 1.7;
        if (!g.world.walkable(x, z) || g.world.bridgeAt(x, z) === null || g.world.collidersSome(x, z, 0.5, (c) => (c.kind === 'rail' || c.kind === 'pot') && shapeDist(c, x, z) < 0.5)) continue;
        D.teleport(x, z, Math.atan2(l.x - x, l.z - z), 0); g.lantern.raised = true; run(2);
        for (let i = 0; i < 4 && !(g.target && g.target.o === l.use); i++) { quiet(); D.aimAt(l.x, l.y + 2, l.z); run(3); }
        ok = !!g.target && g.target.o === l.use && !l.use.wont;
      }
      if (!ok) return { ok: false, why: 'lamp ' + l.n + ' never became the Use target', lit: out };
      D.press('interact', 0); run(70); quiet();
      if (!l.lit) return { ok: false, why: 'lamp ' + l.n + ' did not catch', lit: out };
      out.push(l.n);
    }
    return { ok: true, lit: out, lamps: g.S.flags['cc.lamps'] || 0 };
  },
  unlightAll() {
    const S = this.game.S;
    if (!S) return false;
    for (const k of [ROUND, 'cc.lamps', 'scene:ch8-lampround', 'seen:cc.flick.half', ...LAMPS.map((l) => lampFlag(l.n))]) delete S.flags[k];
    if (test(S, PAST)) { S.quests['mq-ch8'] = 1; for (const k of ['scene:ch8-granny', 'met:wick', 'ch8']) delete S.flags[k]; }
    this.called = {}; this.doorSet = null; this.awake = new WeakMap(); for (const n of this.game.npcs) if (AWAKE[n.id]) n.setDrowsy(true);
    this.sync(); this.game.syncFolk(true); this.game.ui.markersDirty = true;
    return true;
  },
};
/** the way from lamp m to the middle of the planks round it, as W.lamps has a lamp's (js/sky.js: 0 is +x, a quarter turn is -z) */
function inward(W, m) {
  let x = 0, z = 0;
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, u = Math.cos(a), v = -Math.sin(a); if (W.bridgeAt(m.x + u * 1.2, m.z + v * 1.2) !== null) { x += u; z += v; } }
  return Math.atan2(-z, x);
}
/** the planks' height */
const l0 = (m) => m.list[0].y;
