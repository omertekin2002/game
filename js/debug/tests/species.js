// S-041 / S-042 in-page suite `species` (registered by js/debug/tests.js; only loaded with ?debug=1): the burrower, shield,
// splitter, kiter, swarm, turret, mimic and ghost archetypes on their debug test species (js/ai/test-species.js) in the
// sandbox realm. Every test enters the
// sandbox with G.debug.realm('sandbox') (prepare() brings Pip home again before the next one) and stands Pip at SPOT,
// clear of the sign, the portal home and the rock ring. S-058: the Dimling, a real species, in the dark test dungeon's r3
// (sandbox_dark; G.debug.dungeon.species swaps its wave) and over the test dungeon's pit. S-089: Duskwick's two (duskwick-species.js), in the sandbox. Bible: docs/roadmap/bible/creatures.md#archetype-table
import { EV } from '../../events.js';
import { CFG, ENEMY } from '../../data.js';
import { yawOf } from '../../util.js';
import { shapeDist } from '../../world-collide.js';
import { leadRun, rec, stubHurt, noSpawns } from './wp5.js';
import { SHAPE } from '../../fx.js';
import { duskwickSpecies, littleDuskwick, spawnRules } from './duskwick-species.js';

const SPOT = [0, -6, Math.PI];   // x, z, yaw: looking toward −z, away from the sign and the portal home
const TYPES = ['test_burrower', 'test_shield', 'test_splitter', 'test_kiter', 'test_swarm', 'test_turret', 'test_mimic', 'test_ghost'];
// lead runs: the spawn distance (m) per species (the kiter keeps 6-10 m; the burrower travels under Pip from reach; the
// swarm's centre trails at 5 m; the turret aims from range; the mimic springs within 2.5 m; the ghost swells within 3 m)
const LEAD_DIST = { test_burrower: 5, test_shield: 3.5, test_splitter: 3.5, test_kiter: 8, test_swarm: 5, test_turret: 6, test_mimic: 2, test_ghost: 4 };

/** into the sandbox, the test species installed, Pip at SPOT with no enemies and no spawns */
async function enter(t) {
  const { game, D } = t;
  const r = await D.realm('sandbox', 'centre');
  const ids = await D.testSpecies;
  t.ok(r && r.id === 'sandbox', "G.debug.realm('sandbox')", r);
  t.ok(Array.isArray(ids) && TYPES.every((id) => ids.includes(id)), 'the test species are installed (?debug=1)', ids);
  t.clearEnemies(); t.resetPlayer(); noSpawns(game);
  D.teleport(SPOT[0], SPOT[1], SPOT[2], 0);
  t.frames(2);
}
/** one swing from where Pip stands along his look: an A, or with chainC the C of a live chain → { clink, hit, dmg, kind } */
function swingNow(t, e, chainC = false) {
  const { game } = t, pl = game.player, hp0 = e.hp;
  t.resetPlayer();
  e.iframes = 0; e.lastSwing = -1;
  if (chainC) { pl.combo = 'B'; pl.chainT = 0; }
  const R = rec(game, [EV.CLINK, EV.HIT, EV.SWING]);
  try { t.press('attack'); t.frames(30); } finally { R.off(); }
  const mine = (ty) => R.got.some((q) => q.type === ty && q.p.target === e);
  const sw = R.got.find((q) => q.type === EV.SWING);
  return { clink: mine(EV.CLINK), hit: mine(EV.HIT), dmg: hp0 - e.hp, kind: sw ? sw.p.kind : null };
}
/** run frames until pred() (at most n) → the frames run, or -1 */
function until(t, pred, n) {
  for (let i = 1; i <= n; i++) { t.frames(1); if (pred()) return i; }
  return -1;
}
/** spy on the hit-stop and the sounds: { stops: [steps], sounds: [names], off() } */
function spy(t) {
  const game = t.game, ck = game.clock, A = t.G.audio, stops = [], sounds = [], hs = ck.hitStopFor, sf = A && A.sfx;
  ck.hitStopFor = function (n) { stops.push(n); return hs.call(this, n); };
  if (A && typeof sf === 'function') A.sfx = function (n, o) { sounds.push(n); return sf.call(this, n, o); };
  return { stops, sounds, audio: !!(A && typeof sf === 'function'), off() { delete ck.hitStopFor; if (A && sf) A.sfx = sf; } };
}
/** Pip at (x, z), looking at (tx, tz) */
function standFacing(D, x, z, tx, tz) { D.teleport(x, z, yawOf(tx - x, tz - z), 0); }

/** realm `id` and the end of its fade in */
async function goRealm(t, id) {
  const { game, D } = t, r = await D.realm(id);
  for (let i = 0; i < 20000 && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(0); }
  return t.ok(r && r.id === id, `G.debug.realm('${id}')`, r);
}
/** Pip in the dark r3 of sandbox_dark, the Lantern equipped and lowered, r3's one wave enemy a Dimling just appearing → it */
async function dimlingRoom(t) {
  const { game, D } = t;
  D.dungeon.species('dimling');
  if (!await goRealm(t, 'sandbox_dark')) return null;
  D.give('lantern'); game.S.flags.equip = 1; t.frames(2);
  D.dungeon.warp('r3'); t.frames(1);
  lower(t);
  const e = game.enemies.find((q) => q.type === 'dimling');
  t.ok(!!e, 'r3\'s wave spawned a Dimling', D.dungeon.waves());
  return e || null;
}
const lower = (t) => { if (t.game.lantern.on) { t.press('tool'); t.frames(1); } };
const raise = (t) => { if (!t.game.lantern.on) { t.press('tool'); t.frames(1); } };
/** back out of the Dimling's room: the override, the Lantern and the realm */
async function leaveRoom(t) {
  const { game, D } = t, S = game.S;
  D.dungeon.species(null); D.freezeAI(false); D.setView('fp');
  delete S.items.lantern; delete S.flags.equip; delete S.abilities.lantern;
  if (game.realms.id !== 'home') await D.realm('home');
}

export default function register(suite) {
  suite('species', [
    ['lead: each test species draws its tell ≥ 0.55 s before its first damage, in view and behind', async (t) => {
      const { D } = t;
      await enter(t);
      const rows = {};
      // rel 0 for every species, rel 180 (behind) for two only: creatures.test.js covers the lead analytically
      for (const [i, ty] of TYPES.entries()) for (const rel of i < 2 ? [0, 180] : [0]) {
        t.clearEnemies(); t.resetPlayer(); D.teleport(SPOT[0], SPOT[1], SPOT[2], 0); t.frames(1);
        const r = leadRun(t, ty, rel, 7, LEAD_DIST[ty]), key = ty + '@' + rel;
        rows[key] = { first: r.first == null ? null : +r.first.toFixed(3), worst: +r.worst.toFixed(3), tel: r.tel, hits: r.hits };
        t.ok(r.hits > 0, key + ': the attack connects (else the check proves nothing)', rows[key]);
        t.ok(r.first != null && r.first >= 0.55 - 1e-6, key + ': first TELEGRAPH → first damage ≥ 0.55 s', rows[key]);
        t.ok(r.worst >= 0.55 - 1e-6, key + ': every damage ≥ 0.55 s after a TELEGRAPH', rows[key]);
      }
      t.note('lead', rows);
    }],
    ['poof: at 0 HP each test species fires EV.KILL once and is gone', async (t) => {
      const { game, D } = t;
      await enter(t);
      for (const ty of TYPES) {
        t.clearEnemies();
        const e = D.actors.spawn(ty, SPOT[0], SPOT[1] - 3, { face: true });
        if (!t.ok(!!e, ty + ': G.debug.actors.spawn')) continue;
        if (ty === 'test_burrower') { e.state = 'exposed'; e.st = 9; e.hop = 0; }   // only an exposed burrower is hittable
        if (ty === 'test_mimic') { e.state = 'idle'; e.st = 0; }                      // a disguised mimic is a chest
        const lamp = ty === 'test_ghost' ? D.light(e.pos.x, e.pos.z, 3) : null;       // only a lit ghost is hittable
        const R = rec(game, [EV.KILL]);
        let res;
        try {
          // a swarm goes member by member (each 1 HP), the group with the last
          for (let i = 0; i < 8 && res !== 'dead'; i++) res = e.hit(99, game.player.pos.x, game.player.pos.z, 6.5, true);
          t.frames(3);
        } finally { R.off(); if (lamp) D.light.clear(); }
        const kills = R.got.filter((q) => q.p.target === e).length;
        t.eq(res, 'dead', ty + ': a hit to 0 HP');
        t.eq(kills, 1, ty + ': EV.KILL once');
        t.ok(!game.enemies.includes(e) && e.removed && !e.alive, ty + ': gone from the game', { alive: e.alive, removed: e.removed });
        t.ok(!game.enemies.some((o) => o !== e && o.type === ty), ty + ': nothing of its kind left behind');
      }
    }],
    ['burrower: underground it is never targeted nor hit; exposed (gold) it takes damage', async (t) => {
      const { game, D } = t;
      await enter(t);
      D.freezeAI(true);
      const e = D.actors.spawn('test_burrower', SPOT[0], SPOT[1] - 1.0, { face: true });
      t.frames(2);
      t.ok(e.state === 'travel' && e.targetable === false, 'travelling underground: not targetable', { state: e.state });
      t.eq(e.hit(1, game.player.pos.x, game.player.pos.z), null, 'Enemy.hit refuses it');
      t.ok(!game.lockCandidates({ cone: 180, range: 30 }).some((c) => c.o === e), 'lock-on never lists it');
      t.ok(game.pickLock() !== e && !game.lockValid(e), 'lock-on never picks it');
      const s0 = swingNow(t, e);
      t.ok(!s0.hit && !s0.clink && s0.dmg === 0, 'a swing over it hits nothing', s0);
      // the real tell and pop, then a swing at it while it is up
      D.freezeAI(false);
      const H = stubHurt(game);
      let n;
      try { n = until(t, () => e.state === 'exposed', 8 * 60); } finally { H.restore(); }
      if (!t.ok(n > 0, 'it surfaces within 8 s', { state: e.state })) return;
      t.ok(e.opening === true && e.targetable === true && game.lockValid(e), 'exposed: a gold opening, targetable');
      t.frames(6);
      D.freezeAI(true);
      D.teleport(game.player.pos.x, game.player.pos.z, yawOf(e.pos.x - game.player.pos.x, e.pos.z - game.player.pos.z) || SPOT[2], 0);
      const s1 = swingNow(t, e);
      D.freezeAI(false);
      t.ok(s1.hit && s1.dmg > 0, 'exposed: a swing lands', s1);
    }],
    ['shield: a front A swing clinks (no HP lost), one from behind lands, a C chop from the front staggers it', async (t) => {
      const { game, D } = t;
      await enter(t);
      D.freezeAI(true);
      const front = D.actors.spawn('test_shield', SPOT[0], SPOT[1] - 1.2, { face: true });
      const a = swingNow(t, front);
      t.ok(a.kind === 'A' && a.clink && !a.hit && a.dmg === 0 && front.hp === front.maxHp, 'front A: EV.CLINK, no HP lost', a);
      t.clearEnemies();
      const back = D.actors.spawn('test_shield', SPOT[0], SPOT[1] - 1.2, { face: true });
      back.facing = back.prevFacing = back.facing + Math.PI;
      const b = swingNow(t, back);
      t.ok(b.hit && !b.clink && b.dmg > 0, 'from behind: the swing lands', b);
      t.clearEnemies();
      const chop = D.actors.spawn('test_shield', SPOT[0], SPOT[1] - 1.2, { face: true });
      const c = swingNow(t, chop, true);
      t.ok(c.kind === 'C' && c.hit && !c.clink && c.dmg > 0, 'front C chop: breaks the guard and lands', c);
      t.ok(chop.state === 'stagger' && chop.opening === true, 'the chop staggers it (gold opening)', { state: chop.state, opening: chop.opening });
      // the stagger lasts params.stagger (1.0 s) of AI time, then the guard is back
      D.freezeAI(false);
      const st = chop.st, n = until(t, () => chop.state !== 'stagger', 3 * 60);
      t.ok(n > 0 && !chop.opening, 'the stagger ends and the opening closes', { n, state: chop.state });
      t.near(n / 60, st, 0.05, 'stagger left when it was hit, s');
      t.near(chop.p.stagger, 1.0, 1e-9, 'params.stagger');
    }],
    ['splitter: the poof spawns two 1-HP slime children that deal no damage in their first 0.7 s; a full CFG.maxEnemies spawns fewer', async (t) => {
      const { game, D } = t;
      await enter(t);
      const e = D.actors.spawn('test_splitter', SPOT[0], SPOT[1] - 3, { face: true });
      const px = e.pos.x, pz = e.pos.z;
      t.eq(e.hit(99, game.player.pos.x, game.player.pos.z), 'dead', 'a hit to 0 HP');
      t.frames(1);
      const kids = game.enemies.filter((o) => o.alive && o.child);
      t.eq(kids.length, 2, 'two children');
      t.ok(kids.every((k) => k.type === 'slime' && k.hp === 1 && k.maxHp === 1 && k.emerging), 'each a 1-HP slime, emerging', kids.map((k) => ({ type: k.type, hp: k.hp, maxHp: k.maxHp })));
      if (kids.length === 2) {
        t.near(Math.hypot(kids[0].pos.x - kids[1].pos.x, kids[0].pos.z - kids[1].pos.z), 1.2, 0.02, 'spread 1.2 m apart');
        t.ok(kids.every((k) => Math.hypot(k.pos.x - px, k.pos.z - pz) < 0.62), 'around the poof point');
      }
      // Pip stands on the poof point among them: nothing hurts him while they emerge
      D.teleport(px, pz, SPOT[2], 0);
      const H = stubHurt(game);
      try { t.frames(40); t.eq(H.calls.length, 0, 'no damage in the first 0.67 s'); } finally { H.restore(); }
      t.ok(kids.every((k) => k.emerging), 'still emerging at 0.67 s');
      t.frames(4);
      t.ok(kids.every((k) => !k.emerging), 'emerged by 0.73 s');
      // CFG.maxEnemies: with seven others alive only one child fits
      t.clearEnemies(); D.teleport(SPOT[0], SPOT[1], SPOT[2], 0); D.freezeAI(true);
      for (let i = 0; i < CFG.maxEnemies - 1; i++) { const a = (i / 7) * Math.PI * 2; D.actors.spawn('slime', SPOT[0] + Math.sin(a) * 14, SPOT[1] + Math.cos(a) * 14); }
      const f = D.actors.spawn('test_splitter', SPOT[0], SPOT[1] - 3, { face: true });
      t.eq(f.hit(99, game.player.pos.x, game.player.pos.z), 'dead', 'the second splitter poofs');
      t.frames(1);
      D.freezeAI(false);
      t.eq(game.enemies.filter((o) => o.alive && o.child).length, 1, 'only one child fits under CFG.maxEnemies');
      t.eq(game.enemies.filter((o) => o.alive).length, CFG.maxEnemies, 'CFG.maxEnemies alive');
    }],
    ['kiter: standing still it settles 6-10 m away; pushed into a wall for 0.5 s it is dizzy for 1.6 s with opening true', async (t) => {
      const { game, D } = t;
      await enter(t);
      const W = game.world;   // the sandbox (t.W is the world the test started in)
      t.eq(W.realm, 'sandbox', 'the boulder goes into the sandbox');
      const H = stubHurt(game);
      try {
        const e = D.actors.spawn('test_kiter', SPOT[0], SPOT[1] - 3.5, { face: true });
        const ds = [];
        for (let i = 0; i < 7 * 60; i++) { t.frames(1); ds.push(Math.hypot(e.pos.x - game.player.pos.x, e.pos.z - game.player.pos.z)); }
        const late = ds.slice(-2 * 60), lo = Math.min(...late), hi = Math.max(...late);
        t.note('settle', { lo: +lo.toFixed(2), hi: +hi.toFixed(2) });
        t.ok(lo >= 6 - 0.05 && hi <= 10 + 0.05, 'settles inside its 6-10 m band (the last 2 s)', { lo, hi });
        t.ok(ds[0] < 4 && e.state !== 'dizzy', 'it backed off from 3.5 m without getting cornered');
      } finally { H.restore(); }
      // a wall behind it: a 3 m boulder right at its back, Pip 3.5 m in front
      t.clearEnemies(); D.teleport(SPOT[0], SPOT[1], SPOT[2], 0); t.frames(1);
      const kz = SPOT[1] - 3.5, c = W.addDynamicCollider({ x: SPOT[0], z: kz - 0.45 - 0.05 - 3, r: 3, kind: 'species_wall', decl: { h: 2 } });
      const H2 = stubHurt(game);
      try {
        const e = D.actors.spawn('test_kiter', SPOT[0], kz, { face: true });
        const n = until(t, () => e.state === 'dizzy', 3 * 60);
        t.note('cornered', { frames: n });
        t.ok(n > 0, 'cornered against the wall it goes dizzy', { state: e.state, pos: e.pos.toArray() });
        if (n <= 0) return;
        t.ok(n / 60 >= e.p.cornerT - 1e-6 && n / 60 <= e.p.cornerT + 0.5, 'after its retreat was blocked for cornerT (0.5 s)', { s: n / 60 });
        t.ok(e.opening === true, 'dizzy: opening true (gold)');
        let open = true;
        const m = until(t, () => { open = open && (e.state !== 'dizzy' || e.opening === true); return e.state !== 'dizzy'; }, 4 * 60);
        t.ok(open, 'the opening holds through the dizzy');
        t.near(m / 60, e.p.dizzy, 1 / 60 + 1e-6, 'dizzy for 1.6 s');
        t.ok(!e.opening, 'the opening closes after it');
      } finally {
        H2.restore();
        c.active = false; W.colliders.splice(W.colliders.indexOf(c), 1); W.rehash();
      }
    }],

    ['swarm: never more than 1 token for the group and one darter at a time; a member poofs alone; one EV.KILL for the group', async (t) => {
      const { game, D } = t;
      await enter(t);
      const H = stubHurt(game);
      let e, worst = 0, darters = 0, untokened = 0, far = 0, behindHurts = 0, behindDarts = 0;
      // every dart starts within its reach of Pip (who stands still), in view and behind (through the off-view announce)
      const watchGlow = () => {
        const g = e.members.find((m) => m.alive && m.state === 'glow');
        if (g && g !== watchGlow.last) far = Math.max(far, Math.hypot(g.pos.x - game.player.pos.x, g.pos.z - game.player.pos.z));
        watchGlow.last = g || null;
      };
      try {
        e = D.actors.spawn('test_swarm', SPOT[0], SPOT[1] - 5, { face: true });
        t.eq(e.members.length, 4, 'four members');
        t.ok(e.hp === 4 && e.maxHp === 4, 'the group holds the members\' HP (4 × 1)', { hp: e.hp, maxHp: e.maxHp });
        for (let i = 0; i < 12 * 60; i++) {
          t.frames(1);
          worst = Math.max(worst, D.actors.tokens().tokens);
          const busy = e.members.filter((m) => m.alive && (m.state === 'glow' || m.state === 'dart')).length;
          darters = Math.max(darters, busy);
          if (busy && !e.token) untokened++;   // a member glows or darts only while the group holds its one token
          watchGlow();
        }
        // behind: Pip turns his back on the group; each dart is announced off-view first, and still lands
        const h0 = H.calls.length, d0 = e.darts, p = game.player.pos;
        D.teleport(p.x, p.z, yawOf(p.x - e.pos.x, p.z - e.pos.z), 0);
        for (let i = 0; i < 8 * 60; i++) { t.frames(1); watchGlow(); }
        behindHurts = H.calls.length - h0; behindDarts = e.darts - d0;
      } finally { H.restore(); }
      t.note('swarm', { darts: e.darts, hurts: H.calls.length, worstTokens: worst, darters, behindDarts, behindHurts, farthestGlow: +far.toFixed(2) });
      t.ok(behindDarts >= 1 && behindHurts >= 1, 'behind Pip a dart still lands (the darter holds its place through the announce)', { behindDarts, behindHurts });
      t.ok(far <= e.p.dartSpeed * e.p.dartT + 0.05, 'every dart starts within its reach of a standing Pip', { far });
      t.ok(e.darts >= 2, 'it darts, again and again (12 s)', { darts: e.darts });
      t.ok(H.calls.length >= 1, 'a dart lands on a standing Pip', { hurts: H.calls.length });
      t.ok(worst <= 1, 'never more than 1 token (G.debug.actors.tokens())', { worst });
      t.ok(darters <= 1, 'one member at a time glows or darts', { darters });
      t.eq(untokened, 0, 'no member glows or darts without the group\'s token');
      const near = Math.hypot(e.pos.x - game.player.pos.x, e.pos.z - game.player.pos.z);
      t.near(near, e.p.trail, 1.0, 'the centre trails Pip at `trail` (5 m)');
      // a sword swing lands on the member it strikes, and only on it; HUD reach & crosshair check live members, not the empty centre
      D.freezeAI(true);
      const m0 = e.members.find((m) => m.alive);
      // aim straight at the empty centre from outside all orbiting members: neither inReach nor aimed
      const ca = yawOf(e.pos.x - game.player.pos.x, e.pos.z - game.player.pos.z);
      D.teleport(e.pos.x - Math.sin(ca) * 5, e.pos.z - Math.cos(ca) * 5, ca, 0);
      for (const m of e.members) {
        const s = (m.i % 2 ? 1 : -1) * 2.5, rx = Math.cos(ca) * s, rz = -Math.sin(ca) * s;
        m.pos.x = m.prev.x = e.pos.x + rx; m.pos.z = m.prev.z = e.pos.z + rz;
      }
      t.frames(1);
      t.eq(game.ui.fx.inReach(game), false, 'HUD inReach ignores the empty swarm centre');
      t.ok(game.ui.fx.aimed(game) === null, 'HUD aimed ignores the empty swarm centre');
      // one member centred ahead at 4 m while a nearer member sits behind Pip (off-screen focus): pips still project on the aimed member
      const m1 = e.members.find((m) => m.alive && m !== m0);
      if (m1) {
        D.teleport(e.pos.x, e.pos.z, 0, 0);
        m0.pos.x = m0.prev.x = e.pos.x; m0.pos.z = m0.prev.z = e.pos.z + 4;
        m1.pos.x = m1.prev.x = e.pos.x; m1.pos.z = m1.prev.z = e.pos.z - 2;
        for (const m of e.members) if (m !== m0 && m !== m1) { m.pos.x = m.prev.x = e.pos.x + 6; m.pos.z = m.prev.z = e.pos.z - 6; }
        t.frames(2);
        t.ok(game.ui.fx.aimed(game) === e, 'HUD aimed finds the centred member even when a nearer member is behind Pip');
        t.ok(game.ui.fx.pips.some((p) => p.on && p.who === e), 'HUD pips project onto the aimed member, not the off-screen focus');
      }
      const a = yawOf(m0.pos.x - game.player.pos.x, m0.pos.z - game.player.pos.z);
      D.teleport(m0.pos.x - Math.sin(a) * 1.1, m0.pos.z - Math.cos(a) * 1.1, a, 0);
      t.frames(1);
      t.eq(game.ui.fx.inReach(game), true, 'HUD inReach sees a live swarm member in sword reach');
      t.ok(game.ui.fx.aimed(game) === e, 'HUD aimed picks the swarm when aiming at a live member');
      const sw = swingNow(t, e);
      t.ok(sw.hit && m0.hp <= 0 && !m0.alive, 'the swing lands on the member in front (EV.HIT on the group)', { ...sw, hp: m0.hp });
      t.ok(e.members.some((m) => m.alive && m.hp === 1), 'members it did not strike keep their own HP');
      // member by member: no EV.KILL until the last
      const R = rec(game, [EV.KILL]);
      try {
        t.frames(2);
        t.ok(e.alive && game.enemies.includes(e) && !m0.root.parent, 'the member poofed alone; the group lives on', { alive: e.alive });
        t.eq(R.got.length, 0, 'no EV.KILL for a member');
        t.eq(e.hp, e.members.filter((m) => m.alive).length, 'the group\'s HP is its members\' left');
        for (const m of e.members.filter((q) => q.alive)) { e.hit(1, game.player.pos.x, game.player.pos.z, 6.5, false, null, m); t.frames(2); }
      } finally { R.off(); D.freezeAI(false); }
      t.eq(R.got.filter((q) => q.p.target === e).length, 1, 'one EV.KILL for the group, at the last member');
      t.ok(!game.enemies.includes(e) && e.removed && e.members.every((m) => !m.root.parent), 'the group and every member are gone');
    }],
    ['turret: never moves; turns at 90°/s; the aim stripe is drawn ≥ 0.55 s before damage; a gold reload follows', async (t) => {
      const { game, D } = t;
      await enter(t);
      const R = rec(game, [EV.TELEGRAPH]), H = stubHurt(game);
      let e, x0, z0, stripeAt = null, reload = 0, turn = 0, moved = 0;
      try {
        // spawned facing away: it turns to Pip at `turn` °/s
        e = D.actors.spawn('test_turret', SPOT[0], SPOT[1] - 6, { face: true });
        e.facing = e.prevFacing = e.facing + Math.PI;
        x0 = e.pos.x; z0 = e.pos.z;
        const f0 = e.facing;
        t.frames(30);
        turn = Math.abs(((e.facing - f0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * 180 / Math.PI;
        t.eq(e.hit(1, game.player.pos.x, game.player.pos.z, 9), 'hit', 'always hittable');
        for (let i = 0; i < 6 * 60; i++) {
          t.frames(1);
          moved = Math.max(moved, Math.hypot(e.pos.x - x0, e.pos.z - z0));
          if (stripeAt == null && e.state === 'aim' && e.stripe && e.stripe.active) stripeAt = game.clock.simTime;
          if (e.state === 'reload') { reload++; t.ok(e.opening === true, 'reloading: a gold opening'); }
        }
      } finally { R.off(); H.restore(); }
      const tel = R.got.find((q) => q.p.source === e), hit = H.calls[0];
      t.note('turret', { turnDeg05s: +turn.toFixed(1), stripeToHit: stripeAt != null && hit ? +(hit.t - stripeAt).toFixed(3) : null, reloadTotalS: +(reload / 60).toFixed(2), hurts: H.calls.length });
      t.near(turn, 45, 3, 'it turns 90°/s (45° in 0.5 s)');
      t.ok(moved === 0, 'it never moves (not walking, not knocked back)', { moved });
      t.ok(!!hit && stripeAt != null && hit.t - stripeAt >= 0.55 - 1e-6, 'the stripe is drawn ≥ 0.55 s before the first damage', { stripeAt, hit });
      t.ok(!!tel && !!hit && hit.t - tel.t >= 0.55 - 1e-6, 'its TELEGRAPH ≥ 0.55 s before the first damage');
      t.ok(!!hit && stripeAt != null && hit.t - stripeAt <= e.p.aim + 1.0, 'its first shot runs along the stripe into a standing Pip', { stripeAt, hit });
      t.ok(reload >= 1.1 * 60, 'a 1.2 s reload after a burst', { reload });
    }],
    ['mimic: a chest until Pip is within 2.5 m, then a "?" for 0.8 s before any bite; a poof drops exactly 5 gems and leaves the chest', async (t) => {
      const { game, D } = t;
      await enter(t);
      const H = stubHurt(game), R = rec(game, [EV.TELEGRAPH]);
      let e, t0 = null;
      try {
        e = D.actors.spawn('test_mimic', SPOT[0], SPOT[1] - 4, { face: true });
        const x0 = e.pos.x, z0 = e.pos.z;
        t.frames(60);
        t.ok(e.state === 'disguised' && !e.noticed, 'at 4 m: still a chest', { state: e.state });
        t.ok(e.targetable === false && !game.lockCandidates({ cone: 180, range: 30 }).some((c) => c.o === e), 'disguised: no lock-on');
        t.eq(game.fx.ground.count('alert'), 0, "no '!' or '?' yet");
        t.ok(e.pos.x === x0 && e.pos.z === z0, 'it never moved');
        // 2.6 m: still a chest; 2.0 m: it springs
        standFacing(D, x0, z0 + 2.6, x0, z0); t.frames(20);
        t.eq(e.state, 'disguised', 'at 2.6 m: still a chest');
        standFacing(D, x0, z0 + 2.0, x0, z0);
        const n = until(t, () => e.state === 'spring', 5);
        t0 = game.clock.simTime;
        t.ok(n > 0, 'within 2.5 m it springs');
        t.ok(game.fx.ground.items.some((it) => it.active && it.kind === 'alert' && it.glyph === 'ask'), "a '?' over it");
        until(t, () => H.calls.length > 0, 6 * 60);
      } finally { H.restore(); R.off(); }
      const tel = R.got.find((q) => q.p.source === e), hit = H.calls[0];
      t.note('mimic', { telAfterAsk: tel ? +(tel.t - t0).toFixed(3) : null, hitAfterAsk: hit ? +(hit.t - t0).toFixed(3) : null, bites: H.calls.length });
      t.ok(!!hit, 'then it bites');
      t.ok(!!tel && tel.t - t0 >= 0.8 - 1e-6, 'the bite\'s tell starts only after the 0.8 s "?"', { tel: tel && tel.t, t0 });
      t.ok(!!hit && hit.t - t0 >= 0.8 + 0.6 - 1e-6, 'no bite within 0.8 + 0.6 s of the "?"', { hit: hit && hit.t, t0 });
      // the poof: exactly 5 gems, and the empty chest stays behind
      const before = new Set(game.pickups);
      t.eq(e.hit(99, game.player.pos.x, game.player.pos.z, 6.5, true), 'dead', 'a hit to 0 HP');
      t.frames(2);
      const gems = game.pickups.filter((p) => !before.has(p) && p.kind === 'gem');
      t.eq(gems.reduce((s, p) => s + p.value, 0), 5, 'exactly 5 gems');
      t.ok(!!e.leftover && !!e.leftover.parent && !game.enemies.includes(e), 'the empty chest is left as a prop', { left: !!e.leftover });
      if (e.leftover && e.leftover.parent) e.leftover.parent.remove(e.leftover);
    }],
    ['ghost: unlit a swing whiffs (no EV.HIT, no hit-stop) and lock-on keeps it; lit the same swing hits; the first-light flinch happens once', async (t) => {
      const { game, D } = t;
      await enter(t);
      D.light.clear();
      D.freezeAI(true);
      const e = D.actors.spawn('test_ghost', SPOT[0], SPOT[1] - 1.2, { face: true });
      t.frames(2);
      t.ok(e.hittable === false && e.targetable === true, 'unlit: not hittable, still targetable');
      t.ok(game.lockCandidates({ cone: 180, range: 30 }).some((c) => c.o === e) && game.lockValid(e), 'lock-on keeps an unlit ghost');
      t.near(e.mats[0].opacity, e.p.alphaUnlit, 1e-6, 'drawn at alphaUnlit');
      let S = spy(t), a;
      try { a = swingNow(t, e); } finally { S.off(); }
      t.ok(!a.hit && !a.clink && a.dmg === 0, 'unlit: the swing passes through (no EV.HIT)', a);
      t.eq(S.stops.length, 0, 'no hit-stop for the whiff');
      if (S.audio) t.ok(S.sounds.includes('whoosh'), 'the whiff plays the whoosh', S.sounds);
      const L = D.light(game.player.pos.x, game.player.pos.z, 6);
      t.frames(1);
      t.ok(e.hittable === true, 'lit: hittable');
      t.near(e.mats[0].opacity, 1, 1e-6, 'lit: opaque');
      S = spy(t);
      let b;
      try { b = swingNow(t, e); } finally { S.off(); }
      t.ok(b.hit && b.dmg > 0, 'lit: the same swing hits', b);
      t.ok(S.stops.length > 0, 'a landed hit has its hit-stop');
      D.freezeAI(false);
      // the first touch of light: one flinch, back 1 m in 0.4 s, with a squeak; never again
      t.clearEnemies(); D.light.clear(); t.frames(1);
      const H = stubHurt(game);
      try {
        const g = D.actors.spawn('test_ghost', SPOT[0], SPOT[1] - 5, { face: true });
        t.frames(20);
        t.eq(g.shies, 0, 'no flinch without light');
        const p0 = { x: g.pos.x, z: g.pos.z }, dP = Math.hypot(p0.x - game.player.pos.x, p0.z - game.player.pos.z);
        const lamp = D.light(g.pos.x, g.pos.z, 2);
        const n = until(t, () => g.state === 'shy', 3);
        t.ok(n > 0 && g.shies === 1, 'light touches it: it flinches', { n, shies: g.shies });
        until(t, () => g.state !== 'shy', 60);
        const back = Math.hypot(g.pos.x - game.player.pos.x, g.pos.z - game.player.pos.z) - dP;
        t.note('flinch', { back: +back.toFixed(3) });
        t.near(back, g.p.shyBack, 0.25, 'it flinched back about shyBack (1 m), away from Pip');
        lamp.on = false; t.frames(20); lamp.on = true; t.frames(20);
        t.eq(g.shies, 1, 'the flinch happens once');
      } finally { H.restore(); D.light.clear(); }
      t.ok(L && L.r === 6, 'G.debug.light(x, z, r) → the source');
    }],
    ['ghost: it never passes through a wall between it and Pip', async (t) => {
      const { game, D } = t;
      await enter(t);
      const W = game.world;
      const c = W.addDynamicCollider({ x: SPOT[0], z: SPOT[1] - 3, r: 1.2, kind: 'species_wall', decl: { h: 2 } });
      const H = stubHurt(game);
      let worst = Infinity;
      try {
        const g = D.actors.spawn('test_ghost', SPOT[0], SPOT[1] - 5, { face: true });
        for (let i = 0; i < 5 * 60; i++) { t.frames(1); worst = Math.min(worst, Math.hypot(g.pos.x - c.x, g.pos.z - c.z) - c.r - g.r); }
      } finally {
        H.restore();
        c.active = false; W.colliders.splice(W.colliders.indexOf(c), 1); W.rehash();
      }
      t.note('wall', { closest: +worst.toFixed(3) });
      t.ok(worst >= -0.02, 'it stays outside the wall', { worst });
    }],
    ['dimling: fades in harmless; whiffs unlit; the Lantern makes it flinch once and solid; two wooden swings poof it, its wick gold; +1 in the Bestiary', async (t) => {
      const { game, D } = t, S = game.S;
      let H = null;
      try {
        const e = await dimlingRoom(t);
        if (!e) return;
        const pl = game.player, A = e.p.alphaUnlit;
        t.ok(e.maxHp === 2 && S.swordLevel === 1, 'HP 2, against the wooden sword', { hp: e.maxHp, sword: S.swordLevel });
        // the fade: from nothing to its unlit opacity over 0.7 s, in place and harmless with Pip right on it
        H = stubHurt(game);
        D.teleport(e.pos.x, e.pos.z - 0.3, 0, 0);
        t.ok(e.emerging && e.emergeKind === 'fade' && e.mats.every((m) => m.opacity < 0.05), 'it starts from nothing', { t: e.emergeT, a: e.mats.map((m) => m.opacity) });
        t.eq(e.hit(1, pl.pos.x, pl.pos.z), null, 'not there to be hit yet');
        t.frames(20);
        const half = e.mats[0].opacity, x0 = e.pos.x, y = e.root.position.y;
        t.ok(half > A * 0.3 && half < A * 0.7, 'half way through, half of it', half);
        t.ok(e.root.scale.x > 0.9 && y > e.pos.y + 0.39 && y < e.pos.y + 0.56, 'full size where it floats', { s: e.root.scale.x, y });
        until(t, () => !e.emerging, 60);
        t.ok(H.calls.length === 0 && e.pos.x === x0, 'no harm and no move while it fades in');
        t.near(e.emergeDur, 0.7, 1e-9, 'emerge, s');
        // it keeps between 0.4 and 1.2 m up while it bobs
        D.freezeAI(true);
        let lo = Infinity, hi = -Infinity;
        for (let i = 0; i < 110; i++) { t.frames(1); const q = e.root.position.y - e.pos.y; lo = Math.min(lo, q); hi = Math.max(hi, q); }
        t.ok(lo >= 0.4 - 1e-6 && hi + 0.64 <= 1.2 + 0.01 && hi - lo > 0.13, 'its body stays 0.4-1.2 m up, bobbing 0.15 m', { lo, hi });
        const hb = e.hurtbox({});
        t.ok(Math.abs(hb.y0 - e.pos.y - 0.4) < 1e-6 && Math.abs(hb.y1 - e.pos.y - 1.2) < 1e-6, 'and so does its hurt volume', hb);
        // unlit: the swing goes through
        const swing = () => { t.resetPlayer(); D.teleport(e.pos.x, e.pos.z - 1.2, 0, 0); t.frames(2); e.iframes = 0; const h0 = e.hp; t.press('attack'); t.frames(45); return h0 - e.hp; };
        t.ok(!game.lantern.on && !e.hittable && e.targetable, 'unlit: not to be hit, still a lock-on target');
        let Q = spy(t), d;
        try { d = swing(); } finally { Q.off(); }
        t.ok(d === 0 && Q.stops.length === 0 && (!Q.audio || Q.sounds.includes('whoosh')), 'an unlit swing whiffs', { d, stops: Q.stops, sounds: Q.sounds });
        // first light: one flinch, one squeak of its own
        D.freezeAI(false);
        Q = spy(t);
        try {
          raise(t);
          const n = until(t, () => e.state === 'shy', 3);
          t.ok(n >= 0 && e.shies === 1, 'the raised Lantern makes it flinch', { n, shies: e.shies });
          until(t, () => e.state !== 'shy', 60);
          lower(t); t.frames(20); raise(t); t.frames(20);
        } finally { Q.off(); }
        t.eq(e.shies, 1, 'once');
        if (Q.audio) t.eq(Q.sounds.filter((s) => s === 'dimSqueak' || s === 'squeak').join(), 'dimSqueak', 'with its own squeak');
        D.freezeAI(true); t.frames(1);
        t.near(Math.max(...e.mats.map((m, i) => (e.wick.includes(m) ? 0 : m.opacity))), 0.85, 1e-6, 'lit: the body at 0.85');
        t.ok(e.wick.length === 1 && e.wick[0].emissive.getHex() === 0, 'its wick is out');
        // two swings
        const n0 = S.bestiary.dimling || 0, R = rec(game, [EV.KILL]);
        try {
          t.eq(swing(), 1, 'the first swing takes 1');
          t.ok(e.alive && !e.removed, 'it is still there');
          t.resetPlayer(); D.teleport(e.pos.x, e.pos.z - 1.2, 0, 0); t.frames(2); e.iframes = 0;
          t.press('attack');
          t.ok(until(t, () => e.removed, 60) > 0, 'the second poofs it');
          t.eq(R.got.filter((q) => q.p.target === e && q.p.type === 'dimling').length, 1, 'one EV.KILL');
        } finally { R.off(); }
        t.eq(S.bestiary.dimling, n0 + 1, 'the Bestiary counts it');
        const w = e.wick[0];
        t.ok(e.root.parent === game.scene && w.emissive.getHex() === ENEMY.dimling.poof && w.emissiveIntensity === 1.2, 'the poof: the wick is lit gold', { hex: w.emissive.getHexString(), k: w.emissiveIntensity });
        t.frames(35);
        const body = e.mats.find((m) => m !== w);
        t.ok(e.root.parent === game.scene && w.opacity === 1 && body.opacity === 0, 'the wick outlasts the body', { wick: w.opacity, body: body.opacity });
        t.frames(25);
        t.ok(!e.root.parent && game.fx.lingers.length === 0, 'and is gone within a second');
        t.ok(D.dungeon.waves().cleared.includes('r3'), 'the room is cleared');
        // left early: what a poof leaves goes with a new session's actors
        const f = D.actors.spawn('dimling', pl.pos.x, pl.pos.z + 2);
        f.hp = 0; f.alive = false; t.frames(1);
        t.eq(game.fx.lingers.length, 1, 'another poof');
        game.resetEntities();
        t.ok(game.fx.lingers.length === 0 && !f.root.parent, 'a realm swap or a Continue takes it away at once');
      } finally { if (H) H.restore(); await leaveRoom(t); }
    }],
    ['dimling: without the Lantern a lit room or a torch\'s 4 m make it solid, and the dark does not (what the solver assumes)', async (t) => {
      const { game, D } = t;
      let rooms = null;
      try {
        if (!await goRealm(t, 'sandbox_dungeon')) return;
        const W = game.world, c = W.dungeon, room = (id) => c.rooms.find((r) => r.id === id), r1 = room('r1'), r3 = room('r3');
        rooms = [r1, r1.dark];
        delete game.S.items.lantern; delete game.S.flags.equip;
        t.clearEnemies(); D.freezeAI(true); D.god(true); D.light.clear();
        t.ok(!game.lantern.on, 'the Lantern is down');
        // a Dimling at (x, z) with Pip 1.2 m north of it: is it solid, and what does a swing take?
        const at = (x, z) => {
          t.clearEnemies(); t.resetPlayer();
          const e = D.actors.spawn('dimling', x, z, { face: true });
          D.teleport(x, z - 1.2, 0, 0); t.frames(2); e.iframes = 0;
          const h0 = e.hp, solid = e.hittable;
          t.press('attack'); t.frames(30);
          return solid + ' ' + (h0 - e.hp);
        };
        // the torches light 4 m round them, all of them
        t.eq(W.lamps.length, 6, 'six torches');
        for (const l of W.lamps) {
          const sx = l.x < 0 ? 1 : -1;   // toward the middle of the hall: the next torch there is over 8 m away
          t.ok(game.litAt(l.x + sx * 3.9, l.z) && !game.litAt(l.x + sx * 4.1, l.z), l.id + ': lit 3.9 m from it, not at 4.1 m');
        }
        const m1 = r1.centre, far = (x, z) => Math.min(...W.lamps.map((l) => Math.hypot(l.x - x, l.z - z)));
        t.ok(!r1.dark && far(m1.x, m1.z) > 5, 'the middle of the lit hall, away from its torches', far(m1.x, m1.z));
        t.eq(at(m1.x, m1.z), 'true 1', 'the lit room: solid, the swing lands');
        r1.dark = true;
        t.eq(at(m1.x, m1.z), 'false 0', 'the same place in a dark room: the swing passes through');
        const l1 = W.lamps.find((l) => l.id === 'r1:t1'), tx = l1.x + 2, tz = l1.z + 2;
        t.eq(at(tx, tz), 'true 1', 'by a torch in a dark room: solid, the swing lands');
        r1.dark = rooms[1];
        const k = c.ents['r3:%1'], x3 = k.x, z3 = k.z - 2;
        t.ok(r3.dark && W.roomAt(x3, z3) === c.rooms.indexOf(r3) && far(x3, z3) > 5, 'the dark room, away from every torch', { x3, z3, far: far(x3, z3) });
        t.eq(at(x3, z3), 'false 0', 'there it is not to be hit');
      } finally { if (rooms) rooms[0].dark = rooms[1]; D.freezeAI(false); t.clearEnemies(); if (game.realms.id !== 'home') await D.realm('home'); }
    }],
    ['dimling: the light round its lit wick is as bright at 30, 60 and 144 frames a second, stays on the wick and goes with it', async (t) => {
      const { game, D } = t, rnd = Math.random, P = game.fx.add;
      try {
        await enter(t);
        D.freezeAI(true);
        const sums = {};
        for (const hz of [30, 60, 144]) {
          t.clearEnemies(); game.fx.clearLingers(); t.frames(90);
          const e = D.actors.spawn('dimling', SPOT[0], SPOT[1] - 3, { face: true });
          t.frames(1);
          Math.random = () => 0.99;   // (no drop)
          e.hp = 0; e.alive = false;
          t.frames(Math.round(0.5 * hz), { dt: 1 / hz });
          Math.random = rnd;
          const w = new t.THREE.Vector3().setFromMatrixPosition(e.wickNode.matrixWorld);
          const glows = () => P.list.map((p, i) => [p, P.col[i * 4] * P.col[i * 4 + 3], Math.hypot(p.x - w.x, p.y - w.y, p.z - w.z)]).filter(([p, , d]) => p.shape === SHAPE.SOFT && d < 0.12);
          sums[hz] = glows().reduce((s, g) => s + g[1], 0);
          t.ok(game.fx.lingers.length === 1 && sums[hz] > 0.1, hz + ': a warm light on the wick', sums);
          t.frames(Math.round(0.45 * hz), { dt: 1 / hz });
          t.ok(game.fx.lingers.length === 0 && glows().length === 0, hz + ': gone with it');
        }
        t.note('light', sums);
        for (const hz of [30, 144]) t.near(sums[hz] / sums[60], 1, 0.05, hz + ' frames a second against 60');
        // taken away early (a realm swap, a Continue): the light too
        const f = D.actors.spawn('dimling', SPOT[0], SPOT[1] - 3, { face: true }), n0 = P.list.length;
        f.hp = 0; f.alive = false; t.frames(3);
        const at = f.wickNode.getWorldPosition(new t.THREE.Vector3());
        game.fx.clearLingers(); t.frames(1);
        t.ok(!P.list.some((p) => p.life > 1.5 && Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z) < 0.3), 'cleared early: no light stays behind', { n0, n: P.list.length });
      } finally { Math.random = rnd; D.freezeAI(false); t.clearEnemies(); }
    }],
    ['dimling: unlit in its dark room the chime comes ≥ 0.55 s before the bump, in view and behind', async (t) => {
      const { game, D } = t;
      try {
        const e = await dimlingRoom(t);
        if (!e) return;
        // the wave poofed first: a cleared room spawns nothing more
        e.hp = 0; e.alive = false; t.frames(70);
        t.ok(D.dungeon.waves().cleared.includes('r3') && !game.enemies.length, 'the room is empty');
        const rows = {};
        for (const rel of [0, 180]) {
          t.clearEnemies(); t.resetPlayer(); D.teleport(0, 4, Math.PI / 2, 0); lower(t);
          const A = t.G.audio, orig = A && A.play, cues = [];   // the bus's own calls (js/audio-bus.js)
          if (orig) A.play = function (n, o) { cues.push([n, o]); return orig.call(this, n, o); };
          let r;
          try { r = leadRun(t, 'dimling', rel, 7, 4); } finally { if (orig) A.play = orig; }
          rows[rel] = { first: r.first == null ? null : +r.first.toFixed(3), worst: +r.worst.toFixed(3), tel: r.tel, hits: r.hits };
          t.ok(!game.lantern.on && r.hits > 0, rel + ': in the dark the bump connects', rows[rel]);
          t.ok(r.first >= 0.55 - 1e-6 && r.worst >= 0.55 - 1e-6, rel + ': first TELEGRAPH → damage ≥ 0.55 s', rows[rel]);
          const chimes = cues.filter(([n]) => n === 'dimChime');
          if (orig) t.ok(chimes.length > 0 && !cues.some(([n]) => n === 'ghostChime') && chimes.every(([, o]) => Number.isFinite(o.x) && o.dur >= 0.65 - 1e-9), rel + ': with its own chime, from where it is, as long as the wind-up', cues.map(([n]) => n));
        }
        t.note('lead', rows);
      } finally { await leaveRoom(t); }
    }],
    ['dimling: it drifts over a pit at the height of the floor, casts no shadow there, drops its gem on the floor and never leaves through a wall', async (t) => {
      const { game, D } = t, rnd = Math.random;
      let H = null;
      try {
        if (!await goRealm(t, 'sandbox_dungeon')) return;
        const W = game.world;
        t.clearEnemies(); t.resetPlayer();
        // the middle of r3's pit (its 2 × 2 `_` tiles); Pip on its east side, the Dimling on its west
        let n = 0, px = 0, pz = 0;
        for (let z = -20; z < 20; z++) for (let x = -20; x < 20; x++) if (W.hazard(x + 0.5, z + 0.5)) { n++; px += x + 0.5; pz += z + 0.5; }
        px /= n; pz /= n;
        t.ok(W.hazard(px, pz) && W.ground(px, pz) < -3, 'the middle of the pit', { px, pz, y: W.ground(px, pz) });
        D.teleport(px + 3, pz, -Math.PI / 2, 0); t.frames(2);
        H = stubHurt(game);
        const e = D.actors.spawn('dimling', px - 3, pz, { face: true });
        let over = 0, low = 0, shade = 0, wall = Infinity;
        const near = [];
        for (let i = 0; i < 9 * 60 && over < 60; i++) {
          t.frames(1);
          if (!W.hazard(e.pos.x, e.pos.z)) continue;
          over++; if (Math.abs(e.pos.y) > 1e-6) low++; if (e.blob({})) shade++;
        }
        t.ok(over >= 60, 'it comes straight over the pit', { over, pos: e.pos.toArray() });
        t.ok(low === 0 && shade === 0, 'at the floor\'s height, with no shadow in the air', { low, shade });
        // a gem from a poof over the pit
        D.freezeAI(true); e.pos.set(px, 0, pz); e.prev.copy(e.pos); Math.random = () => 0; const had = new Set(game.pickups);
        e.hp = 0; e.alive = false; t.frames(1); Math.random = rnd;
        const g = game.pickups.find((q) => !had.has(q) && q.kind === 'gem');
        let gy = Infinity, off = 0;
        for (let i = 0; g && i < 60; i++) { gy = Math.min(gy, g.pos.y); if (W.hazard(g.pos.x, g.pos.z)) off++; t.frames(1); }
        t.ok(!!g && off === 0 && gy > 0, 'its gem falls on the floor on Pip\'s side', { off, gy, at: g && g.pos.toArray(), pip: game.player.pos.toArray() });
        D.freezeAI(false);
        // Pip on the far side of r3's west wall (its middle 7 m west of the pit's): it presses against the wall for 6 s
        const wx = px - 8;
        t.clearEnemies(); D.teleport(wx - 2.5, pz + 3, Math.PI / 2, 0); t.frames(2);
        const f = D.actors.spawn('dimling', wx + 2.5, pz + 3, { face: true });
        f.noticed = true;
        for (let i = 0; i < 6 * 60; i++) { t.frames(1); W.nearColliders(f.pos.x, f.pos.z, 2, near); for (const c of near) if (c.body !== false && c.active !== false) wall = Math.min(wall, shapeDist(c, f.pos.x, f.pos.z) - f.r); }
        t.note('wall', { closest: +wall.toFixed(3), x: +f.pos.x.toFixed(2) });
        t.ok(wall > -0.02 && wall < 0.3 && f.pos.x > wx, 'it reaches the wall and stays on its side', { wall, x: f.pos.x });
      } finally { Math.random = rnd; if (H) H.restore(); D.freezeAI(false); if (game.realms.id !== 'home') await D.realm('home'); }
    }],
    ...duskwickSpecies(async (t) => { await enter(t); return SPOT; }),
    ['S-089 spawning: each region rolls its own two, monkeys at palms; nothing in a town or within 12 m of it, Dimlings only in the dark and there to stay', async (t) => {
      await enter(t);
      const L = littleDuskwick(t), H = stubHurt(t.game);
      let r;
      try { r = await spawnRules(t, { secs: 32, spots: L.spots }); } finally { H.restore(); t.clearEnemies(); L.off(); }
      t.note('spawned', r.seen);
      t.eq(r.bad.join('; '), '', 'every rule holds, at the spawn and for the second after it');
      for (const k of ['embersands:sizzle_beetle', 'embersands:coco_clonk', 'coralsteps:sizzle_beetle', 'coralsteps:coco_clonk']) t.ok(r.seen[k] > 0, k, r.seen);
      t.ok(Object.keys(r.seen).some((k) => k.endsWith(':dimling')), 'Dimlings in the dark corner', r.seen);
    }],
  ], { desc: 'S-041 / S-042: burrower, shield, splitter, kiter, swarm, turret, mimic and ghost on the debug test species in the sandbox; S-058: the Dimling in the test dungeons; S-089: the Sizzle Beetle and the Coco Clonk', prepare: { view: 'fp' } });
}
