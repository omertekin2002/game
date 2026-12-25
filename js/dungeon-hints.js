// A dungeon's own hints for Ask the Tree (S-059; docs/roadmap/bible/dungeons.md#rules R10, systems.md#hints). Pure: no
// Three.js, DOM or storage. A dungeon's data has `hints: [{ id, after, until, has }]`, in the order Pip meets the puzzles:
//   id     the pair of texts `ht.<id>.n` (the nudge) and `ht.<id>.a` (the answer)
//   after  entity ids, all of them done before this hint is any use (none: from the start)
//   until  entity ids: once one of them is done the hint is over
//   has    an ability Pip must own (js/abilities.js)
//   rooms  room ids: while Pip is in one of them (ctx.room) this pair goes before the others (S-060b)
// A solved Hollow (S-073) has no more to ask.
// "Done" is what the save says of an entity: opened or taken (`open`, a chest), lit, a switch turned on, the flip hit, or, for a live bridge (S-093b), a
// stone on each of its plates.
// dungeonHint(S, ctx) is the hint source (js/hints.js registerHintSource; js/dungeon-mod.js registers it): the first pair that
// still helps, while Pip is in that dungeon.
import { DUNGEON_DATA } from './realms/recipes/dungeon.js';
import { has as hasAbility } from './abilities.js';
import { dstate, flipped, solvedHollow, stoneRaises } from './dungeon-puzzle.js';
import { compile } from './realms/dungeon-compile.js';

const MAPS = new Map(), mapOf = (id) => MAPS.get(id) || MAPS.set(id, compile(DUNGEON_DATA[id])).get(id);   // (compiled once, for the hints alone)

/** is entity `ent` of dungeon id done in save S? */
export function entDone(S, id, ent) {
  const D = dstate(S, id) || {}, e = Object.hasOwn(DUNGEON_DATA, id) ? DUNGEON_DATA[id].entities?.[ent] : null;
  if (e && e.flip) return flipped(D);
  if (e && e.kind === 'bridge' && e.live) { const c = mapOf(id); return stoneRaises(c, c.ents[ent], D); }
  return ['open', 'lit', 'state'].some((f) => !!(D[f] && D[f][ent] === true)) || !!(S && S.chests && S.chests[id + ':' + ent]);
}
export function dungeonHint(S, ctx = {}) {
  const id = ctx.realm, data = Object.hasOwn(DUNGEON_DATA, id) ? DUNGEON_DATA[id] : null, done = (e) => entDone(S, id, e);
  const all = ((data && !solvedHollow(S, id) && data.hints) || []).filter((x) => (x.after || []).every(done) && !(x.until || []).some(done) && (!x.has || hasAbility(S, x.has)));
  const h = all.find((x) => ctx.room && (x.rooms || []).includes(ctx.room)) || all[0];
  return h ? [`ht.${h.id}.n`, `ht.${h.id}.a`] : null;
}
