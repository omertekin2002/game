// The villagers who come later (S-068a on; docs/roadmap/bible/cast.md, atlas-home.md#spots): everyone who is not one of the six js/data.js NPCS that
// stand in Sprout Village from the first day (those keep their generator spots, W.npcSpots). Pure data and rules.
//  A row: { id, name, key (the npc_<id> model slot in assets/manifest.js; without a GLB the js/content/looks.js record of that id is built),
//    portrait (a painted face, js/hud/portraits.js), r (m round her that Pip keeps out of; 0.38), wander, talk (the dialogue table she speaks from), realm, spot (an id of W.spots),
//    when (a js/cond.js condition: she is in the world while it holds), cue }
//    cue: her sound and its visual twin (js/npcs.js): { sfx, every (s), r (m), part (the rig's node), kicks, gap (s), deg }: every `every` s with Pip
//    within r m the sound plays at her, and `part` jumps `deg` degrees `kicks` times, `gap` s apart, one with each click.
import { NPCS } from '../data.js';
import { test } from '../cond.js';
import { HOME_REALM } from '../save.js';

export const FOLK = [
  {
    id: 'nell', name: 'Nell Pelliwick', key: 'npc_nell', portrait: 'portrait_nell', r: 0.55, wander: 0, talk: 'home', realm: 'home', spot: 'home:spot-nell-door', when: 'flag:nellHome',
    cue: { sfx: 'reel', every: 12, r: 10, part: 'tip', kicks: 4, gap: 0.07, deg: 8 },
  },
];

/** the row of anyone who can be talked to by id, one of the six or a newcomer; null for a stranger */
export const personOf = (id) => NPCS.find((n) => n.id === id) || FOLK.find((n) => n.id === id) || null;

/** where person `def` stands in world W for save S → { x, z, rot } or null (another realm's, not come yet, no such spot) */
export function personSpot(W, def, S, ctx) {
  if (!def.spot) return (W.npcSpots && W.npcSpots[def.id]) || null;
  if (def.realm !== (W.realm || HOME_REALM) || !S || !test(S, def.when, ctx)) return null;
  return (W.spots || []).find((s) => s.id === def.spot) || null;
}
