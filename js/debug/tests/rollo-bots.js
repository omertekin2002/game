// Sir Rollo's balance (S-061b; docs/roadmap/bible/creatures.md#balance-targets): two players of the WP5 round-3 kind fight him from the
// door to the last hit, in sim time, each fight from its own seed.
//   careful        reads every tell `react` s after it shows: out of the roll's stripe sideways, to the nearest spot outside every pebble
//                  circle; swings only in openings; at a sulk goes round the ball until the nearest pit-plate lies behind it, and swings
//                  when the arrow lies on it. It turns no faster than a hand does and walks the eight ways four keys give.
//   never-dodging  looks at him, holds forward and swings every 0.18 s
// `balance(t, ROW)` plays a row's fights and checks it; rows are kept, so that the rematch can be measured against the first fight. The
// heavy suite `bosses-heavy` plays the whole table (local: `INPAGE_GPU=1 node tests/inpage.mjs bosses-heavy`, or its shards), `bosses` one
// seed of each player.
import { BOSS_DEFS } from '../../boss/defs.js';
import { HALL_IN } from '../../boss/arena.js';
import { clamp, wrapAngle } from '../../util.js';

const KEY = 'under_roots:rollo', D2R = Math.PI / 180;
/** how a careful player sees and turns: s before a new tell is acted on, °/s */
export const HUMAN = { react: 0.25, turn: 300 };
/** the longest fight played (s) */
const MAX = 240;

const boss = (t) => t.game.bosses[KEY], hall = (t) => t.game.world.arenas.rollo;

/** the careful player for one fight → step(b, now): sets this frame's look, keys and sword */
export function careful(t, { react, turn } = HUMAN) {
  const { game, D } = t, a = hall(t), pl = game.player, dt = 1 / 60;
  let st = '', since = 0, lastHit = -9;
  const inside = (x, z, m = 0.35) => x > a.x0 + m && x < a.x1 - m && z > a.z0 + m && z < a.z1 - m;
  return (b, now) => {
    if (b.state !== st) { st = b.state; since = now; }
    const p = pl.pos, dx = b.pos.x - p.x, dz = b.pos.z - p.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz), seen = now - since >= react;
    let mv = null, face = to, hit = false;
    const go = (x, z) => { mv = Math.atan2(x, z); };
    if ((st === 'rollWind' && seen) || st === 'roll') {
      // out of the stripe, on the side he stands on (the other when a wall is there); once he is past, after him
      const fx = Math.sin(b.cd), fz = Math.cos(b.cd), side = -dx * fz + dz * fx, along = -dx * fx - dz * fz;
      if (Math.abs(side) < 2.0 && along > -1.2) {
        const s0 = side >= 0 ? 1 : -1, s = inside(p.x + s0 * fz * 2.4, p.z - s0 * fx * 2.4) ? s0 : -s0;
        go(s * fz, -s * fx);
      } else if (st === 'roll') go(dx, dz);
    } else if ((st === 'pebbleWind' || st === 'pebbleFall') && seen && b.marks) {
      const clear = (x, z, m) => b.marks.every((q) => Math.hypot(q.x - x, q.z - z) > m);
      if (!clear(p.x, p.z, 1.3)) {
        let best = null;
        for (let r = 0.4; r <= 3.2 && !best; r += 0.4) for (let i = 0; i < 24 && !best; i++) {
          const x = p.x + Math.sin(i * 15 * D2R) * r, z = p.z + Math.cos(i * 15 * D2R) * r;
          if (inside(x, z) && Math.hypot(x - b.pos.x, z - b.pos.z) > b.room && clear(x, z, 1.35)) best = [x - p.x, z - p.z];
        }
        if (best) go(...best);
      }
    } else if (st === 'sulk') {
      if (!b.knock && seen) {
        const P = a.plates.reduce((m, q) => (Math.hypot(q.x - b.pos.x, q.z - b.pos.z) < Math.hypot(m.x - b.pos.x, m.z - b.pos.z) ? q : m));
        const want = Math.atan2(P.x - b.pos.x, P.z - b.pos.z), at = Math.atan2(-dx, -dz), off = wrapAngle(want + Math.PI - at);
        if (d < 3) face = want;
        const R = Math.abs(off) > 0.5 ? 2.2 : 1.85, w = at + clamp(off, -0.7, 0.7);
        const x = clamp(b.pos.x + Math.sin(w) * R, a.x0 + 0.35, a.x1 - 0.35), z = clamp(b.pos.z + Math.cos(w) * R, a.z0 + 0.35, a.z1 - 0.35);
        if (Math.abs(off) > 0.2 || d > 2.2) go(x - p.x, z - p.z);
        else hit = Math.abs(wrapAngle(game.view.yaw - want)) < 0.12 && now - lastHit > 0.38;
      }
    } else if (b.opening) { if (seen) { if (d > 2.3) go(dx, dz); hit = d < 2.8 && now - lastHit > 0.2; } }
    else if (d > 6) go(dx, dz);
    else if (d < 3.4) go(-dx, -dz);
    const most = turn * D2R * dt, yaw = game.view.yaw + clamp(wrapAngle(face - game.view.yaw) * Math.min(1, dt * 14), -most, most);
    D.look(yaw, clamp(Math.atan2(-0.33, Math.max(d, 1.5)), -0.5, 0.25));
    if (mv == null) D.move(0, 0); else { const k = Math.round(wrapAngle(yaw - mv) / (Math.PI / 4)) * (Math.PI / 4); D.move(+Math.sin(k).toFixed(3), +Math.cos(k).toFixed(3)); }
    if (hit) { lastHit = now; t.press('attack'); }
  };
}
/** the never-dodging player (js/debug/tests/wp5.js r3 balance) → step(b, now) */
export function never(t) {
  const { game, D } = t;
  let n = 0;
  return (b) => { const q = game.lockPoint(b); D.lookAt(q.x, q.y, q.z); D.move(0, 1); if (n++ % 11 === 0) t.press('attack'); };
}

/** one fight, from the door (a rematch: from the Wake) to the last hit or a dizzy Pip → { seed, end: 'win' | 'dizzy' | 'time', T (s from the end
 *  of the intro), lost (HP), boss (his HP left), sulks, plates, rolls, pebbles, dealt, hurt (HP by his state) } */
export function fightOnce(t, { player, seed, sword = 1, hearts = 4, rematch = false, react }) {
  const { game, D } = t, S = game.S, pl = game.player, a = hall(t);
  if (game.fight) game.endFight(true);
  t.clearEnemies(); t.resetPlayer(); D.move(0, 0); D.god(false); D.freezeAI(false);
  S.maxHp = S.hp = 2 * hearts; S.swordLevel = sword; pl.setSword(sword);
  if (boss(t)) { boss(t).remove(); delete game.bosses[KEY]; }
  for (const k of ['handover:', 'nap:']) if (rematch) S.flags[k + KEY] = true; else delete S.flags[k + KEY];
  if (rematch) S.bosses[KEY] = true; else delete S.bosses[KEY];
  game.spawnWorldActors(); game.enemies = [];
  for (const P of [game.fx.norm, game.fx.add]) { P.free.push(...P.list); P.list.length = 0; }   // (a seed's fight is the same whatever was played before it: see rehearse, too)
  game.time = 0; game.ambT = 0; game._tgt = null; game.view.shk.reset();
  D.seed(seed);
  const b0 = boss(t);
  if (rematch) { D.teleport(b0.pos.x, b0.pos.z - 2.6, 0, 0); t.frames(2); game.wakeRematch(b0); }
  else D.teleport(a.door.x, a.door.z + HALL_IN + 0.1, 0, 0);
  const out = { seed, end: 'time', T: 0, lost: 0, boss: 0, sulks: 0, plates: 0, rolls: 0, pebbles: 0, dealt: {}, hurt: {} };
  for (let i = 0; i < 300 && !(game.fight && game.fight.phase === 'fight'); i++) t.frames(1);
  const b = boss(t), step = player === 'never' ? never(t) : careful(t, { ...HUMAN, ...(react != null ? { react } : {}) }), names = { sulk: 'sulks', plated: 'plates', rollWind: 'rolls', pebbleWind: 'pebbles' };
  if (!game.fight || b.rematch !== rematch) { out.end = 'no fight'; return out; }
  let st = '', n = 0, was = b.state, hp = b.hp, mine = S.hp;
  const count = () => {   // what this frame cost either, under the state it began in
    if (b.hp < hp) out.dealt[was] = (out.dealt[was] || 0) + hp - b.hp;
    if (S.hp < mine) out.hurt[was] = (out.hurt[was] || 0) + mine - S.hp;
    was = b.state; hp = b.hp; mine = S.hp;
  };
  for (; n < MAX * 60; n++) {
    count();
    if (pl.state === 'dizzy' || S.hp <= 0) { out.end = 'dizzy'; break; }
    if (b.dying) { out.end = 'win'; break; }
    if (b.state !== st) { st = b.state; if (names[st]) out[names[st]]++; }
    step(b, n / 60);
    t.frames(1);
  }
  D.move(0, 0);
  out.T = +(n / 60).toFixed(1); out.lost = S.maxHp - Math.max(0, S.hp); out.boss = b.hp;
  if (pl.state === 'dizzy') for (let i = 0; i < 360 && (game.fight || game.trans || pl.state !== 'normal'); i++) t.frames(1);   // he wakes at the entrance
  if (game.fight) game.endFight(true);
  return out;
}
let rehearsed = false;
/** the page's first fight is not the one its seed gives later: what a fight draws for the first time (a stripe, a pebble …) is made then
 *  and kept, and three.js takes the ids of a new object from Math.random. So a whole fight, all his moves and a hit or two in it, goes
 *  before the first that counts */
export function rehearse(t) {
  if (rehearsed) return;
  rehearsed = true;
  fightOnce(t, { player: 'careful', seed: 1 });
  fightOnce(t, { player: 'never', seed: 1 });
}
export const median = (v) => { const s = v.slice().sort((x, y) => x - y), n = s.length >> 1; return s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; };

/** the table: a row's fights and what each and all of them must be (creatures.md#balance-targets, docs/roadmap/steps/M05-M08.md S-061b) */
export const ROWS = {
  wooden: { player: 'careful', sword: 1, hearts: 4, seeds: 20 },
  shiny: { player: 'careful', sword: 2, hearts: 4, seeds: 10 },
  never: { player: 'never', sword: 1, hearts: 4, seeds: 10 },
  rematch: { player: 'careful', sword: 2, hearts: 6, seeds: 10, rematch: true },
};
/** is this fight inside the careful player's band: won in 45-90 s with at most three hearts lost */
export const inBand = (r) => r.end === 'win' && r.T >= 45 && r.T <= 90 && r.lost <= 6;
const played = new Map();
/** the fights of row `name`, seeds 1 to its `seeds` (o.seeds: only so many, or a list), played once a page → [fightOnce's rows] */
export async function play(t, name, o = {}) {
  const R = ROWS[name], n = o.seeds || R.seeds, seeds = Array.isArray(n) ? n : Array.from({ length: n }, (_, i) => i + 1), key = name + ':' + seeds + ':' + (o.react ?? '');
  if (!played.has(key)) {
    rehearse(t);
    const out = [];
    for (const seed of seeds) { out.push(fightOnce(t, { ...R, seed, ...(o.react != null ? { react: o.react } : {}) })); await t.wait(0); }
    played.set(key, out);
  }
  return played.get(key);
}
/** a row's fights in short: 'seed end T -lost (plates/sulks, rolls+pebbles)' */
export const short = (rows) => rows.map((r) => `${r.seed} ${r.end} ${r.T}s -${r.lost}${r.end === 'win' ? '' : ' boss ' + r.boss} (${r.plates}/${r.sulks}, ${r.rolls}+${r.pebbles})`);
/** the HP either lost, by his state, over all of rows */
export const byState = (rows) => ['dealt', 'hurt'].map((k) => rows.reduce((o, r) => { for (const s in r[k]) o[s] = (o[s] || 0) + r[k][s]; return o; }, {}));
/** Pip as he was before the fights */
export function kept(t) {
  const S = t.game.S, pl = t.game.player, was = [S.maxHp, S.hp, S.swordLevel];
  return () => { [S.maxHp, S.hp, S.swordLevel] = was; pl.setSword(S.swordLevel); };
}
/** opts.tune { cool, coolP2, n, nP2, timeout }: other numbers for this run (the ones the step may tune) → put them back */
export function tuned(t) {
  const d = BOSS_DEFS[KEY], P = d.moves.pebbles, u = (t.opts && t.opts.tune) || {}, was = [d.cool, d.coolP2, P.n, P.nP2, d.moves.sulk.timeout];
  const set = (v) => { [d.cool, d.coolP2, P.n, P.nP2, d.moves.sulk.timeout] = v; };
  set([u.cool || was[0], u.coolP2 || was[1], u.n || was[2], u.nP2 || was[3], u.timeout || was[4]]);
  return () => set(was);
}
