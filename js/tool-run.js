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
//  itemBeats(evs): what cond.apply returned → each ITEM_BEAT as itemGetFor, queued one after another. The callers are
//    the scene runner (cutscenes.js sceneBeats: flag steps, `after`, a skip, emit: item) and a Talk's effects
//    (interact.js); S-036's quest rewards call it too.
import { EV } from './events.js';
import * as items from './items.js';
import { t, has as hasText } from './text/index.js';
import { giftBoxBuilt } from './models.js';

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

/** the two item-get lines of id: item.get.<id>.1 / .2 when the text table has them, else its name and description */
export function itemGetLines(S, id) {
  const a = 'item.get.' + id + '.1', b = 'item.get.' + id + '.2';
  if (hasText(a)) return hasText(b) ? [t(a), t(b)] : [t(a)];
  const name = items.itemText(S, id, 'name'), desc = items.itemText(S, id, 'desc');
  return [name ? 'You got the ' + t(name) + '!' : 'You got something!', ...(desc && hasText(desc) ? [t(desc)] : [])];
}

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
    if (this.beatQ && this.beatQ.length && this.playing && this.player.state !== 'item') this.nextBeat();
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
    this.itemGet(builtFor(id), iconKey(it.icon) || id, itemGetLines(this.S, id), after);
    return true;
  },
  /** the events cond.apply returned → plays each { ev: 'ITEM_BEAT', id } as an item-get. Beats queue: one shows at a
   *  time, waiting while another item-get, dialogue, shop or menu is open, the next when it closes → the number queued */
  itemBeats(evs) {
    const ids = (evs || []).filter((e) => e && e.ev === 'ITEM_BEAT' && items.item(e.id)).map((e) => e.id);
    if (!ids.length) return 0;
    const q = this.beatQ || (this.beatQ = []);
    q.push(...ids);
    if (!this.ui.dlg && !this.ui.shop && !this.ui.menu && this.player.state !== 'item') this.nextBeat();
    return ids.length;
  },
  /** show the next queued item-get beat, if any */
  nextBeat() {
    const id = this.beatQ && this.beatQ.shift();
    this.beatOn = !!id;
    if (id) this.itemGetFor(id, () => this.nextBeat());
  },
};
