// splitter (S-041): moves and attacks as a hopper (its own attack: the hopper's crouch and hop); at 0 HP it poofs and `n`
// children of `childType` (a hopper species) emerge at the poof point, spread CHILD_GAP m apart, harmless for
// `childEmerge` s (the shipped emerge), each with `childHp` HP and its own token turns. Children never split and stay
// outside the region's max (spawn.js); they count against CFG.maxEnemies, and once that is full the rest are not
// spawned. Bible: creatures.md#archetype-table
import { G } from '../core.js';
import { CFG, ENEMY } from '../data.js';
import { rand, TAU } from '../util.js';
import hopper from './hopper.js';

const CHILD_GAP = 1.2;   // neighbouring children emerge this far apart (m)

/** the children's spots: n points CHILD_GAP apart around the poof point (n = 2: a pair across it), random turn */
export function childSpots(x, z, n, a0 = rand(0, TAU)) {
  if (n <= 1) return [{ x, z }];
  const R = CHILD_GAP / 2 / Math.sin(Math.PI / n), out = [];
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; out.push({ x: x + Math.sin(a) * R, z: z + Math.cos(a) * R }); }
  return out;
}

/** the poof: up to n children while fewer than CFG.maxEnemies enemies live (a spot off walkable ground: the poof point) */
function split(e, game) {
  const P = e.p, W = G.world;
  if (e.child || !ENEMY[P.childType]) return [];
  const out = [];
  for (const s of childSpots(e.pos.x, e.pos.z, P.n)) {
    if (game.enemies.filter((o) => o.alive && !o.removed).length >= CFG.maxEnemies) break;
    const ok = W.walkable(s.x, s.z) && W.hAt(s.x, s.z) >= 0.05;
    // e.constructor: Enemy itself (importing entities.js here would close an import cycle through js/ai/index.js)
    const c = new e.constructor(P.childType, ok ? s.x : e.pos.x, ok ? s.z : e.pos.z, { child: true, emerge: P.childEmerge });
    c.hp = c.maxHp = P.childHp;
    game.addEnemy(c);
    c.emerge('ground');
    out.push(c);
  }
  return out;
}

export default {
  ...hopper,
  id: 'splitter',
  // the hopper's numbers for its own attack, and childType: the children's species (a hopper species); n: how many;
  // childHp: each child's HP; childEmerge: their harmless emerge (s); tier: pattern tier (creatures.md#tiers; only 1 is
  // built)
  defaults: { ...hopper.defaults, childType: 'slime', n: 2, childHp: 1, childEmerge: 0.7, tier: 1 },
  ranges: { n: [2, 3] },
  hooks: { ...hopper.hooks, onPoof: (e, game) => { e.children = split(e, game); } },
};
