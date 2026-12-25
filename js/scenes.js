// Scene scripts (S-034; docs/roadmap/bible/systems.md#scenes, story.md#scene-format). Pure: no Three.js, DOM or storage,
// so `bun test` covers it. The runtime that drives the camera, the dialogue and the actors is js/cutscenes.js
// (SceneMixin). The shipped scripts (js/content/scenes/<realm>.js) are registered at import: home's since S-034, Under the Roots' since S-067.
//  Scene: { id, realm, title, start, when, cast, skippable, replay, steps, after, endFace, eye?, seen? }
//    start: 'auto' | 'call' | 'talk:<npc>' | 'event:<EV name>' | 'enter:<anchor>' · when: a js/cond.js condition
//    talk:<npc> (S-091): in place of a Talk with somebody (js/interact.js talkTo): at once, as Use is pressed
//    enter:w:<anchor> (S-068b, S-090): Pip steps within `r` m of it (2 unless the scene says), on its floor; once, like an auto scene
//    enter:<realm> (S-067): he is in that realm (the scene's own), just arrived or Continuing there · enter:room:<id>: in that room of its dungeon
//    chest (S-067, with start event:CHEST_OPEN): the chest whose gift the scene gives. js/interact.js openChest starts it at once as the lid is up, and
//    the chest counts as open only with the scene's end: whole: true
//    cast: { actor id: anchor } · steps: the seven step kinds (STEP_KINDS), each may carry go: true (non-blocking)
//    after: effects applied when the scene ends (not in replay) · endFace: the anchor Pip faces at the end (default:
//    the main speaker, the first cast entry) · eye (S-067): the anchor its `look` shots are taken from when it is watched again from another room · seen: an optional condition that also counts the scene as seen (saves
//    from before S-034 hold only the scene's old flag, e.g. handover:<id>; S-038a's Lore tab lists seen scenes)
//    shoo: true (S-068b): critters about do not keep it waiting, only one in the middle of an attack; in its first black frame they are gone home, so it begins with a fade out
//  addScenes(list), removeScenes(...ids), getScene(id), allScenes().
//  class SceneRun(def, { replay, at }): next() → the next step or null (then done), peek(), rest() (the steps not run
//    yet), effects(step, S) (a flag step's effects, [] in replay), skipRest(S) (every unrun flag step's effects, then
//    `after`; [] in replay), done.
//  stepEffects(step, S, { replay }) → the effect strings of a flag step; 'next' numbers by prefix (story decision 2).
//  blocks(step): does the step hold the scene until it finishes (go: true never does).
//  canStart(def, S, ctx): the scene's `when` holds and ctx.calm (systems.md#scenes "Rules").
//  sceneSeen(def, S): scene:<id> is set, or the scene's `seen` holds. replayable(def): replay is true and the id is
//    not on NO_REPLAY (the journal's Lore tab lists the seen, replayable scenes).
//  firstLineAt(def): where a scene cut short resumes (the shot right before its first line, else that line).
//  whole(def): a scene that starts by itself, or where Pip steps (or that says so: `whole`, S-067), is all or nothing (S-066, S-068b): nothing is saved while it runs, so one the player quits in the
//    middle of never happened, and it starts again. staged(def): it puts Pip in his place itself (js/cutscenes.js).
//  clearAir: [from, to] (S-091b): on a land whose fog opens aloft (a palette's `aloft`, js/atmo.js) it opens while the scene's camera is that high (m).
//  hour (a scene's field, S-066): the hour it is played at when the clock's is lighter; the evening has come by its end (sceneHour).
import { TOD_EDGES, test } from './cond.js';
import home from './content/scenes/home.js';
import underRoots from './content/scenes/under_roots.js';
import duskwick from './content/scenes/duskwick.js';

/** the seven step kinds (story.md#scene-format); a step is the one of these it carries */
export const STEP_KINDS = ['shot', 'say', 'wait', 'flag', 'emit', 'fade', 'pose'];
/** the camera presets of a shot step */
export const SHOT_PRESETS = ['two', 'over', 'look', 'wide', 'front', 'crane', 'orbit', 'pov', 'hold'];
/** the fade kinds */
export const FADES = ['out', 'white', 'in'];
/** what starts a scene */
export const START_RE = /^(auto|call|talk:[a-z0-9_]+|event:[A-Z][A-Z0-9_]*|enter:[A-Za-z0-9_.:-]+)$/;
/** the anchors a step may name (story.md#scene-format "Anchors"), or a cast id. A boss anchor is its S.bosses key, a
 *  Catcher's bare id or a realm boss's `<realm>:<boss>` (S-045). A thing on a dungeon's map is w:dungeon.ents.<id> (its foot); tile:<col>,<row>[,<m over
 *  its floor>] is a place on that map (S-067); w:site:<name> is a named spot of the land (W.sites,
 *  S-090); xyz:+x,+y,+z, with a + before the first number, counts from the actor an actor.path moves */
export const ANCHOR_RE = /^(pip|pip\.head|(npc|actor):[a-z0-9_-]+|boss:[a-z0-9_-]+(:[a-z0-9_.-]+)*|w:[A-Za-z0-9_.:$^-]+|tile:\d+(\.\d+)?,\d+(\.\d+)?(,\d+(\.\d+)?)?|sky:[A-Za-z0-9_]+|xyz:[+-]?\d+(\.\d+)?,[+-]?\d+(\.\d+)?,[+-]?\d+(\.\d+)?)$/;
/** the events the runtime handles (js/cutscenes.js SCENE_EVENTS); any `sfx.<id>` is one too. The lint checks every
 *  emit against this list, and the in-page story suite checks the runtime handles each */
export const SCENE_EVENT_NAMES = ['item', 'fx.dizzyStars', 'music', 'toast', 'spawn', 'despawn', 'face', 'quest', 'open',
  'jetty.none', 'jetty.old', 'jetty.build',   // S-068b
  'warp', 'label', 'sky.windowsOn', 'sky.windowsOut', 'sky.streak', 'fx.skyGlint', 'actor.path', 'fx.rootDoorOpen', 'light',   // S-066
  'fx.sparkDown', 'fx.rootGlow', 'shelves.show',   // S-067
  'lamps.pulse', 'moths.open', 'longhouse.open'];   // S-091b
export const isSceneEvent = (name) => typeof name === 'string' && (SCENE_EVENT_NAMES.includes(name) || /^sfx\.[A-Za-z0-9_]+$/.test(name));
/** events that change the save (the item-get, a quest step, a dungeon entity opened): replay drops them, as it drops
 *  every emit marked persist */
export const PERSIST_EVENTS = ['item', 'quest', 'open'];
/** an emit a skip still runs: one that changes the save, or puts Pip somewhere (he is saved where he stands) */
export const keptOnSkip = (step) => stepKind(step) === 'emit' && (PERSIST_EVENTS.includes(step.emit) || step.emit === 'warp');
/** interactive scenes that cannot be replayed from the journal (tone rule 8: every other scene can); empty today */
export const NO_REPLAY = [];
/** the most lines one speaker says in a row (story rule 8) */
export const MAX_RUN = 4;

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
/** the kind of a step: the first STEP_KINDS key it carries, or null */
export const stepKind = (step) => (isObj(step) ? STEP_KINDS.find((k) => step[k] !== undefined) || null : null);
/** a step replay never runs: an emit that changes the save */
const persists = (step) => stepKind(step) === 'emit' && (step.persist === true || PERSIST_EVENTS.includes(step.emit));

const SCENES = new Map();
let entered = null;

/** register scenes (an array) → how many. A scene needs an id and a steps array; a duplicate id throws */
export function addScenes(list) {
  if (!Array.isArray(list)) throw new TypeError('scenes: addScenes takes an array of scenes');
  for (const s of list) {
    if (!isObj(s) || typeof s.id !== 'string' || !s.id || !Array.isArray(s.steps)) throw new TypeError('scenes: a scene needs an id and a steps array');
    if (SCENES.has(s.id) || list.filter((x) => x.id === s.id).length > 1) throw new Error(`scenes: duplicate scene id ${s.id}`);
  }
  for (const s of list) SCENES.set(s.id, s);
  entered = null;
  return list.length;
}
/** remove the scenes with these ids (in-page tests) → how many were removed */
export function removeScenes(...ids) {
  let n = 0;
  entered = null;
  for (const id of ids) if (SCENES.delete(id)) n++;
  return n;
}
export const getScene = (id) => SCENES.get(id) || null;
export const allScenes = () => [...SCENES.values()];
/** the scenes that start where Pip is (enter:): asked every step, so the list is kept */
export const walkIns = () => entered || (entered = allScenes().filter((s) => /^enter:/.test(s.start)));
addScenes(home);
addScenes(underRoots);
addScenes(duskwick);

/** the effect strings of a flag step on save S: { flag: 'name' } → ['set:name']; { flag: { name: value } } →
 *  ['set:name=value'] (true → 'set:name'); the value 'next' is 1 + the number of keys already in S.flags with the
 *  name's prefix up to and including its last ':' (calm:woods → calm:*). [] for any other step, and in replay */
export function stepEffects(step, S, { replay = false } = {}) {
  if (replay || stepKind(step) !== 'flag') return [];
  const f = step.flag, flags = isObj(S && S.flags) ? S.flags : {};
  if (typeof f === 'string') return ['set:' + f];
  if (!isObj(f)) return [];
  return Object.entries(f).map(([k, v]) => {
    if (v === 'next') {
      const p = k.slice(0, k.lastIndexOf(':') + 1);
      return `set:${k}=${1 + Object.keys(flags).filter((q) => q.startsWith(p)).length}`;
    }
    return v === true ? 'set:' + k : `set:${k}=${v}`;
  });
}

/** does scene `def` start now? Its `when` holds and the world is calm (ctx.calm: no fight, boss intro, modal or realm
 *  swap, Pip on the ground and in control, no enemy alive within 24 m, or for a scene with `shoo` none attacking) */
export function canStart(def, S, ctx = {}) {
  return !!def && ctx.calm === true && test(S, def.when ?? null, ctx);
}

/** has the player seen scene `def` on save S? Its end set scene:<id>, or its `seen` condition holds (older saves) */
export function sceneSeen(def, S) {
  return !!def && (test(S, 'flag:scene:' + def.id) || (def.seen != null && test(S, def.seen)));
}
/** can scene `def` be replayed from the journal? (replay: true and not on NO_REPLAY) */
export const replayable = (def) => !!def && def.replay === true && !NO_REPLAY.includes(def.id);

/** a scene that starts by itself, or where Pip steps, or that says so, is all or nothing (see the header) */
export const whole = (def) => !!def && (def.whole === true || def.start === 'auto' || /^enter:/.test(def.start));
/** does `def` put Pip in his place itself (a `warp`), as a scene staged like a play does? A handover takes him where he stands */
export const staged = (def) => def.steps.some((s) => s.emit === 'warp' && s.who === 'pip');
/** is `def` watched like a play: staged, or from a camera with a place of its own? Then the whole play HUD is gone (js/ui.js sceneUp) */
export const filmed = (def) => staged(def) || def.steps.some((s) => stepKind(s) === 'shot' && /^(w|xyz):/.test(s.from || ''));
/** the hour `def` plays at when the clock says h: its own `hour` (an evening hour) from dawn until then, else null (the clock's) */
export const sceneHour = (def, h) => (Number.isFinite(def.hour) && h >= TOD_EDGES.dawn && h < def.hour ? def.hour : null);

/** does `step` hold the scene until it finishes? A line (until confirmed or its seconds), a wait, a shot or a fade with a
 *  duration, a pose that walks; never a flag or an emit, and never a step with go: true */
export function blocks(step) {
  if (!isObj(step) || step.go) return false;
  switch (stepKind(step)) {
    case 'say': return true;
    case 'wait': return step.wait > 0;
    case 'shot': return step.shot !== 'hold' && step.dur > 0;
    case 'fade': return step.dur > 0;
    case 'pose': return step.move !== undefined;
  }
  return false;
}

/** where a scene cut short resumes (a Talk with a Catcher whose handover was cut short): the shot step right before
 *  its first line, else that line; 0 for a scene without lines */
export function firstLineAt(def) {
  const i = def.steps.findIndex((s) => stepKind(s) === 'say');
  if (i < 0) return 0;
  return i > 0 && stepKind(def.steps[i - 1]) === 'shot' ? i - 1 : i;
}

/** one run of a scene: hands out its steps in order. In replay the steps that change the save are dropped (every emit
 *  marked persist: true, the item-get, a quest step) and flag steps and `after` have no effects */
export class SceneRun {
  constructor(def, { replay = false, at = 0 } = {}) {
    this.def = def;
    this.replay = !!replay;
    const steps = def.steps.slice(Math.max(0, at | 0));
    this.steps = this.replay ? steps.filter((s) => !persists(s)) : steps;
    this.i = 0;
    this.done = false;
  }
  /** the next step (and it counts as run), or null once every step has run (then done) */
  next() {
    if (this.i >= this.steps.length) { this.done = true; return null; }
    return this.steps[this.i++];
  }
  /** the step next() would hand out, without running it */
  peek() { return this.steps[this.i] || null; }
  /** the steps not run yet */
  rest() { return this.steps.slice(this.i); }
  /** a flag step's effects on S ([] in replay) */
  effects(step, S) { return stepEffects(step, S, { replay: this.replay }); }
  /** skip: every unrun flag step's effects in order, then `after` ([] in replay); every step counts as run. 'next'
   *  numbers count the flags the earlier skipped steps set */
  skipRest(S = {}) {
    const rest = this.rest();
    this.i = this.steps.length;
    this.done = true;
    if (this.replay) return [];
    const flags = { ...(isObj(S.flags) ? S.flags : {}) }, out = [];
    for (const s of rest) {
      for (const e of stepEffects(s, { flags })) {
        out.push(e);
        const k = e.slice(4).replace(/=.*$/, '');
        if (!Object.hasOwn(flags, k)) flags[k] = true;
      }
    }
    return [...out, ...[].concat(this.def.after ?? [])];
  }
}
