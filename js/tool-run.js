// The tool action and the item-get beat for any registered item (S-035b; docs/roadmap/bible/systems.md#items-tools;
// Game mixin). js/items.js holds the store and the equipped tool; this is what a press of `tool` (T, pad D-pad ↑, the
// touch Tool button) does with it, and how a `give:` of a beat item (cond.apply's { ev: 'ITEM_BEAT', id }) or a scene's
// `emit: item` shows the item being held up.
//  TOOL_USE: id → { use(game), hold?(game, dt), release?(game) }, filled by registerTool (S-057 adds the Lantern's).
//  useTool: the press. The tool is the context one first (game.toolTarget: a gate object whose `needs` names an owned
//    tool, filled by S-048's gates), else the equipped one. A context gate (toolTarget.gate, js/gates-mod.js: its need
//    holds) opens through game.openGate and EV.TOOL { id: its tool or null, gate } fires. Otherwise: no tool, or one
//    with no handler yet: nothing happens (no sound, no toast); else its use runs and EV.TOOL { id } fires.
//  toolFrame: while `tool` stays held after a press, the tool's hold(game, dt) runs each frame; its release(game) runs
//    once when the button comes up or gameplay stops (a menu, dialogue, a cutscene).
//  itemGetFor(id): the shipped item-get (interact.js itemGet) for a registered item: builtFor(id) (ITEM_MODELS, else a
//    plain gift box), its icon as the portrait, the lines item.get.<id>.1 / .2 (else its name and description).
//  itemBeats(evs): what cond.apply returned → each ITEM_BEAT as itemGetFor, queued one after another, and each heart
//    petal (S-072) as petalGet. The callers are the scene runner (cutscenes.js sceneBeats: flag steps, `after`, a skip,
//    emit: item) and a Talk's effects (interact.js); S-036's quest rewards call it too. beatKey(ev): what the beat of ev
//    shows (an item's id, 'petal:<key>'), or null when it has none.
//  givePetal(key): a heart petal walked into (js/collect-mod.js) or won: the save first, then its beat.
import { EV } from './events.js';
import * as items from './items.js';
import { t, has as hasText } from './text/index.js';
import { giftBoxBuilt, petalBuilt } from './models.js';
import { PETALS_PER_HEART, givePetal } from './content/collect.js';

/** id → { use(game), hold?(game, dt), release?(game) } */
export const TOOL_USE = {};

/** register the runtime of a tool (S-057 the Lantern, later steps the rest) → its handler. A bad entry throws */
export function registerTool(id, h) {
  if (typeof id !== 'string' || !h || typeof h.use !== 'function') throw new Error('tools: bad handler for ' + id);
  for (const k of ['hold', 'release']) if (h[k] != null && typeof h[k] !== 'function') throw new Error(`tools: ${id}.${k} is no function`);
  TOOL_USE[id] = h;
  return h;
}
/** unregister tool handlers (the tests' planted ones) */
export function unregisterTool(id) { delete TOOL_USE[id]; }

/** item id → () => a code-built mesh for its item-get (empty here; the Lantern adds its own in S-057) */
export const ITEM_MODELS = {};
/** the item-get mesh of id: its ITEM_MODELS builder, else a little gift box */
export function builtFor(id) { const f = ITEM_MODELS[id]; return f ? f() : giftBoxBuilt(); }

/** the portrait key of an item icon 'sheet:key' (the HUD and the dialogue box read the key) → key, or '' */
export const iconKey = (icon) => (typeof icon === 'string' ? icon.slice(icon.indexOf(':') + 1) : '');
/** the portrait of an item-get box for registered item `it`: its icon (a cell of the collectibles' sheet by its whole name), else a picture of its own id; a furnishing's id ('nook:…') would be read as a cell of an icon sheet: none */
export const portraitOf = (it) => (/^icons_collect:/.test(it.icon) ? it.icon : iconKey(it.icon)) || (it.id.includes(':') ? null : it.id);

/** the two item-get lines of id: item.get.<id>.1 / .2 when the text table has them, else its name and description */
export function itemGetLines(S, id) {
  const k = 'item.get.' + id.replace(/:/g, '_'), a = k + '.1', b = k + '.2';   // (a text id takes no colon: log:1)
  if (hasText(a)) return hasText(b) ? [t(a), t(b)] : [t(a)];
  const name = items.itemText(S, id, 'name'), desc = items.itemText(S, id, 'desc');
  return [name ? 'You got the ' + t(name) + '!' : 'You got something!', ...(desc && hasText(desc) ? [t(desc)] : [])];
}

/** what the item-get beat of a cond.apply event shows: the item's id, 'petal:<key>', or null (no beat) */
export const beatKey = (e) => (!e ? null : e.ev === 'ITEM_BEAT' && items.item(e.id) ? e.id : e.ev === 'collect' && e.kind === 'petal' ? 'petal:' + e.key : null);

/** seconds a heart petal's box lets presses by (petalGet) */
const BEAT_HOLD = 0.8;

export const ToolMixin = {
  /** the tool a press uses now: the context tool (game.toolTarget.needs, owned), else the equipped one, else null */
  activeTool() {
    const S = this.S, tt = this.toolTarget;
    if (tt && typeof tt.needs === 'string' && items.has(S, tt.needs)) return tt.needs;
    return items.equipped(S);
  },
  /** the tool press → the id used, or null when nothing happened */
  useTool() {
    const tt = this.toolTarget;
    if (tt && tt.gate && this.openGate) {
      const id = typeof tt.needs === 'string' ? tt.needs : null;
      if (!this.openGate(tt.gate)) return null;
      this.events.emit(EV.TOOL, { id, gate: tt.gate.id });
      return id || tt.gate.type;
    }
    const id = this.activeTool(), h = id && TOOL_USE[id];
    if (!h) return null;
    this.toolHeld = id;
    h.use(this);
    this.events.emit(EV.TOOL, { id });
    return id;
  },
  /** each frame (game.frame): drain any queued item-get beat once play is free; run the held tool's hold / release */
  toolFrame(input, dt) {
    if (this.beatQ && this.beatQ.length && this.playing && this.beatFree()) this.nextBeat();
    const id = this.toolHeld;
    if (!id) return;
    const h = TOOL_USE[id];
    if (h && this.playing && input.held('tool')) { if (h.hold) h.hold(this, dt); return; }
    this.toolHeld = null;
    if (h && h.release) h.release(this);
  },
  /** Pip holds up item id (a registered item): the shipped item-get with its model, icon and lines → true, or false for
   *  an id js/items.js does not know. `after` runs when it closes */
  itemGetFor(id, after) {
    const it = items.item(id);
    if (!it) return false;
    this.itemGet(builtFor(id), portraitOf(it), itemGetLines(this.S, id), after);
    return true;
  },
  /** heart petal `key` is Pip's (S-072): marked, every sixth a whole heart, saved at once, then its beat → { key, n, heart }
   *  (js/content/collect.js givePetal), or null when he had it already */
  givePetal(key) {
    const r = givePetal(this.S, key);
    if (!r) return null;
    this.itemBeats([{ ev: 'collect', kind: 'petal', ...r }]);
    this.events.emit(EV.COLLECT, { kind: 'petal', key });   // (after its beat is up or queued: a quest reward's comes behind it)
    this.save(true);
    return r;
  },
  /** Pip holds up a heart petal (one box), then the count toward the next heart, or the heart it made. p: givePetal's.
   *  He may be swinging as he walks into it, and the sword key turns pages: presses count after BEAT_HOLD s */
  petalGet(p, after) {
    this.itemGet(petalBuilt(), 'icons_collect:petal', [t('ui.petal.get')], () => {
      if (p.heart) { this.ui.toast(t('ui.petal.heart')); this.ui.bumpHearts(); }
      else { this.ui.feed.push(t('ui.petal.count', { n: p.n, total: PETALS_PER_HEART }), { kind: 'gain' }); this.ui.bumpPetals(); }
      if (after) after();
    }, { hold: BEAT_HOLD });
  },
  /** the events cond.apply returned → plays each { ev: 'ITEM_BEAT', id } as an item-get, and each new heart petal. Beats
   *  queue: one shows at a time, waiting while another item-get, dialogue, shop or menu is open or Pip is dizzy, the next
   *  when that is over → the number queued */
  itemBeats(evs) {
    const list = (evs || []).filter(beatKey);
    if (!list.length) return 0;
    const q = this.beatQ || (this.beatQ = []);
    q.push(...list);
    if (!this.ui.dlg && !this.ui.shop && !this.ui.menu && this.beatFree()) this.nextBeat();
    return list.length;
  },
  /** may Pip hold something up now: not while he does already, nor dizzy (it would end the state that wakes him at the Tree), nor on a bench until he is up (S-080) */
  beatFree() { const s = this.player.state; return s !== 'item' && s !== 'dizzy' && s !== 'sit'; },
  /** show the next queued item-get beat, if any */
  nextBeat() {
    const e = this.beatQ && this.beatQ.shift(), next = () => this.nextBeat();
    this.beatOn = !!e;
    if (!e) return;
    if (e.ev === 'collect') this.petalGet(e, next); else this.itemGetFor(e.id, next);
  },
};
