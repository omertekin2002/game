// The quests module (S-036; docs/roadmap/bible/systems.md#quests): runs js/quests.js on the live save.
//   attach: each of TALK_END, ITEM_GET, KILL, CHEST_OPEN, BOSS_DEFEATED, COLLECT, SCENE_END (and REALM, PUZZLE once those
//     EV names exist) calls advance(S, { ...payload, type: <EV key>, payload }, talkCtx). Every moved quest emits EV.QUEST
//     { id, step, done }; a finished one shows "✿ {title}" (main) or "✿ Side story done: {title}" (side) in the feed, its
//     reward's item-get beats (game.itemBeats) and saves.
//   reopen (S-066): a finished quest a later version gave more steps goes on, on every session.
//   start: every data main quest whose `start` holds, and every activity with a `start` that holds (S-158a), starts on each
//     EV.SAVE and onSession (EV.QUEST { id, step: 0 }; a feed line for the activity).
//   G.debug.quest.list() → [{ id, n, step, done }]; set(id, step) a data quest's step (an integer, 'done', or null to
//     clear) → the step, or false (unknown or adapter quest, bad step); advance(ev) → the QUEST results of an event (an
//     EV key name or { type, ... }).
// The objective line asks js/quests.js through js/hud/nav.js objective().
//   naps (S-045): on EV.REALM { prev }, every boss of the realm Pip left whose handover is done starts napping for its
//     rematch (data.js rematch.napOnLeave sets nap:<key>), so it is at its after spot when he comes back.
import { EV } from './events.js';
import { rematch } from './data.js';
import { QUESTS, advance, quest, reopen, start, stepOf, targetPos } from './quests.js';
import { t } from './text/index.js';

/** the events that advance quests: EV key names (a quest step's `on`) */
export const ADVANCE_ON = ['TALK_END', 'ITEM_GET', 'KILL', 'CHEST_OPEN', 'BOSS_DEFEATED', 'COLLECT', 'SCENE_END', 'REALM', 'PUZZLE'];
/** the feed line of a finished quest, or null (activities and errands have their own beats) */
export function doneToast(q) {
  if (q.kind === 'main') return '✿ ' + t(q.title);
  if (q.kind === 'side') return '✿ Side story done: ' + t(q.title);
  return null;
}

export default {
  name: 'quests',
  attach(game) {
    this.game = game;
    game.quests = this;   // cutscenes.js SCENE_EVENTS.quest, game.save (starts before serialization), interact.js openChest
    for (const k of ADVANCE_ON) if (EV[k]) game.events.on(EV[k], (p) => this.step({ ...(p || {}), type: k, payload: p }));
    game.events.on(EV.SAVE, () => this.starts());
    game.events.on(EV.REALM, (p) => { if (game.S && p && p.prev && p.prev !== p.id && rematch.napOnLeave(game.S, p.prev).length) game.save(true); });
    if (game.registerDebug) {
      game.registerDebug('quest', {
        list: () => Object.values(QUESTS).map((q) => { const s = game.S ? stepOf(game.S, q.id) : undefined; return { id: q.id, n: q.n, step: s ?? null, done: s === 'done' }; }),
        set: (id, step) => this.set(id, step),
        advance: (ev) => this.step(typeof ev === 'string' ? { type: ev } : { ...(ev || {}) }),
      });
    }
  },
  onSession() { if (this.game.S) reopen(this.game.S, this.ctx()); this.starts(); },
  ctx() { const g = this.game; return g && typeof g.talkCtx === 'function' ? g.talkCtx() : {}; },
  /** set a data quest's step (an integer, 'done', or null to clear) → the step, or false (unknown, adapter, bad step) */
  set(id, step) {
    const g = this.game, q = quest(id), S = g && g.S;
    if (!q || q.adapter || q.placeholder || !S) return false;
    if (step !== null && step !== 'done' && !(Number.isInteger(step) && step >= 0 && step < q.steps.length)) return false;
    S.quests = S.quests || {};
    if (step === null) delete S.quests[id]; else S.quests[id] = step;
    if (g.ui) g.ui.markersDirty = true;
    if (step !== null) g.events.emit(EV.QUEST, { id, step, done: step === 'done' });
    return step;
  },
  /** start every data main quest whose start holds, and every activity whose own start does → the ids started */
  starts() {
    const g = this.game, S = g && g.S, out = [];
    if (!S) return out;
    for (const q of Object.values(QUESTS)) {
      // (an activity waits for its place: a test island may have none)
      const place = () => targetPos(q.steps[0].target, { W: g.world, npcs: g.npcs });
      if (!(q.kind === 'main' || (q.kind === 'activity' && q.start && place())) || q.adapter || !start(S, q.id, this.ctx())) continue;
      out.push(q.id);
      if (q.kind === 'activity' && g.ui) g.ui.toast('✿ ' + t('ui.quest.new', { title: t(q.title) }));
      g.events.emit(EV.QUEST, { id: q.id, step: 0, done: false });
    }
    if (out.length && g.ui) g.ui.markersDirty = true;
    return out;
  },
  /** advance on one event → the QUEST results (replay SCENE_END and pre-commit CHEST_OPEN opening cue are ignored) */
  step(ev) {
    const g = this.game, S = g && g.S;
    if (!S || (ev && ((ev.type === 'SCENE_END' && ev.replay) || (ev.type === 'CHEST_OPEN' && ev.opening)))) return [];
    const res = advance(S, ev, this.ctx());
    for (const r of res) {
      g.events.emit(EV.QUEST, { id: r.id, step: r.step, done: r.done });
      if (!r.done) continue;
      const msg = doneToast(quest(r.id));
      if (msg && g.ui) g.ui.toast(msg);
      if (r.effects.length && typeof g.itemBeats === 'function') g.itemBeats(r.effects);
    }
    if (res.length) { if (g.ui && g.ui.updateHud) g.ui.updateHud(S); g.save(true); }
    return res;
  },
};
