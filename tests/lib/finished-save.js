// A finished save (S-074): everything js/completion.js completionV2 counts, done, from the same tables, so "★ 100%" stays true
// as content grows. tests/completion-v2.test.js runs it under bun, tests/smoke.mjs in the page (it imports only js/).
import { completionV2, STORY_BEATS } from '../../js/completion.js';
import { BOSSES, ERRANDS, SEED_ORDER, plushieRows, rematch } from '../../js/data.js';
import { entries } from '../../js/bestiary.js';
import { mark } from '../../js/content/collect.js';
import { QUESTS } from '../../js/quests.js';
import { isCollect } from '../../js/save.js';
import { REALMS } from '../../js/realms/index.js';
import { STATS } from '../../js/realms/stats.js';

/** finish save S in place, with every id of `stats` found → S */
export function finishSave(S, stats = STATS, realms = REALMS) {
  const set = (field, ids) => { for (const id of ids) S[field][id] = true; };
  for (const L of Object.values(stats)) {
    set('chests', L.chests); set('secrets', L.keepsakes); set('visited', L.regions); set('travel', L.benches); set('flags', L.toolFinds);
    for (const [kind, ids] of [['acorn', L.acorns], ['hollow', L.hollows], ['vista', L.vistas], ['bottle', L.bottles], ['log', L.logs], ['petal', L.petals]]) for (const id of ids) mark(S, kind, id);
    for (const id of L.fish || []) mark(S, 'fish', id, 1);
  }
  for (const id of Object.keys(realms)) if (isCollect('dream', id)) mark(S, 'dream', id);
  for (const id of SEED_ORDER) S.seeds[id] = 2;
  for (const [flag, realm] of STORY_BEATS) if (Object.hasOwn(realms, realm) && !realms[realm].hidden) S.flags[flag] = true;
  set('bosses', Object.keys(BOSSES)); set('rematches', rematch.keys()); set('plushies', plushieRows().map((p) => p.key));
  for (const e of ERRANDS) S.errands[e.id] = 2;
  for (const q of Object.values(QUESTS)) if ((q.kind === 'side' || q.kind === 'activity') && !q.adapter) S.quests[q.id] = 'done';
  for (const e of entries(S)) S.bestiary[e.key] = 1;
  S.shopHeart = true;
  S.hp = S.maxHp = 2 * completionV2(S, stats, realms).game.rows.find((r) => r.k === 'hearts').total;
  return S;
}
