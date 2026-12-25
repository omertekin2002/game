// Synchronous event bus (game.events === G.events) + the event names and payloads (arch §8.1).
// Events fire from fixed steps too: render-side listeners (viewmodel, shake, HUD) should buffer, not do heavy work.

export const EV = {
  SWING: 'swing',               // player.startAttack   { id, kind: 'A'|'B'|'C', level, side: 'R'|'L'|'C' (A/B/C), aimYaw, aimPitch }
  HIT: 'hit',                   // combat, per target   { kind: 'enemy'|'boss'|'projectile'|'cut'|'switch' (S-053: target = its record in game.switches), swing: 'A'|'B'|'C', x, y, z (contact), dmg, target, killed }
  CLINK: 'clink',               // combat (crab guard)  { x, y, z (contact), target, kind: swing kind }
  KILL: 'kill',                 // killEnemy            { type, x, y, z }
  HURT: 'hurt',                 // playerHurt           { dmg, fromX, fromY, fromZ, knock, source: 'enemy'|'boss'|'ring'|'projectile', hurtDir: {x, z} (toward the source), rel (its bearing from the look yaw, + = left) }
  DOWN: 'down',                 // playerDown           {}
  RESPAWN: 'respawn',           // dizzy respawn        {}
  DASH_START: 'dashStart',      // player               { dirX, dirZ }
  DASH_END: 'dashEnd',          // player, any exit of the 'dash' state (timer, cutscene, item-get, place)  {}
  JUMP: 'jump',                 // player (WP3)         {}
  LAND: 'land',                 // player (WP3)         { impact, surface }
  STEP: 'step',                 // player footstep      { foot: 'L'|'R', surface: 'grass'|'dirt'|'sand'|'snow'|'wood'|'water'|'stone', speed }
  COLLECT: 'collect',           // collect              { kind, value }
  POTION: 'potion',             // drinkPotion          {}
  ITEM_GET: 'itemGet',          // itemGet              { built, portrait, kind }
  ITEM_DONE: 'itemDone',        // itemGet onDone       the ITEM_GET payload object { built, portrait, kind }
  INTERACT: 'interact',         // interact             { kind, target }
  TOOL: 'tool',                 // useTool (S-035b)     { id, gate? }  the tool a press of `tool` used (the context tool, else the equipped one); gate: the S-048 gate it opened
  TALK_START: 'talkStart',      // talkTo / intro       { npc }
  TALK_END: 'talkEnd',          // talkTo / intro       { npc }
  SHOP_OPEN: 'shopOpen',        // talkTo (a seller)    { seller } (js/shops.js)
  SHOP_CLOSE: 'shopClose',      // shop close           {}
  CHEST_OPEN: 'chestOpen',      // openChest            { chest }
  CUTSCENE_START: 'cutsceneStart', // cutscenes / fight   { type: 'place'|'ending'|'bossIntro'|'scene', id (scene) }
  CUTSCENE_END: 'cutsceneEnd',  // cutscenes / fight    { type, id (scene) }
  SCENE_END: 'sceneEnd',        // a scene script ended (S-034)  { id, skipped, replay }
  BOSS_INTRO: 'bossIntro',      // startFight           { id, boss }
  BOSS_FIGHT: 'bossFight',      // intro → fight        { id }
  BOSS_HIT: 'bossHit',          // combat               { id, hp }
  BOSS_DEFEATED: 'bossDefeated', // onBossDefeated      { id }
  FIGHT_END: 'fightEnd',        // endFight / won       { id, reset }
  TELEGRAPH: 'telegraph',       // actors wind-up (WP5) { kind, x, y, z, t, source }
  SHOCKWAVE: 'shockwave',       // addShockwave         { x, y, z, ring }
  REGION: 'region',             // updateRegion         { id, first, session }  first = first visit ever, session = first check of the session
  SAVE: 'save',                 // save                 { quiet }
  VIEW_MODE: 'viewMode',        // view (F2)            { mode, prev }
  FOV: 'fov',                   // view (F2)            { v, h, px }
  MODAL: 'modal',               // game.frame tracker   { modal: null|'dlg'|'shop'|'pause'|'controls'|'map'|'log'|'ending'|'settings'|'journal'|'letter'|'board', prev }
  POINTER_LOCK: 'pointerLock',  // lock (F2)            { locked }
  DEVICE: 'device',             // input (F2)           { device }
  SETTINGS: 'settings',         // settings.set         { key, value }
  SESSION: 'session',           // startSession         { isNew }
  TITLE: 'title',               // title shown          {}
  LOCK: 'lock',                 // lock-on change (WP4) { target, prev }  (target / prev: Enemy | Boss | null)
  REALM: 'realm',               // RealmManager.enter (S-021)  { id, prev, spawn, how: 'debug'|'boot'|'continue'|'portal'|'door'|'skyride'|'bench'|'sail' }  Pip arrived in realm id
  PORTAL_SEEN: 'portalSeen',    // RealmManager.seePortals (S-026; S-029 caches the bundle)  { id, bundle, realm }  an open portal first within 40 m and in view (page session)
  QUEST: 'quest',               // quests module (S-036)  { id, step (integer | 'done'), done }  a quest started or moved on
  BENCH: 'bench',               // sitting on a Lamplighter bench (S-080, js/travel-mod.js)  { id, realm, first }  first: it was not found before
  HINT: 'hint',                 // ask the HUD for a hint (any package → WP6 queues it)  { id, text }
  SKETCH: 'sketch',             // a vista sketched (S-076, js/vistas-mod.js)  { id, first, n }  first: it is new, n: views sketched so far
  PUZZLE: 'puzzle',             // a dungeon puzzle entity changed (S-052, js/dungeon-mod.js)  { dungeon, id, on }  a plate down / up, a door open / shut, a key taken; S-053: a switch on / off, a lantern lit, a block pushed / sent home, a lever pulled
};

const LOG_MAX = 64;

export class Emitter {
  constructor() {
    this.map = new Map();
    // the last 64 events (G.debug.events()): an O(1) ring of reused records; `log` reads it as a chronological array
    this._ring = new Array(LOG_MAX);
    this._head = 0;       // next slot written
    this._count = 0;
    this._logArr = [];    // the chronological view, rebuilt on read after a change
    this._logDirty = false;
    this._depth = 0;      // > 0 while listeners run: on / off then copy the list instead of changing it in place
    this.n = 0;
    this.clock = null;    // optional: stamps simTime on the log
  }
  /** the logged events, oldest first (records are reused once 64 newer ones arrive: read them, don't keep them) */
  get log() {
    if (this._logDirty) {
      const a = this._logArr, R = this._ring, c = this._count;
      a.length = c;
      for (let i = 0, k = (this._head - c + LOG_MAX) % LOG_MAX; i < c; i++, k = (k + 1) % LOG_MAX) a[i] = R[k];
      this._logDirty = false;
    }
    return this._logArr;
  }
  /** subscribe; returns an off() function */
  on(type, fn) {
    let a = this.map.get(type);
    if (!a) this.map.set(type, (a = []));
    else if (this._depth) this.map.set(type, (a = a.slice()));   // an emit is iterating the old list
    a.push(fn);
    return () => this.off(type, fn);
  }
  /** one-shot; off(type, fn) with the original fn also removes it */
  once(type, fn) {
    const w = (p, t) => { this.off(type, w); fn(p, t); };
    w.fn = fn;
    return this.on(type, w);
  }
  off(type, fn) {
    let a = this.map.get(type);
    if (!a) return;
    let i = -1;
    for (let k = 0; k < a.length; k++) { const f = a[k]; if (f === fn || f.fn === fn) { i = k; break; } }
    if (i < 0) return;
    if (this._depth) this.map.set(type, (a = a.slice()));   // copy-on-write: the running emit keeps its snapshot
    a.splice(i, 1);
  }
  emit(type, payload = {}) {
    // log: overwrite the oldest record in place (no shift, no new record once the ring is full)
    const R = this._ring, h = this._head;
    let rec = R[h];
    if (!rec) R[h] = rec = { n: 0, type: '', t: 0, payload: null };
    rec.n = this.n++; rec.type = type; rec.t = this.clock ? this.clock.simTime : 0; rec.payload = payload;
    this._head = (h + 1) % LOG_MAX;
    if (this._count < LOG_MAX) this._count++;
    this._logDirty = true;
    const a = this.map.get(type);
    if (!a || !a.length) return;
    // no slice per emit: a listener that subscribes / unsubscribes meanwhile swaps in a copy (on / off), so `a` holds
    this._depth++;
    for (let i = 0, n = a.length; i < n; i++) {
      try { a[i](payload, type); } catch (e) { console.error('[Starseed] event listener', type, e); }
    }
    this._depth--;
  }
  clearLog() {
    this._count = 0; this._head = 0; this._logArr.length = 0; this._logDirty = false;
    for (let i = 0; i < LOG_MAX; i++) if (this._ring[i]) this._ring[i].payload = null;
  }
}
