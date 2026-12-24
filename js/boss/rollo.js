// Sir Rollo (S-061a; docs/roadmap/bible/creatures.md#boss-rollo, docs/roadmap/steps/M05-M08.md S-061a): a pill-bug who has rolled the
// root tunnels flat for forty years because nobody told him to stop. The first puzzle-boss: his def, and the module the move runner
// (runner.js) runs for it. His arena is a hall (arena.js): a dungeon room, W.arenas.rollo.
//   roll      he curls up and rocks back while a stripe runs from him to the wall behind Pip; then he rolls until that wall, bonks
//             and lies dizzy: gold.
//   pebbles   he rears up and stamps: circles on the floor, dust from the ceiling, and a pebble into each.
//   sulk      forced as his HP first crosses 75 %, 50 % and 25 % (never in the middle of an opening: it waits for its end). He curls
//             into a ball and does nothing. The sword does not hurt him; it knocks him rolling along the swing (knockPath: off the
//             walls, into a pit-plate), and an arrow on the floor shows where the next hit sends him, gold when that is a plate. In a
//             plate the roots close round him and he pops out dizzy for much longer. Left alone he uncurls and goes on. A sulk never
//             begins beside a plate, nor straight after one: he makes a move first, and trundles off it (SULK_GAP).
// S-061b: his plushie at Miso's and his rematch (Wake, where he naps) are data, like any boss's (rules.js): the rematch is this fight with
// 55 HP and its second half from 75 % on. js/debug/tests/rollo-bots.js plays both and holds them to the bible's balance.
// guard     (S-061b) while he walks and while he rolls his armour is shut: the sword clinks off. Rearing up, getting his breath back or
//             dizzy he is open. So whoever only swings at him gets nowhere, and whoever waits for the bonk loses nothing by it.
// State names: walk, rollWind, roll, stunned (dizzy), pebbleWind, pebbleFall, recover, sulk, plated. The numbers are the def's.
import { Vector3 } from 'three';
import { G, sfx } from '../core.js';
import { emitter } from '../audio-bus.js';
import { hint, hintDone, hintReset, Projectile } from '../entities.js';
import { ROLLO_BALL } from '../models.js';
import { t as text } from '../text/index.js';
import { TAU, clamp, dampAngle, lerp, rand, wrapAngle, Ease } from '../util.js';
import { actors as TA, combat as TC } from '../tune.js';
import { alongPath, arrowLine, knockPath, offPlates, plateGap } from './arena.js';

/** the dungeon his hall is in */
export const ROLLO_REALM = 'under_roots';

export const ROLLO = {
  id: 'under_roots:rollo', realm: ROLLO_REALM, name: 'Sir Rollo', title: 'Tunnel-Flattener of Under the Roots',
  kind: 'puzzle', model: 'boss_rollo', portrait: 'portrait_rollo' /* his painted face in the dialogue box: S-062 */, height: 1.3, r: 1.2, keepOut: 1.7, room: 2.6, restOut: 2 /* napping, his face is low and well before him */,
  hp: 44, enrageAt: 0.5, cool: [1.6, 2.6], coolP2: [1.2, 2.0],
  arena: { anchor: 'rollo', shape: 'rect', seal: 'vines' },
  phases: [
    { below: 1.0, table: [['roll', 45], ['pebbles', 35]] },
    { below: 0.5, table: [['roll', 40], ['pebbles', 30]] },
  ],
  sulkAt: [0.75, 0.5, 0.25],
  guard: ['walk', 'rollWind', 'roll'],
  moves: {
    // lock: the stripe stops turning this long before he goes. open: dizzy from the bonk
    roll: { telegraph: 'stripe', wind: 0.8, lock: 0.4, speed: 8, act: 'toWall', open: 1.2, dmg: 1, threats: 1 },
    // n circles (nP2 once enraged) of radius r: drawn for `wind`, then the pebbles fall for `fall`
    pebbles: { telegraph: 'circles', wind: 1.0, fall: 0.3, r: 1.0, n: 3, nP2: 5, recover: 0.8, dmg: 1, threats: 1 },
    // timeout: he gives up; knock, knockC: metres a hit (the C chop) sends the ball; plateDizzy: dizzy from a pit-plate
    sulk: { telegraph: null, timeout: 12, knock: 3, knockC: 5, plateDizzy: 3.0, dmg: 0, threats: 0 },
  },
  handover: { lines: ['home.handover.rollo.1', 'home.handover.rollo.2', 'home.handover.rollo.3'], title: 'Nobody Said Stop',
    reward: { open: 'r8:D1', flag: 'rolloCalm' }, sit: 'dizzy' },
  // (he naps from the moment Pip has left the dungeon, so what the jetty brought him he says as he is first woken after it: S-067)
  after: { anchor: 'rollo', talk: [{ t: 'home.npc.rollo.after.1', when: '!flag:jettyOpen' }, { t: 'home.npc.rollo.after.2', when: 'flag:jettyOpen' }],
    wake: [{ t: 'home.npc.rollo.after.2', when: 'flag:jettyOpen' }] },
  bestiary: { card: 'card_boss_rollo', lore: 'best.rollo.hoot', tip: 'best.rollo.clover' },
  from: 'wennaAwake',
  plushie: { key: 'under_roots:rollo', name: 'Sir Rollo plushie', price: 100, icon: 'portrait_rollo', desc: text('home.npc.miso.plush.rollo.desc'), got: text('home.npc.miso.plush.rollo.got'), when: 'boss:under_roots:rollo' },
  rematch: { hpK: 1.25, enrage: 0.75, gems: 60, verb: 'Wake' },
};
const M = ROLLO.moves;

/** s: curling up (or out of it); a knock's roll; m off a pit-plate's centre that he drops in; m he sinks into it */
const CURL = 0.4, KNOCK_T = 0.4, PLATE_R = 1.2, SINK = 0.4;
/** he sulks no nearer to a plate's middle than this (m): one plain knock from there never ends in it */
export const SULK_GAP = PLATE_R + M.sulk.knock + 0.2;
/** a plate: the drop (s), the roots closed (s), out again (s) */
const DROP_T = 0.16, HELD_T = 0.7, HOP_T = 0.35;
/** he comes off the wall at v m/s, slowing at k a second: v / k m of it */
const BOUNCE = { v: 8, k: 4.5 };
/** the pebbles: m from Pip they may land (nearest, farthest), never nearer than `clear` in the first phase; m between two circles */
export const PEBBLES = { near: 2, far: 7, clear: 1.6, apart: 2.1 };
/** between two moves he trundles to a spot `want` m from Pip on the hall's inner side of him, at `speed` m/s, never nearer to him than
 *  `back` m: so Pip mostly has a wall behind him, the roll that comes is short and its bonk near enough to reach. (From just
 *  anywhere he would cross the whole hall, and be himself again before Pip got there.) turn: how fast he faces him */
const WALK = { want: 4.6, back: 3.2, speed: 3.0, turn: 4 };
/** his own shape in a GLB: all of its nodes but `ball` (docs/roadmap/steps/M05-M08.md S-061a, the brief) */
const LOAF = ['bands', 'head', 'feelerL', 'feelerR', 'plume'];
/** the states in which he is a ball */
const BALL = new Set(['rollWind', 'roll', 'sulk', 'plated']);
/** the arrow is never shorter than this, its head whole (m); how high the glow round a plate stands (m) */
const ARROW_MIN = 1.4, RING_H = 0.5;
const DUST = 0xc8a888, FREE = ['walk', 'recover', 'rollWind', 'pebbleWind'];

/** where the pebbles land: n points of hall a, PEBBLES.near to far m from Pip at p; `on`: the first right on him. Each is at least
 *  1 m inside the walls, PEBBLES.apart from the others and off the boss at b (as far as the room allows) → [{ x, z }] */
export function pebbleSpots(a, p, b, n, on, rnd = Math.random) {
  const out = on ? [{ x: p.x, z: p.z }] : [];
  for (let tries = 0; out.length < n && tries < 400; tries++) {
    const k = Math.max(0, 1 - tries / 200), ang = rnd() * TAU, d = PEBBLES.near + rnd() * (PEBBLES.far - PEBBLES.near), x = p.x + Math.sin(ang) * d, z = p.z + Math.cos(ang) * d;
    if (x < a.x0 + 1 || x > a.x1 - 1 || z < a.z0 + 1 || z > a.z1 - 1) continue;
    if (out.some((q) => Math.hypot(q.x - x, q.z - z) < PEBBLES.apart * k) || Math.hypot(b.x - x, b.z - z) < 2 * k) continue;
    out.push({ x, z });
  }
  return out;
}

/** the way (yaw) and length the next hit would send the ball: along Pip's aim, as player.startAttack will take it */
function nextHit() {
  const pl = G.player, it = G.game.intent || {}, chained = pl.state === 'attack' || pl.chainT <= TC.chainGap;
  return { yaw: it.faceYaw ?? it.lookYaw ?? pl.facing, C: chained && pl.combo === 'B' };
}
/** a grumble over him, wherever he is rolled to meanwhile */
const say = (b, id, life = 2.4) => {
  const over = new Vector3(), at = () => (b.removed ? null : over.copy(b.root.position).setY(b.arena.h + (b.ballR ? 1.75 : 1.95)));
  if (G.game.ui && G.game.ui.floater) G.game.ui.floater(at(), text(id), '#fff6e2', 22, life, at);
};
/** asleep after his handover (stretched out), not before the fight (a ball)? */
const calmed = (b) => b.napping || b.rematch;
/** has he said his three lines? */
const spoken = (b) => !!(G.game && G.game.S && G.game.S.flags && G.game.S.flags['handover:' + b.id]);
const dust = (x, z, n = 3) => G.fx.dust(x, G.world.ground(x, z), z, n, DUST);
/** dust and grit trickling from the ceiling over (x, z) */
function trickle(x, z, top) {
  const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * 0.8;
  G.fx.norm.spawn({ x: x + Math.sin(a) * d, y: top, z: z + Math.cos(a) * d, vy: -1.5, grav: 7, life: 1.1, size: 0.13, size1: 0.2, color: 0xe2c8a4, alpha: 0.85, fadeIn: 0.02 });
}
const ceiling = (b) => { const c = G.world.dungeon && G.world.dungeon.ceilings.find((q) => q.room === b.arena.room); return c ? c.y - 0.3 : b.arena.h + 6.7; };

/** he never sits down in the way: as he does, he slides off to DOOR_GAP m from every door of the hall (Pip fits past him there) */
const DOOR_GAP = 3.4;
function offDoors(b, dt) {
  for (const d of b.arena.doors || []) {
    const x = b.pos.x - d.x, z = b.pos.z - d.z, l = Math.hypot(x, z);
    if (l >= DOOR_GAP) continue;
    const s = Math.min(DOOR_GAP - l, dt * 4) / (l || 1);
    b.pos.x += x * s; b.pos.z += z * s;
  }
  b.clampArena();
}
/** curl up and sulk */
function startSulk(b) {
  b.sulkDue = b.sunk = false;
  b.clearTells();
  b.vel.set(0, 0);
  b.set('sulk', M.sulk.timeout);
  b.ballR = ROLLO_BALL; b.wallR = ROLLO_BALL;
  b.knock = null; b.combo = 0;
  b.rings = (b.arena.plates || []).map((p) => G.fx.ground.band(p.x, b.arena.h, p.z, { r: PLATE_R, w: 0.07, h: RING_H, color: TA.chance, wallA: 0.5, floorA: 0.8, top: 0.12 }));
  b.arrow = G.fx.ground.arrow();
  sfx('hup', b.at(0.8));
  dust(b.pos.x, b.pos.z, 8);
  say(b, 'home.rollo.sulk');
  hint('rollo-sulk', text('home.rollo.hint.sulk'), 7);   // (longer than most: it is read in the middle of a fight)
}
/** the ball drops into plate p */
function intoPlate(b, p) {
  b.sunk = b.owes = true;
  b.clearTells();
  b.set('plated', DROP_T + HELD_T);
  b.plate = p; b.from = { x: b.pos.x, z: b.pos.z }; b.clunked = false;
}

export default {
  rush: ['roll'],
  tell: { rollWind: [0, 0, 0.3], pebbleWind: [0, 0, 0.3] },
  glints: [[0, 0.6, 1.0]],
  // back on his tail: it and his hind feet take the floor, so that from in front nothing shows under him
  sit: { drop: -0.06, lean: (20 * Math.PI) / 180 },
  /** over his head (his face is 0.7 m before his middle) */
  headAt: (b) => ({ x: b.pos.x + Math.sin(b.facing) * 0.55, y: b.arena.h + 1.95 + 0.25 * b.sitK, z: b.pos.z + Math.cos(b.facing) * 0.55 }),

  init(b) {
    b.sulks = 0;                       // how many of sulkAt's thresholds are behind him
    b.sulkDue = false;                 // one he has crossed and not sulked for yet
    b.owes = false;                    // fresh out of a plate: a move of his own comes before the next sulk
    b.sunk = false;                    // did this sulk end in a plate?
    b.curl = b.prevCurl = b.state === 'sleep' && !calmed(b) ? 1 : 0;   // 0 his own shape … 1 a ball
    b.spin = b.prevSpin = 0;           // the ball's roll about its own axle (rad)
    b.awake = b.sat && spoken(b) ? 1 : 0;   // sat after the handover: 0 dizzy … 1 himself again
  },
  moves: {
    roll: {
      start(b, { toP, d }) {
        const R = M.roll;
        b.cd = toP;
        b.windUp('rollWind', R.wind, 'charge', R.wind + Math.max(0, d - b.touchR) / R.speed);
        b.wallR = ROLLO_BALL;
        // the stripe is exactly what he touches: his contact width, to where he touches when the wall stops him
        b.tele = G.fx.ground.stripe(b.pos.x, b.arena.h, b.pos.z, b.cd, b.runTo(b.cd) + b.touchR, 2 * b.touchR, { end: true });
        b.locked = false;
        sfx('rolloCrunch', b.at(0.5));
        if (hint('rollo-roll', text('home.rollo.hint.roll'))) hintReset('rollo-armour', true);   // (now, while its stripe is there: a clink's words wait for the next clink)
      },
    },
    pebbles: {
      start(b) {
        const P = M.pebbles, p = G.player.pos;
        b.windUp('pebbleWind', P.wind, 'slam', P.wind + P.fall);
        b.marks = pebbleSpots(b.arena, p, b.pos, b.enraged ? P.nP2 : P.n, b.enraged).map((q) => ({ ...q, zone: G.fx.ground.zone(q.x, b.arena.h, q.z, P.r, { pillar: false, wall: 0.4 }) }));
        b.stamped = false; b.grit = 0;
        hint('rollo-pebbles', text('home.rollo.hint.pebbles'));
      },
    },
    sulk: { start: startSulk },
  },
  states: {
    walk(b, dt, ctx) {
      const { toP, d } = ctx, a = b.arena, p = G.player.pos;
      b.facing = dampAngle(b.facing, toP, WALK.turn, dt);
      // the spot, and round Pip on the way there, not through him
      const cx = (a.x0 + a.x1) / 2 - p.x, cz = (a.z0 + a.z1) / 2 - p.z, cl = Math.hypot(cx, cz);
      const ux = cl > 1.5 ? cx / cl : -Math.sin(toP), uz = cl > 1.5 ? cz / cl : -Math.cos(toP);
      let vx = p.x + ux * WALK.want - b.pos.x, vz = p.z + uz * WALK.want - b.pos.z;
      // (a sulk to come, but beside a plate: off it first. Should Pip hold him up, his next move comes as ever)
      const off = b.sulkDue && !b.owes ? offPlates(a, b.pos.x, b.pos.z, SULK_GAP + 0.1, b.r, p) : null;
      if (off) { vx = off[0] - b.pos.x; vz = off[1] - b.pos.z; }
      const l = Math.hypot(vx, vz), ox = -Math.sin(toP), oz = -Math.cos(toP);
      if (l > 0.25) {
        const v = Math.min(WALK.speed, l * 2.5);
        vx *= v / l; vz *= v / l;
        const into = -(vx * ox + vz * oz), near = clamp((WALK.want + 0.4 - d) / (WALK.want - WALK.back), 0, 1);
        if (into > 0 && near > 0) {
          vx += ox * into * near; vz += oz * into * near;
          const s = vx * oz - vz * ox >= 0 ? 1 : -1, w = into * near;
          vx += oz * s * w; vz -= ox * s * w;
        }
      } else vx = vz = 0;
      if (d < WALK.back) { vx += ox * 1.2; vz += oz * 1.2; }
      b.vel.set(lerp(b.vel.x, vx, 1 - Math.exp(-8 * dt)), lerp(b.vel.y, vz, 1 - Math.exp(-8 * dt)));
      if (b.runner.ready(dt)) b.runner.attack(ctx);
    },
    rollWind(b, dt, { toP }) {
      const R = M.roll, lockAt = b.windDur - R.lock;
      if (b.stT < lockAt) b.cd = dampAngle(b.cd, toP, 5, dt);
      else if (!b.locked) { b.locked = true; sfx('chargeLock', b.at(0.5)); }
      b.facing = dampAngle(b.facing, b.cd, 14, dt);
      if (b.tele) {
        b.tele.m.rotation.y = b.cd;
        b.tele.m.position.set(b.pos.x, b.arena.h + 0.03, b.pos.z);
        b.tele.m.material.uniforms.uLen.value = b.tele.len = b.runTo(b.cd) + b.touchR;
        b.tele.flash = b.stT >= lockAt && b.stT < lockAt + 0.1 ? 1 : 0;
      }
      // he winds himself up where he is: back a little, then faster and faster
      b.spin += dt * (b.stT < CURL ? -3 : lerp(0, 14, (b.stT - CURL) / Math.max(0.05, b.windDur - CURL)));
      if (b.stT > CURL && Math.random() < 0.6) dust(b.pos.x - Math.sin(b.cd) * 0.7, b.pos.z - Math.cos(b.cd) * 0.7, 1);
      if (b.st <= 0) { G.fx.ground.remove(b.tele); b.tele = null; b.set('roll', 9); b.facing = b.cd; sfx('whoosh', b.at(0.5)); b.whistle = emitter('rumble', { ...b.at(0.4), dur: 6 }); }
    },
    roll(b, dt) {
      const v = M.roll.speed;
      b.vel.set(Math.sin(b.cd) * v, Math.cos(b.cd) * v);
      b.spin += (v * dt) / ROLLO_BALL;
      if (b.whistle) b.whistle.set(b.pos.x, b.pos.y + 0.4, b.pos.z);
      if (Math.random() < 0.8) dust(b.pos.x + rand(-0.9, 0.9), b.pos.z + rand(-0.9, 0.9), 1);
      b.onEdge = () => {
        // bonk: he bounces back off the wall (far enough that Pip can get behind him) and lies there, uncurled
        b.clearTells();   // (the rumble ends)
        b.vel.set(-Math.sin(b.cd) * BOUNCE.v, -Math.cos(b.cd) * BOUNCE.v);
        b.openFor('stunned', M.roll.open);
        b.owes = false;
        b.hopT = HOP_T; b.hopFrom = 0;
        b.squash = 0.8; G.cam.shake(0.9); sfx('bonk', b.at(0.8));
        G.fx.sparks(b.pos.x + Math.sin(b.cd) * 0.8, b.arena.h + 0.8, b.pos.z + Math.cos(b.cd) * 0.8, 14);
        for (let i = 0; i < 6; i++) trickle(b.pos.x + rand(-1, 1), b.pos.z + rand(-1, 1), ceiling(b));
      };
      if (b.st <= 0) { b.owes = false; b.set('recover', 0.6); }   // (no hall is that long)
    },
    stunned(b, dt, { toP }) {
      b.vel.multiplyScalar(Math.exp(-BOUNCE.k * dt));
      b.lift = b.hopT > 0 ? Math.sin((1 - b.hopT / HOP_T) * Math.PI) * 0.6 - b.hopFrom * (b.hopT / HOP_T) : 0;
      b.hopT = Math.max(0, (b.hopT || 0) - dt);
      b.facing = dampAngle(b.facing, toP, 3.5, dt);   // his face to Pip: that is where the stars are
      if (Math.random() < 0.3) { const h = b.mod.headAt(b), a = b.t * 7 + (Math.floor(Math.random() * 3) / 3) * TAU; G.fx.sparkle(h.x + Math.sin(a) * 0.5, h.y - 0.3, h.z + Math.cos(a) * 0.5, 0xfff070, 1, 0.06); }
      if (b.st <= 0) { b.lift = 0; b.opening = false; b.set('recover', 0.4); }
    },
    pebbleWind(b, dt, { toP }) {
      b.facing = dampAngle(b.facing, toP, 2, dt);
      b.vel.set(0, 0);
      const top = ceiling(b), P = M.pebbles;
      for (const q of b.marks) q.zone.fill = clamp(b.stT / (P.wind + P.fall), 0, 1);
      if (!b.stamped && b.stT >= 0.5) {
        b.stamped = true; b.squash = 0.6;
        sfx('stomp', b.at(0)); G.cam.shake(0.45);
        dust(b.pos.x + Math.sin(b.facing) * 0.9, b.pos.z + Math.cos(b.facing) * 0.9, 8);
      }
      if (b.stamped) for (b.grit += dt * 26; b.grit >= 1; b.grit--) { const q = b.marks[Math.floor(Math.random() * b.marks.length)]; if (q) trickle(q.x, q.z, top); }
      if (b.st > 0) return;
      // they fall from the ceiling for P.fall s: what is drawn lands as the circle does
      for (const q of b.marks) {
        const g = 40, h = top - b.arena.h - 0.1, vy = -(h - 0.5 * g * P.fall * P.fall) / P.fall;
        G.game.projectiles.push(new Projectile('pebble', q.x, top, q.z, 0, 0, { vy, grav: g, harmless: true, poppable: false, scale: rand(0.9, 1.15) }));
      }
      b.set('pebbleFall', P.fall);
    },
    pebbleFall(b) {
      const P = M.pebbles, pl = G.player;
      for (const q of b.marks) q.zone.fill = clamp((P.wind + b.stT) / (P.wind + P.fall), 0, 1);
      if (b.st > 0) return;
      let on = null;
      for (const q of b.marks) {
        dust(q.x, q.z, 5);
        if (Math.hypot(pl.pos.x - q.x, pl.pos.z - q.z) < P.r) on = q;
        G.fx.ground.remove(q.zone);
      }
      sfx('pot', { x: b.marks[0] ? b.marks[0].x : b.pos.x, y: b.arena.h, z: b.marks[0] ? b.marks[0].z : b.pos.z });
      G.cam.shake(0.3);
      b.marks = null; b.owes = false;
      if (on) G.game.playerHurt(P.dmg, on.x, on.z, 5, 'boss');
      b.set('recover', P.recover);
    },
    recover(b) {
      b.vel.multiplyScalar(0.8);
      if (b.st <= 0) { b.set('walk', 0); b.cool = b.runner.coolDown(); }
    },
    sulk(b, dt, { toP }) {
      b.vel.set(0, 0);
      const K = b.knock;
      if (K) {
        // along the path the arrow showed, fast and then slower
        const was = K.d;
        K.t = Math.min(1, K.t + dt / KNOCK_T);
        K.d = K.len * (1 - (1 - K.t) * (1 - K.t));
        const q = alongPath(K.pts, K.d, K);
        b.pos.x = q.x; b.pos.z = q.z;
        b.facing = Math.atan2(q.dx, q.dz);
        b.spin += (K.d - was) / ROLLO_BALL;
        if ((q.dx !== K.px || q.dz !== K.pz) && K.px != null) { sfx('bonk', { ...b.at(0.6), vol: 0.6 }); G.fx.sparks(b.pos.x, b.arena.h + 0.7, b.pos.z, 6, 0xffffff); }
        K.px = q.dx; K.pz = q.dz;
        if (Math.random() < 0.7) dust(b.pos.x, b.pos.z, 1);
        if (K.t >= 1) { b.knock = null; if (K.plate) return intoPlate(b, K.plate); }
      } else {
        // at rest he comes round to peek at Pip, his slot the right way up
        b.facing = dampAngle(b.facing, toP, 5, dt);
        b.spin = dampAngle(wrapAngle(b.spin), 0, 6, dt);
      }
      if (b.st > 0 || b.knock) return;
      // nobody helped him out: he goes on as before
      b.clearTells();
      b.ballR = 0;
      say(b, 'home.rollo.unsulk');
      sfx('hup', b.at(0.8));
      b.set('recover', 0.6);
    },
    plated(b, dt) {
      const k = clamp(b.stT / DROP_T, 0, 1), p = b.plate;
      b.vel.set(0, 0);
      b.pos.x = lerp(b.from.x, p.x, k); b.pos.z = lerp(b.from.z, p.z, k);
      b.lift = -SINK * k * k;
      if (k === 1 && !b.clunked) {
        b.clunked = true; b.squash = 0.9;
        if (G.game.dungeonPress) G.game.dungeonPress(p.id, true);
        sfx('rolloClunk', b.at(0.3)); G.cam.shake(0.5);
        dust(p.x, p.z, 10);
        hintDone('rollo-sulk'); hint('rollo-plate', text('home.rollo.hint.plate'));
      }
      if (b.st > 0) return;
      if (G.game.dungeonPress) G.game.dungeonPress(p.id, null);
      b.ballR = 0;
      b.openFor('stunned', M.sulk.plateDizzy);
      b.hopT = HOP_T; b.hopFrom = SINK;
      G.fx.sparks(b.pos.x, b.arena.h + 0.8, b.pos.z, 12, TA.chance);
      sfx('bonk', b.at(0.8));
    },
  },
  /** every step of a fight, before the shrug checks: the sulks his HP has earned (or, at once, G.debug.actors.boss('sulk')) */
  always(b) {
    const at = ROLLO.sulkAt, now = b.forceAtk === 'sulk';
    while (b.sulks < at.length && b.hp <= at[b.sulks] * b.maxHp) { b.sulks++; b.sulkDue = true; }
    if (now) b.forceAtk = null;
    if (FREE.includes(b.state) && (now || (b.sulkDue && !b.owes && plateGap(b.arena, b.pos.x, b.pos.z) >= SULK_GAP))) startSulk(b);
    else if (now) { b.sulkDue = true; b.owes = false; }
  },
  /** every step, whatever the state: the curl, how near the wall he may be, the arrow */
  step(b, dt) {
    b.prevCurl = b.curl; b.prevSpin = b.spin;
    const ball = BALL.has(b.state) || (b.state === 'sleep' && !calmed(b));
    b.curl = clamp(b.curl + (ball ? dt : -dt) / CURL, 0, 1);
    b.ballK = b.ballR ? b.curl : Math.min(b.ballK, b.curl);
    if (b.sitting) offDoors(b, dt);
    if (ball) b.wallR = ROLLO_BALL;
    else if (b.wallR != null) { b.wallR = Math.min(b.r, b.wallR + dt * 1.6); if (b.wallR === b.r) b.wallR = null; }   // off the wall as he opens up
    if (b.arrow) {
      const H = nextHit(), S = M.sulk, len = H.C ? S.knockC : S.knock, d = b.dist(), at = Math.abs(wrapAngle(H.yaw - Math.atan2(b.pos.x - G.player.pos.x, b.pos.z - G.player.pos.z)));
      const on = b.state === 'sulk' && !b.knock && d < 7 && at < 1.2, path = on ? knockPath(b.arena, b.pos.x, b.pos.z, H.yaw, len, ROLLO_BALL, PLATE_R) : null;
      const into = path ? path.plate : null, L = path ? arrowLine(path, H.yaw, ROLLO_BALL + 0.12, ARROW_MIN) : { pts: [], from: 0 };
      G.fx.ground.setArrow(b.arrow, b.arena.h, L.pts, { from: L.from, color: into ? TA.chance : TA.dangerEdge, through: into ? 1 : 0.65 });
      b.aim = path;
      // the next hit puts him in: the ball itself pulses gold, softly (bosses.js render), that plate's ring stands up and the others fade
      b.lined = !!into;
      (b.rings || []).forEach((r, i) => {
        const u = r.m.material.uniforms, me = !!into && b.arena.plates[i] === into;
        u.uA.value = me ? 1 : (into ? 0.45 : 0.75) + 0.25 * Math.sin(b.t * 6);
        u.uH.value = me ? RING_H * (2 + 0.5 * Math.sin(b.t * 12)) : RING_H;
      });
    }
  },
  /** the sword on the ball: it rolls; nothing on him while the roots hold him; the common rule otherwise (on his guard: a clink) */
  onHit(b, h) {
    if (b.state === 'plated') return null;
    if (ROLLO.guard.includes(b.state)) hint('rollo-armour', text('home.rollo.hint.armour'));
    if (b.state !== 'sulk') return undefined;
    const S = M.sulk, yaw = h.yaw ?? Math.atan2(b.pos.x - h.fx, b.pos.z - h.fz), path = knockPath(b.arena, b.pos.x, b.pos.z, yaw, h.kind === 'C' ? S.knockC : S.knock, ROLLO_BALL, PLATE_R);
    b.knock = { ...path, t: 0, d: 0 };
    b.squash = 0.5;
    b.knocks = (b.knocks || 0) + 1;
    sfx('rolloCrunch', { ...b.at(0.5), vol: 0.6 });
    dust(b.pos.x, b.pos.z, 4);
    return 'knock';
  },
  /** what he drew goes, and a plate he holds comes up */
  clear(b) {
    if (b.state === 'sulk' && !b.sunk) hintReset('rollo-sulk');   // (he has not seen yet what to do: the next sulk says it again)
    if (b.removed && !b.dying && b.state !== 'sleep') hintReset('rollo-armour');   // (Pip got dizzy, or left the fight: his next try is told of the armour again)
    b.lined = false;
    if (b.dying) for (const k of ['armour', 'roll', 'pebbles', 'sulk', 'plate']) hintDone('rollo-' + k);
    for (const q of b.marks || []) G.fx.ground.remove(q.zone);
    for (const r of b.rings || []) G.fx.ground.remove(r);
    if (b.arrow) G.fx.ground.remove(b.arrow);
    b.marks = b.rings = b.arrow = b.aim = b.knock = null;
    if (b.state === 'plated' && b.plate && G.game.dungeonPress) G.game.dungeonPress(b.plate.id, null);
  },
  /** the swap's warm-up (js/dungeon-mod.js): what first appears in the fight, drawn once in the new realm's light */
  warm(b) {
    const it = G.fx.ground.arrow();
    G.fx.ground.setArrow(it, b.arena.h, [[b.pos.x, b.pos.z], [b.pos.x, b.pos.z + 3]]);
    return { root: it.m, remove: () => G.fx.ground.remove(it) };
  },

  /** the pose (render), over what js/bosses.js did with the body as a whole */
  pose(b, alpha, time) {
    // himself again from his last line on (a talk holds his steps, not the clock)
    if (b.sat && (b.anim === 'holdOut' || spoken(b))) b.awake = Math.min(1, b.awake + clamp(time - (b.poseT ?? time), 0, 0.1) / 0.6);
    b.poseT = time;
    const n = b.nodes, k = lerp(b.prevCurl, b.curl, alpha), st = b.state, R = b.root, wind = b.windDur > 0 ? clamp(b.stT / b.windDur, 0, 1) : 0;
    const sit = lerp(b.prevSitK, b.sitK, alpha), aw = Ease.inOutSine(b.awake), dizzy = st === 'stunned' || (sit > 0 && aw < 0.5), nap = st === 'sleep' && calmed(b);
    // curling: his own shape draws together, then the ball swells out of it
    if (k > 0 && !b.dying) R.rotation.z = R.rotation.x = 0;
    if (n.ball) {
      const a = clamp(k * 2, 0, 1), c = clamp(k * 2 - 1, 0, 1), pop = c + Math.sin(c * Math.PI) * 0.12;
      n.ball.visible = k >= 0.5;
      if (n.loaf) { n.loaf.visible = k < 0.5; n.loaf.scale.set(1 - 0.1 * a, 1 + 0.12 * a, 1 - 0.36 * a); }
      else for (const q of LOAF) if (n[q]) n[q].visible = k < 0.5;   // (a GLB has the brief's six nodes and no `loaf` round them)
      n.ball.scale.setScalar(0.86 + 0.14 * pop);
      let spin = lerp(b.prevSpin, b.spin, alpha), back = 0;
      if (st === 'rollWind') back = -0.35 * Math.sin(Math.min(1, wind * 1.25) * Math.PI * 0.5);
      if (st === 'sulk' && !b.knock) spin += Math.sin(time * 1.9) * 0.05;
      n.ball.rotation.x = spin; n.ball.position.z = n.ball.userData.rest.z + back;
    }
    // the roots close round him in the plate, and let go as he pops out
    if (n.roots) {
      const held = st === 'plated' && b.clunked ? clamp((b.stT - DROP_T) / 0.25, 0, 1) : st === 'stunned' && b.hopT > 0 && b.hopFrom > 0 ? b.hopT / HOP_T : 0, e = Ease.outBack(held);
      n.roots.visible = held > 0.01;
      n.roots.position.y = SINK * (st === 'plated' ? 1 : 0) - (1 - held) * 0.5 - (st === 'stunned' ? b.lift : 0);
      n.roots.scale.set(1.35 - 0.35 * e, Math.max(0.05, e), 1.35 - 0.35 * e);
      n.roots.rotation.y = (1 - e) * 0.8;
    }
    // the sit: he leans back 20° and rocks; then, himself again, he settles down with his head up
    if (sit > 0) {
      const e = Ease.outCubic(sit) * (1 - aw);
      R.rotation.x = -this.sit.lean * e + Math.sin(time * 2.2) * 0.05 * e;
      R.position.y += this.sit.drop * (Ease.outCubic(sit) - e);
      R.rotation.z = Math.sin(time * 1.7) * 0.06 * e;
    }
    if (st === 'pebbleWind') {
      // up on his back feet, and down with a thump at 0.5 s
      const up = b.stT < 0.42 ? Ease.outCubic(b.stT / 0.42) : 1 - Ease.inOutSine(clamp((b.stT - 0.42) / 0.1, 0, 1));
      R.rotation.x = -0.5 * up; R.position.y += 0.5 * up;
    }
    if (!n.head) return;
    const walk = st === 'walk' && b.vel.lengthSq() > 0.05, ph = time * (walk ? 9 : 2), paddle = dizzy || (st === 'pebbleWind' && b.stT < 0.42);
    // his feet ripple along him as he walks, and paddle in the air
    for (let i = 0; i < 3 && n.legs0; i++) {
      const L = n['legs' + i], a = (paddle ? time * 11 : ph) + (i / 3) * TAU, on = walk ? 1 : paddle ? 0.8 : 0;
      L.position.y = L.userData.rest.y + Math.max(0, Math.sin(a)) * 0.07 * on; L.position.z = L.userData.rest.z + Math.cos(a) * 0.08 * on;
    }
    const blink = !dizzy && !nap && time % 4.1 < 0.13, up = aw > 0 ? 0.12 * aw : 0;
    if (n.eyes) { n.eyes.visible = !dizzy && !nap && !blink; n.dizzy.visible = dizzy; n.shut.visible = nap || blink; }
    n.head.rotation.set(nap ? 0.12 : -up + Math.sin(time * 1.3) * 0.02, 0, dizzy ? Math.sin(time * 5) * 0.1 : 0);
    const f = dizzy ? Math.sin(time * 6) * 0.25 : Math.sin(time * 1.7) * 0.07, out = aw * 0.35;
    if (n.feelerL && n.feelerR) { n.feelerL.rotation.set(nap ? 0.5 : -0.1 - out, 0, -out + f); n.feelerR.rotation.set(nap ? 0.5 : -0.1 - out, 0, out + (dizzy ? f : -f)); }
    if (n.plume) n.plume.rotation.set(Math.sin(time * 1.5) * 0.04 + (walk ? Math.sin(ph) * 0.05 : 0) + (st === 'stunned' ? 0.25 : 0), 0, Math.sin(time * 1.1) * 0.03);
  },
};
