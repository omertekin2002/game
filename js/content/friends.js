// The Friends pages of Hoot's Field Notes (S-090; docs/roadmap/bible/art-audio.md decision 29): the ones Pip meets who are neither
// creatures to poof nor guardians to calm. Pure data; js/hud/journal-best.js draws them under a heading of their own, with no count, and
// leaves out whoever Pip has not met (`when`, a js/cond.js condition). A row: { id (the effect journal:<id> tells of its page), when, name and note
// text ids, card and face manifest `ui` keys, lands }.
import { test } from '../cond.js';

export const FRIENDS = [
  // Mote, before anybody knows his name (cast.md#mote; S-128 gives the page his name)
  { id: 'thief', when: 'flag:thiefSeen', name: 'cc.journal.thief.name', note: 'cc.journal.thief', card: 'card_mote', face: 'portrait_mote_cloaked', lands: ['duskwick'] },
];
export const friend = (id) => FRIENDS.find((f) => f.id === id) || null;
/** the friends with a page in save S */
export const friends = (S) => FRIENDS.filter((f) => test(S, f.when));
