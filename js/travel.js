// Getting around inside a land (S-080; docs/roadmap/bible/systems.md#travel, #benches): the rules of the Lamplighter
// benches and of fast travel. Pure: no Three.js, DOM or storage, so `bun test` covers it (tests/travel.test.js); the module
// js/travel-mod.js plays them, js/hud/bench-card.js and the map card (js/ui.js) show them.
//  A bench is a record of W.waystones: { id: 'b1', name, region, x, z, facing }, region an id (or index) of W.regions. Its
//    first Sit sets S.travel['bench:<realm>:b1'] for good; outside home every Sit makes it where Pip wakes when he gets dizzy
//    in that land (flag wake:<realm> = its number).
//  travelMenu(S, realm, W) → where a bench can take him: { id, label, x, z, facing } each, x / z where he arrives.
//  travelBlock(game) → why he cannot travel now, or null: 'indoors', 'chased', 'air' or 'busy' (text ui.travel.no.<why>). Chased is a
//    fight, a creature that has noticed him, or any this near (CHASE): one that dozes or potters about farther off is not after
//    him, and out on the island there is nearly always one within the 24 m a scene wants to itself (S-082a).
import { REALMS } from './realms/index.js';
import { benchFront } from './realms/place.js';
import { BENCH_FRONT } from './world-const.js';
import { test as condTest } from './cond.js';
import { t } from './text/index.js';

export { BENCH_FRONT, benchFront };
/** the third-person look (rad) in front of a bench: down over Pip, so the camera behind him looks over its back slab */
export const BENCH_TP_PITCH = -0.5;
/** the realm kinds with a sky to travel under: not a dungeon, Hollow, house, variant or the Crown */
export const TRAVEL_KINDS = new Set(['overworld', 'cavern', 'sea', 'floating', 'sky']);
/** who is after Pip (m): near: any creature this close; seen: one that has noticed him, up to here (the scene runner's calm radius) */
export const CHASE = { near: 10, seen: 24 };
const BENCH_KEY = /^bench:([a-z_]+):b(\d+)$/;

/** bench n of a realm in S.travel */
export const benchKey = (realm, n) => `bench:${realm}:b${n}`;
/** the flag that holds a land's wake bench */
export const wakeKey = (realm) => 'wake:' + realm;
/** 'b3' → 3 */
export const benchNum = (id) => +String(id).slice(1);
/** the benches of W Pip has sat on, in id order */
export function foundBenches(S, realm, W) {
  const T = (S && S.travel) || {};
  return ((W && W.waystones) || []).filter((b) => T[benchKey(realm, benchNum(b.id))] === true).sort((a, b) => benchNum(a.id) - benchNum(b.id));
}
/** 'Sandbox · West Bench': its region's card name and its own */
export function benchLabel(W, b) {
  const RS = (W && W.regions) || [], R = RS.find((r) => r.id === b.region) || RS[b.region];
  return R ? R.name + ' · ' + b.name : b.name;
}

/** where a bench of `realm` can take Pip: its found benches, then the Great Tree (home) or the land's jetty; after the main
 *  ending also every found bench of the other lands ({ id, group: 'other', realm, spawn, label }: a realm swap to that spawn).
 *  Their Worlds are not loaded, so a land names its benches in its REALMS entry (benches: { b1: 'Jetty Bench' }) */
export function travelMenu(S, realm, W) {
  const rows = foundBenches(S, realm, W).map((b) => ({ id: b.id, label: benchLabel(W, b), ...benchFront(W, b) }));
  const key = realm === 'home' ? 'tree' : 'jetty', s = W && W.spawns && W.spawns[key];
  if (s) rows.push({ id: key, label: t('ui.travel.' + key), x: s.x, z: s.z, facing: s.facing ?? Math.PI });
  if (!condTest(S, 'mainEnding')) return rows;
  const far = Object.keys((S && S.travel) || {}).map((k) => BENCH_KEY.exec(k)).filter((m) => m && m[1] !== realm && S.travel[m[0]] === true)
    .map((m) => ({ R: Object.hasOwn(REALMS, m[1]) ? REALMS[m[1]] : null, n: +m[2] })).filter((q) => q.R && TRAVEL_KINDS.has(q.R.kind) && !q.R.hidden);
  const order = Object.keys(REALMS);
  far.sort((a, b) => order.indexOf(a.R.id) - order.indexOf(b.R.id) || a.n - b.n);
  for (const { R, n } of far) rows.push({ id: R.id + ':b' + n, group: 'other', realm: R.id, spawn: 'bench_' + n, label: R.name + ' · ' + ((R.benches && R.benches['b' + n]) || t('ui.travel.bench', { n })) });
  return rows;
}

/** the bench Pip wakes at in W (the last one he sat on there), or null: home always wakes him by the Great Tree */
export function wakeBench(S, W) {
  const realm = W && W.realm, n = realm && realm !== 'home' && S && S.flags ? S.flags[wakeKey(realm)] : null;
  return (n && (W.waystones || []).find((b) => benchNum(b.id) === n)) || null;
}

/** is a creature after Pip: has one noticed him, or is one right beside him? (a bat asleep on its root or a mimic playing the chest is after nobody) */
export function chased(game) {
  const p = game.player.pos, dozes = (e) => e.roost != null || !!(e.ai && e.ai.hooks.anchored(e));
  return (game.enemies || []).some((e) => e.alive && !e.removed && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) <= (e.noticed ? CHASE.seen : dozes(e) ? 0 : CHASE.near));
}
/** why Pip cannot travel now, or null. The open map and the bench's own card do not count as a modal */
export function travelBlock(game) {
  const W = game.world, R = REALMS[(W && W.realm) || 'home'], ui = game.ui, pl = game.player, f = game.fight;
  if (!R || !TRAVEL_KINDS.has(R.kind)) return 'indoors';
  if (f && f.phase !== 'won') return 'chased';
  if (pl.grounded === false) return 'air';
  const menu = ui.menu === 'map' || ui.menu === 'bench' ? ui.menu : null;
  if (game.state !== 'play' || game.cutscene || game.trans || game.skyScene || ui.dlg || ui.shop || (ui.menu && !menu) || pl.frozen || pl.glide || (pl.state !== 'normal' && pl.state !== 'sit')) return 'busy';
  return chased(game) ? 'chased' : null;
}
export const canTravel = (game) => travelBlock(game) === null;
