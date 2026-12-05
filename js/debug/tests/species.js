// S-041 in-page suite `species` (registered by js/debug/tests.js; only loaded with ?debug=1): the burrower, shield, splitter
// and kiter archetypes on their debug test species (js/ai/test-species.js) in the sandbox realm. Every test enters the
// sandbox with G.debug.realm('sandbox') (prepare() brings Pip home again before the next one) and stands Pip at SPOT,
// clear of the sign, the portal home and the rock ring. Bible: docs/roadmap/bible/creatures.md#archetype-table
import { EV } from '../../events.js';
import { CFG } from '../../data.js';
import { yawOf } from '../../util.js';
import { leadRun, rec, stubHurt, noSpawns } from './wp5.js';

const SPOT = [0, -6, Math.PI];   // x, z, yaw: looking toward −z, away from the sign and the portal home
const TYPES = ['test_burrower', 'test_shield', 'test_splitter', 'test_kiter'];
// lead runs: the spawn distance (m) per species (the kiter keeps 6-10 m; the burrower travels under Pip from reach)
const LEAD_DIST = { test_burrower: 5, test_shield: 3.5, test_splitter: 3.5, test_kiter: 8 };

/** into the sandbox, the test species installed, Pip at SPOT with no enemies and no spawns */
async function enter(t) {
  const { game, D } = t;
  const r = await D.realm('sandbox');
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

export default function register(suite) {
  suite('species', [
    ['lead: each test species draws its tell ≥ 0.55 s before its first damage, in view and behind', async (t) => {
      const { D } = t;
      await enter(t);
      const rows = {};
      for (const ty of TYPES) for (const rel of [0, 180]) {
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
        const R = rec(game, [EV.KILL]);
        let res;
        try { res = e.hit(99, game.player.pos.x, game.player.pos.z, 6.5, true); t.frames(3); } finally { R.off(); }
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
  ], { desc: 'S-041: burrower, shield, splitter and kiter on the debug test species in the sandbox', prepare: { view: 'fp' } });
}
