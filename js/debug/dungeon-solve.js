// G.debug.dungeon.solve(id, o) (S-060b; docs/roadmap/bible/dungeons.md#depth-common): plays a dungeon's solution, or any list of its
// steps, by the game's own rules (js/dungeon-mod.js), and after every step compares the game with the solver (js/realms/dungeon-compile.js
// replay): the doors, hatches, lanterns, bridges, reliquaries, crystals, blocks, chests, keys and the flip must be the same in both. Loaded by that call only.
//  o.from   the step to begin at: its index, 'annex' (the first stair), or its entity id. The save is set to what the solver has there
//           (seat), and Pip stands where the step is done
//  o.to     the step to stop before (an index or an entity id; default the end)
//  o.steps  other steps than the data's `solution`; ['visit'] among them: Pip goes home and comes back in (a new visit: the waves are about
//           again), or, ['visit', 'quit'], Save & Quit and Continue
//  o.step   fn(n, [act, ent, dir], view) after each one
// → { ok, n (steps played), bad: null | { n, step, why }, view }. Whoever plays needs no feet here: Pip is put on the tile the solver
// acts from. The walking itself is the in-page walks' (js/debug/tests/under-roots.js). A boss is calmed as G.debug.killBoss(key) does
// it (S-061a): his fight begins, he sits down, and his handover, skipped, opens his door.
import { compile, replay } from '../realms/dungeon-compile.js';
import { REALMS } from '../realms/index.js';
import { DUNGEON_DATA } from '../realms/recipes/dungeon.js';
import { STEP } from '../clock.js';
import { dstate, solvedHollow } from '../dungeon-puzzle.js';
import { abilityOf } from '../abilities.js';
import * as items from '../items.js';
import { store } from '../core.js';
import { SAVE_KEY } from '../data.js';
import { BOSS_DEFS, handoverSceneId } from '../boss/rules.js';

/** the boss of dungeon `id` (js/boss/defs.js: the def whose realm it is), or null */
const bossOf = (id) => Object.values(BOSS_DEFS).find((d) => d.realm === id) || null;

/** a Hollow's prize (S-073: taken, it has solved the Hollow) */
const isPrize = (e) => e.glyph === '+' || e.glyph === '*';

/** save S as solver view v of dungeon c has it: nothing else of the dungeon's is kept */
export function seat(S, id, c, v) {
  const on = (o) => Object.fromEntries(Object.entries(o).filter(([, x]) => x).map(([k]) => [k, true])), E = c.ents, got = Object.keys(on(v.chests));
  // (a door that follows a live trigger holds no mark; every other open one does)
  const doors = Object.keys(on(v.doors)).filter((k) => E[k].glyph !== 'D' || !/plate|switch|always/.test(JSON.stringify(E[k].when ?? 'always')));
  S.dungeons[id] = { keys: v.keys, open: on({ ...Object.fromEntries(doors.map((k) => [k, true])), ...Object.fromEntries(Object.entries(v.hatches).filter(([k]) => !E[k].up)), ...Object.fromEntries(Object.entries(v.bridges).filter(([k]) => !E[k].live || v.across.includes(k))), ...v.taken }), lit: on(v.lit),
    blocks: { ...v.blocks }, state: { ...(v.flip ? { flip: true } : {}), ...on(v.on), ...(Object.values(v.open).some(Boolean) ? { stage: 2 } : {}) }, rooms: {} };
  for (const k of Object.keys(S.chests)) if (k.startsWith(id + ':')) delete S.chests[k];
  for (const e of Object.values(E)) if (e.glyph === '$' && e.item && !v.chests[e.id]) {   // a tool he has not found yet
    if (S.items) delete S.items[e.item];
    if (S.abilities) delete S.abilities[abilityOf(e.item)];
  }
  for (const k of got) {
    S.chests[id + ':' + k] = true;
    const f = { K: 'bigKey', '&': 'map', '%': 'compass' }[E[k].glyph];
    if (f) S.dungeons[id][f] = true;
    if (E[k].glyph === '$' && E[k].item) items.give(S, E[k].item);
  }
  const boss = bossOf(id), M = Object.values(E).find((e) => e.glyph === 'M');
  if (boss && M) {   // calmed and thanked, or never met
    const R = (boss.handover && boss.handover.reward) || {}, calm = v.cleared.includes(M.room);
    if (calm) S.bosses[boss.id] = true; else delete S.bosses[boss.id];
    for (const k of ['handover:' + boss.id, 'scene:' + handoverSceneId(boss), 'nap:' + boss.id, R.flag]) if (k) { if (calm) S.flags[k] = true; else delete S.flags[k]; }
  }
}
/** the game's own view, in the solver's terms (its keys only) */
export function look(game, mod, v) {
  const s = mod.state(), D = dstate(game.S, mod.W.realm) || {}, pick = (keys, fn) => Object.fromEntries(Object.keys(keys).map((k) => [k, !!fn(k)]));
  return { doors: pick(v.doors, (k) => s.doors[k] || mod.W.dungeon.ents[k].when === 'always'),   // (that one opens as he comes near)
    hatches: pick(v.hatches, (k) => mod.pz.ways.find((w) => w.e.id === k).open), lit: pick(v.lit, (k) => D.lit && D.lit[k]), bridges: pick(v.bridges, (k) => s.bridges[k] === 1), open: pick(v.open, (k) => s.cages[k] === 1), on: pick(v.on, (k) => s.save.state?.[k]),
    chests: pick(v.chests, (k) => s.chests[k] || (isPrize(mod.W.dungeon.ents[k]) && solvedHollow(game.S, mod.W.realm))), taken: pick(v.taken, (k) => D.open && D.open[k]), keys: D.keys || 0, flip: s.flip, blocks: s.blocks };
}
/** where the two differ → 'doors r3:g1: game true, solver false' …, or '' */
export function differ(a, v) {
  const out = [];
  for (const k of Object.keys(a)) {
    if (typeof a[k] !== 'object') { if (a[k] !== v[k]) out.push(`${k}: game ${a[k]}, solver ${v[k]}`); continue; }
    for (const e of Object.keys(a[k])) if (JSON.stringify(a[k][e]) !== JSON.stringify(v[k][e])) out.push(`${k} ${e}: game ${JSON.stringify(a[k][e])}, solver ${JSON.stringify(v[k][e])}`);
  }
  return out.join('; ');
}

export async function playSolution(game, mod, id, o = {}) {
  const c = compile(DUNGEON_DATA[id]), steps = o.steps || c.solution || [], D = globalThis.G.debug;
  let S = game.S;
  const find = (x, or) => (x == null ? or : x === 'annex' ? steps.findIndex(([a]) => a === 'warp') : typeof x === 'number' ? x : steps.findIndex(([, e]) => e === x));
  const from = find(o.from, 0), to = find(o.to, steps.length), R = replay(c, steps.slice(0, to));
  const bad = (n, why) => ({ ok: false, n: n - from, bad: { n, step: steps[n], why }, view: null });
  if (from < 0 || to < 0 || !REALMS[id]) return bad(0, 'no such step');
  if (R.bad >= 0) return bad(R.bad, 'not legal for the solver');
  const view = (n) => { const t = n < 0 ? R.M.start() : R.trace[n]; return R.M.view(R.M.risen(t.f, t.bl, t.pos), t.bl); };   // (with the bridges it raises)
  const frames = (n) => { for (let i = 0; i < n; i++) game.runFrame(STEP, true, false); };
  const until = (fn, max = 400) => { for (let i = 0; i < max; i++) { if (fn()) return true; frames(1); if (game.ui.dlg) { D.press('interact', 0); frames(3); } } return !!fn(); };
  const calm = () => until(() => !game.ui.dlg && !game.trans && !mod.fading && !(game._later && game._later.length) && !game.player.frozen && mod.pz.blocks.every((b) => !b.mode) && mod.pz.bridges.every((b) => b.k === 0 || b.k === 1) && mod.pz.cages.every((q) => q.k === 0 || q.k === 1) && !mod.pz.flipT && !mod.pz.flipSay);
  // the save as the solver has it before the first step, read by a new view of the realm
  if (game.realms.id === id) await D.realm(REALMS[id].parent || 'home');
  if (from > 0 || o.seat !== false) seat(S, id, c, view(from - 1));
  const r = await D.realm(id);
  if (game.realms.id !== id) return bad(from, `cannot enter: ${r && r.why}`);
  let P = mod.pz;
  for (const w of view(from - 1).cleared) if (c.waves[w]) P.cleared.add(w);   // (a wave is a visit's: the save knows none)
  frames(3);
  const xz = (t) => mod.tileXZ(t), stand = (t) => { const [x, z] = xz(t), p = game.player; p.place(x, z, p.facing); game.view.snap(); frames(2); };
  for (let n = from; n < R.trace.length; n++) {
    const [act, ent, dir] = steps[n], t = R.trace[n];
    let did = true;
    if (act === 'visit') {
      if (ent === 'quit') {
        game.saveAndQuit();
        did = until(() => game.state === 'title');
        D.loadSave(store.get(SAVE_KEY));
        for (let i = 0; i < 20000 && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') frames(1); else await new Promise((ok) => setTimeout(ok, 0)); }
        S = game.S;
      } else { await D.realm(REALMS[id].parent || 'home'); await D.realm(id); }
      if (game.realms.id !== id) return bad(n, 'not back in');
      P = mod.pz;
      frames(3);
    } else if (act === 'warp') { stand(P.ways.find((w) => w.e.id === ent).e.lands.find((u) => !P.blocks.some((b) => b.t === u))); did = D.dungeon.stair(ent); calm(); did = did === true && mod.W.tileAt(game.player.pos.x, game.player.pos.z) === t.pos; }
    else {
      stand(t.pos);
      if (act === 'hit') { const w = P.switches.find((x) => x.e.id === ent); w.cd = 0; did = D.dungeon.hit(ent) != null; }
      else if (act === 'kindle') did = !!D.dungeon.kindle(ent) || !!P.ways.find((w) => w.e.id === ent && w.open);   // (the Lantern, still up from the last one, may have opened a hatch as he came near)
      else if (act === 'push') did = D.dungeon.push(ent, dir) === true;
      else if (act === 'pull') did = mod.pull(P.levers.find((x) => x.e.id === ent));
      else if (act === 'unlock') did = mod.use(P.doors.find((d) => d.e.id === ent).use);
      else if (act === 'open') { game.openChest(P.chests.find((x) => x.ent.id === ent)); did = until(() => S.chests[id + ':' + ent] === true); }
      else if (act === 'take' && isPrize(c.ents[ent])) {   // (up to the pedestal: from the middle of the next tile he does not reach it)
        const e = c.ents[ent], p = game.player, [x, z] = xz(t.pos), d = Math.hypot(x - e.x, z - e.z);
        p.place(e.x + ((x - e.x) / d) * 1.1, e.z + ((z - e.z) / d) * 1.1, p.facing);
        did = until(() => solvedHollow(S, id));
      } else if (act === 'take') did = until(() => dstate(S, id).open?.[ent] === true);
      else if (act === 'clear') {
        const M = Object.values(c.ents).find((e) => e.glyph === 'M' && e.room === ent), boss = M && bossOf(id);
        if (boss) {
          if (game.fight || !D.killBoss(boss.id)) { D.killBoss(); until(() => !!game.cutscene, 600); if (game.cutscene) D.scene.skip(); }   // (Pip may have woken him already)
          did = until(() => !game.fight && !game.cutscene, 600) && S.bosses[boss.id] === true;
        } else if (M && !c.waves[ent]) { for (const d of P.doors) if (d.e.when === 'boss' && d.beside.includes(ent)) D.dungeon.open(d.e.id); }   // (a boss still to be built: his door is opened as his reward will)
        else did = until(() => { const w = P.waves.get(ent); if (w) for (const e of w.alive) { e.hp = 0; e.alive = false; } return P.cleared.has(ent); });   // (that room's: another's may be about too)
      }
    }
    frames(2);
    if (!calm()) return bad(n, 'the game never came to rest');
    frames(2);
    if (!did) return bad(n, 'the game refused it');
    const v = view(n), why = differ(look(game, mod, v), v);
    if (why) return { ...bad(n, why), view: v };
    if (o.step) await o.step(n, steps[n], v);
  }
  return { ok: true, n: R.trace.length - from, bad: null, view: view(R.trace.length - 1) };
}
