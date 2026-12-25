// The villagers who come later (S-068a on; docs/roadmap/bible/cast.md, atlas-home.md#spots): everyone who is not one of the six js/data.js NPCS that
// stand in Sprout Village from the first day (those keep their generator spots, W.npcSpots). Pure data and rules.
//  A row: { id, name, key (the npc_<id> model slot in assets/manifest.js; without a GLB the js/content/looks.js record of that id is built),
//    model (S-088: the slot, where several share one: `key` stays each one's own), portrait (a painted face, js/hud/portraits.js), r (her body, m; 0.38), berth (m round her that Pip's own body keeps out of, where
//    something of hers reaches past r, as Nell's bill does; r), wander, talk (the dialogue table she speaks from), realm, shop (S-092: the seller whose counter opens after the lines, js/shops.js), spot (an id of W.spots; without one it is
//    W.npcSpots[id], where the people of a land stand: S-088, js/realms/duskwick/people.js),
//    when (a js/cond.js condition: she is in the world while it holds), cue,
//    ferry (S-081: she takes Pip to the other lands, so in any that has a spot `<land>:spot-<id>` she stands there while he is about) }
//    S-077: a spot may be `lift`ed m over the ground (what he sits on: js/realms/recipes/dungeon.js things).
//    cue (S-088): instead of a part's kicks it may have `glow` (her lamp's light goes up by this much for `for` s, and her candle goes out and catches again), `flicker` (the lamp does, for so many s),
//    `stir` (rad: her wings give a start) and `glints` (so many specks of dust off them).
//    cue: her sound and its visual twin (js/npcs.js): { sfx, every (s), r (m), part (the rig's node), kicks, gap (s), deg }: every `every` s with Pip
//    within r m the sound plays at her, and `part` jumps `deg` degrees `kicks` times, `gap` s apart, one with each click.
//  PLACES (S-068b): somebody's other places, by id: [{ spot (an id of W.spots) or stage (a name of W.jetty.stage), when }]: he stands at the first whose
//    condition holds, else at his own spot. One of the six may have some too. js/game.js syncFolk moves him when nobody is looking. S-174's schedules will take their place.
import { NPCS } from '../data.js';
import { test } from '../cond.js';
import { HOME_REALM } from '../save.js';
import { DOCKS } from './bazaar.js';
import { atStep } from './quests/duskwick.js';

export const FOLK = [
  {
    id: 'nell', name: 'Nell Pelliwick', key: 'npc_nell', portrait: 'portrait_nell', r: 0.55, berth: 0.9, wander: 0, talk: 'home', realm: 'home', spot: 'home:spot-nell-door', when: 'flag:nellHome', ferry: true,
    cue: { sfx: 'reel', every: 12, r: 10, part: 'tip', kicks: 4, gap: 0.07, deg: 8 },
  },
  // Wickhaven's moths (S-088), from the first day on: the spots, js/realms/duskwick/people.js; the lines, js/content/dialogue/duskwick.js. Granny Wick's match and candle every half a minute, Flick's wings
  { id: 'wick', name: 'Granny Wick', key: 'npc_wick', portrait: 'portrait_wick', r: 0.4, berth: 0.75, wander: 0, talk: 'duskwick', realm: 'duskwick', when: null, cue: { sfx: 'candleFwup', every: 30, r: 12, glow: 0.4, for: 0.5 } },
  { id: 'flick', name: 'Flick', key: 'npc_flick', portrait: 'portrait_flick', r: 0.3, berth: 0.48, wander: 2.5, talk: 'duskwick', realm: 'duskwick', when: null, cue: { sfx: 'wingBuzz', every: 4, r: 6, flicker: 0.6, stir: 0.3 } },
  ...[['taper', 'Taper'], ['mallow', 'Mallow'], ['dimmity', 'Dimmity'], ['1', 'A drowsy Wickling'], ['2', 'A drowsy Wickling'], ['3', 'A drowsy Wickling']].map(([k, name]) => ({
    id: 'wickling_' + k, name, key: 'npc_wickling_' + k, model: 'npc_wickling', r: 0.36, berth: 0.5, wander: 0, talk: 'duskwick', realm: 'duskwick', when: null, cue: { sfx: 'ambMoth', every: 9, r: 8, stir: 0.35, glints: 5 },
  })),
  // Miso's twin, before his boat while it is in (S-092; js/content/bazaar.js). `shop`: the counter that opens after his line (js/shops.js)
  { id: 'kinako', name: 'Kinako', key: 'npc_kinako', portrait: 'portrait_kinako', r: 0.42, berth: 0.6, wander: 0, shop: 'kinako', talk: 'duskwick', realm: 'duskwick', spot: 'duskwick:spot-kinako', when: DOCKS.duskwick },
  // the frog in the well, at home (S-077): on his stool, and once Pip has brought it back on his lily pad (js/grotto-mod.js)
  { id: 'puddle', name: 'Puddle', key: 'npc_puddle', portrait: 'portrait_puddle', r: 0.28, berth: 0.34, wander: 0, talk: 'home', realm: 'puddles_grotto', spot: 'puddles_grotto:puddle', when: null },
];

export const PLACES = {
  nell: [{ spot: 'home:spot-nell-jetty', when: ['flag:jettyOpen', 'hour>=5', 'hour<18'] }],
  // she sleeps in the Long House, behind its shut door, from the chapter's beginning until the stilt lamps burn (S-091b). At dusk she goes and looks at the Tower's window (S-088), but stays at her door
  // while chapter 8 sends Pip to her (S-091: its steps up to `meet`, and `report`)
  wick: [{ spot: 'duskwick:spot-wick-inside', when: [atStep('mq-ch8', 'arrive'), '!' + atStep('mq-ch8', 'door'), '!flag:cc.lampRound'] }, { spot: 'duskwick:spot-wick-tower', when: ['hour>=18', 'hour<21', { any: ['flag:ch8', [atStep('mq-ch8', 'door'), '!' + atStep('mq-ch8', 'report')]] }] }],
  ribbit: [{ stage: 'ribbit', when: ['flag:seen:home.ribbit.jetty', '!flag:jettyOpen'] }],   // called Pip to the beach: he waits there for his speech
};

/** the row of anyone who can be talked to by id, one of the six or a newcomer; null for a stranger */
export const personOf = (id) => NPCS.find((n) => n.id === id) || FOLK.find((n) => n.id === id) || null;

/** where person `def` stands in world W for save S → { x, z, rot } or null (another realm's, not come yet, no such spot) */
export function personSpot(W, def, S, ctx) {
  const here = W.realm || HOME_REALM, q = S && here === (def.realm || HOME_REALM) && PLACES[def.id] ? PLACES[def.id].find((p) => test(S, p.when, ctx)) : null;
  const at = q && (q.stage ? W.jetty && W.jetty.stage[q.stage] : (W.spots || []).find((s) => s.id === q.spot));
  if (at) return at;
  if (!def.spot) return (W.npcSpots && W.npcSpots[def.id]) || null;
  if (def.ferry && S && here !== def.realm) return (W.spots || []).find((s) => s.id === here + ':spot-' + def.id) || null;
  if (def.realm !== here || !S || !test(S, def.when, ctx)) return null;
  return (W.spots || []).find((s) => s.id === def.spot) || null;
}
