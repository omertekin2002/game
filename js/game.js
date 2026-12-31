// Game core: session, save/load, transitions, per-frame input routing, fixed-step orchestration, render-side
// orchestration, the module host (modules.js) and the event bus (events.js). Features are prototype mixins:
// combat.js, targeting.js, interact.js, fight.js, cutscenes.js, ambient.js, spawn.js and debug/debug.js.
import * as THREE from 'three';
import { G, music, musicLayer, audioInit, store } from './core.js';
import { CFG, SAVE_KEY, SAVE_BAK_KEY, NPCS, SEED_ORDER, SEEDS, HANDOVER, progress, rematch } from './data.js';
import { FOLK, personSpot } from './content/folk.js';
import { syncPost } from './world-post.js';
import { HOME_REALM, SAVE_VERSION, freshState, loadSave } from './save.js';
import { REALMS } from './realms/index.js';
import { RealmManager } from './realms/manager.js';
import { realmSave, standable } from './realms/place.js';
import { penetration } from './phys.js';
import { rollDay } from './sky-home.js';
import { bestKey, bump } from './bestiary.js';
import { Player } from './player.js';
import { NPC } from './npcs.js';
import { Projectile, Pickup, Blobs } from './entities.js';
import { Boss } from './bosses.js';
import { U } from './toon.js';
import { Halos } from './fx.js';
import { buildMapCanvas } from './terrain.js';
import { clamp, Ease, len2, TAU } from './util.js';
import { BENCH_TP_PITCH } from './travel.js';
import { view as TV } from './tune.js';
import { Emitter, EV } from './events.js';
import { test as condTest } from './cond.js';
import { MODULES } from './modules.js';
import { settings } from './settings.js';
import { CombatMixin, clearCombatScratch } from './combat.js';
import { TargetingMixin, clearTargetScratch } from './targeting.js';
import { InteractMixin } from './interact.js';
import { FightMixin } from './fight.js';
import { CutsceneMixin, SceneMixin } from './cutscenes.js';
import { ToolMixin } from './tool-run.js';
import { AmbientMixin } from './ambient.js';
import { SpawnMixin, clearSpawnScratch } from './spawn.js';
import { DebugMixin, frozenTick } from './debug/debug.js';

// controls-card version: saves from before the first-person controls (no controlsV) see the new card once
export const CONTROLS_V = 2;

const NO_AXIS = { x: 0, y: 0, l: 0 };

export class Game {
  constructor(ctx) {
    Object.assign(this, ctx); // renderer, scene, camera, view, lock, input, ui, fx, sky, world, scenery, clock
    G.game = this;
    this.events = G.events = new Emitter();
    this.events.clock = this.clock;
    this.settings = G.settings = settings;
    this.cam = G.cam = G.view = this.view;   // G.cam stays as an alias (bosses.js G.cam.shake)
    this.modules = MODULES.filter(Boolean);
    this.modErrs = new Map();
    this.modal = null;
    this.modalClosedAt = -1e9;                 // gameplay ignores attack/jump/dash for 120 ms after a modal closes
    this.presses = { attack: false, dash: false, jump: false }; // press edges waiting for the next fixed step
    this.intent = { mx: 0, mz: 0, ml: 0, lookYaw: Math.PI, lookPitch: 0, mode: 'fp', attack: false, dash: false, jump: false, jumpHeld: false, sprint: false, faceYaw: null, facePitch: null, bodyYaw: null, bodyShown: false };
    this.leaving = false;
    this.state = 'title';
    this.enemies = []; this.projectiles = []; this.pickups = []; this.npcs = [];
    this.bosses = {}; this.fight = null; this.cutscene = null; this.trans = null;
    this.skipScene = null;   // a running cutscene that can be skipped registers its skip here (G.debug.scene.skip)
    this.redFlash = 0; this.whiteFlash = 0;
    this.spawnT = 0; this.regionCheckT = 0; this.curRegion = -1; this.pendRegion = -1; this.pendT = 0;
    this.autosaveT = 0; this.ambT = 0; this.regrow = [];
    this.frustum = new THREE.Frustum();
    this.time = 0;
    this.player = new Player(this.scene);
    G.player = this.player;
    this.blobs = new Blobs(this.scene);
    this.vines = {}; this.pedSeeds = []; this.treeSeeds = []; this.halos = null;
    this.keepHomeFinds(this.world);
    this.rebuildWorldState(this.world, null);   // tree colliders, cut hash, seeds, vine walls, lamp halos, villagers
    // the realm swap (S-021, js/realms/manager.js): the boot world is home's; its seed (?seed= or the save's) is the one
    // every save and New Game uses, whichever realm is active
    this.homeSeed = this.world.seed;
    this.realmTod = null;   // a realm with a frozen time of day renders at it (REALMS[id].tod) and holds S.tod
    this.regionCard = false;   // the next region check shows its card even for a region seen before (a realm arrival)
    this.realms = G.realms = new RealmManager(this);
    this.heldItem = null;               // item-get item (interact.js); presented by the viewmodel module (WP2)
    this.ui.onSaveQuit = () => this.saveAndQuit();
    this.ui.onControlsClosed = () => { this.S.controlsSeen = true; this.S.controlsV = CONTROLS_V; this.save(true); };
    this.ui.onEndingClosed = () => this.finishEnding();
    this.view.attach(this);
    if (this.lock) {
      this.lock.onLost = () => this.onLockLost();
      this.lock.onFallback = () => this.ui.toast('Mouse look: hold the right button and drag');
      this.ui.onVeilClick = () => this.lock.request(true);
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.inControl && this.player.state !== 'dizzy') this.ui.openPause(); });
    this.setupScenes();      // scene scripts (S-034, cutscenes.js SceneMixin): the queue and the event: starts
    // the tool action (S-035b, tool-run.js): the targeted gate object whose `needs` names an owned tool (S-048's gates
    // fill it; null until then), and the tool whose hold / release is running
    this.toolTarget = null;
    this.toolHeld = null;
    this.setupDebug();
    this._call('attach', this);
    this._hookArr = null;   // a module may add hooks in attach: index them afresh
  }
  /** pointer lock lost while wanted (Esc, alt-tab): pause in free play; while busy (dialogue, cutscene, fade, dizzy,
   *  boss intro) the veil asks for a click, and pause opens as soon as play resumes if the lock is still missing */
  onLockLost() {
    if (this.lockBusy()) { this.lockLostBusy = this.state === 'play'; return; }
    this.ui.openLockPause();
  }
  lockBusy() { return !this.inControl || this.player.state === 'dizzy' || !!(this.fight && this.fight.phase === 'intro'); }

  // ------------------------------------------------------------------ module host
  /** run one hook on every module; a throwing module never stops the loop (first 5 errors per module/hook logged) */
  _call(hook, a, b, c) {
    // pre-indexed per hook: [module, fn] pairs, so each frame's ~7 hooks × 14 modules skip the megamorphic m[hook]
    // lookups. The index rebuilds itself when game.modules changes (addModule; the in-page tests splice it directly)
    const ms = this.modules;
    if (ms !== this._hookArr || ms.length !== this._hookLen) this._indexHooks();
    const L = this._hooks[hook] || this._hookList(hook);
    for (let i = 0; i < L.length; i += 2) {
      const m = L[i];
      try { L[i + 1].call(m, a, b, c); } catch (e) { this.modError(m, hook, e); }
    }
  }
  /** drop the hook index (rebuilt on the next _call); the module list is read again then */
  _indexHooks() {
    this._hookArr = this.modules; this._hookLen = this.modules.length;
    this._hooks = Object.create(null);
  }
  _hookList(hook) {
    const L = [];
    for (const m of this.modules) { const f = m && m[hook]; if (typeof f === 'function') L.push(m, f); }
    return (this._hooks[hook] = L);
  }
  modError(m, hook, e) {
    const k = (m.name || '?') + '.' + hook, n = (this.modErrs.get(k) || 0) + 1;
    this.modErrs.set(k, n);
    if (G.debugOn && n <= 5) console.error('[Starseed] module ' + k, e);
  }
  /** register a module at runtime (tests, late-loaded features) */
  addModule(m) {
    this.modules.push(m);
    this._hookArr = null;   // re-index the hooks on the next _call
    if (typeof m.attach === 'function') { try { m.attach(this); } catch (e) { this.modError(m, 'attach', e); } }
    return m;
  }
  onResize(w, h) { this._call('onResize', w, h); }
  afterRender(dt) { this._call('afterRender', this.renderer, dt); }
  /** which modal UI owns input right now */
  modalNow() { const ui = this.ui; return ui.dlg ? 'dlg' : ui.shop ? 'shop' : ui.menu || null; }
  trackModal() {
    const m = this.modalNow();
    if (m !== this.modal) {
      const prev = this.modal;
      this.modal = m;
      if (!m) this.modalClosedAt = performance.now();
      else this.clearPresses();                  // a press still waiting for its step never fires after the modal
      this.events.emit(EV.MODAL, { modal: m, prev });
      this._call('onModal', m, prev);
    }
    // pointer lock: kept for play, dialogue, cutscenes and fades; released for cursor menus and the title
    const ui = this.ui, cursor = this.state !== 'play' || !!ui.shop || !!ui.menu || this.leaving;
    this.input.cursorMenu = cursor;
    // touch layout per mode (touch.js presents each one, WP6): title / fades → hidden, cursor menu or shop → modal
    this.input.setTouchMode(this.state !== 'play' ? 'hidden' : ui.shop || ui.menu ? 'modal' : ui.dlg ? 'dialogue' : 'play');
    if (this.lock) {
      const dev = this.input.lastDevice;
      this.lock.update(!cursor, dev === 'mouse' || dev === 'keyboard');
      ui.setVeil(this.lock.veil);
      // a lock lost while busy: once play resumes without it, pause (the fight must not run on under the veil)
      if (this.lockLostBusy && (this.lock.locked || this.state !== 'play')) this.lockLostBusy = false;
      else if (this.lockLostBusy && !this.lockBusy() && !cursor) { this.lockLostBusy = false; if (this.lock.wanted) ui.openLockPause(); }
    }
    // the world is paused under cursor menus: the clock holds too, so interpolated actors (and the FP eye) keep still
    this.clock.hold = this.state === 'play' && !!(ui.menu || ui.shop || (this.realms && this.realms.crossing));   // (S-081: and under the sailing card)
    ui.setCrosshair(this.state === 'play' && !cursor && !ui.dlg && this.view.shotW < 0.5 && !this.trans);
  }

  // ------------------------------------------------------------------ world (S-020)
  /** make W the game's world: game.world and G.world, and its built view parts = { terrain, water, scenery } (each
   *  optional: a part left out stays as it is) in game.terrain, game.water, game.waterMat, game.scenery and G.scenery.
   *  Then the core's world-bound state is rebuilt (rebuildWorldState), then every module's (onWorld(W, prev),
   *  modules.js; o.modules false skips them, a debug A/B), and a different W gets the map card. The caller disposed
   *  the old view (world-view.js rebuildWorldView) */
  setWorld(W, parts = {}, o = {}) {
    const prev = this.world;
    this.keepHomeFinds(W);
    this.world = G.world = W;
    if (parts.terrain) this.terrain = parts.terrain;
    if (parts.water) { this.water = parts.water; this.waterMat = parts.water.material; }
    if (parts.scenery) this.scenery = G.scenery = parts.scenery;
    this.rebuildWorldState(W, prev);
    if (o.modules !== false) this._call('onWorld', W, prev);
    // the map card of W (kept on W: a resident parent realm gets its own back, S-021)
    if (W !== prev && this.ui && this.ui.setMap) this.ui.setMap(W.mapCanvas || (W.mapCanvas = buildMapCanvas(W)), W);
  }
  /** what the completion tracker counts on home (js/completion.js: its chests), kept while Pip is in another realm: the nine rows
   *  are the island's wherever he pauses, and no other World has any of them */
  keepHomeFinds(W) { if (!W.realm || W.realm === HOME_REALM) this.homeFinds = { chests: (W.chests || []).map((c) => ({ id: c.id, kind: c.kind })) }; }
  /** the core's world-bound state, each old part disposed first and built again from W (the constructor: prev null;
   *  setWorld): the Great Tree's colliders from the built tree, the cut hash (combat.js), the pedestal and tree seeds
   *  (cutscenes.js: none without W.pedestal / W.greatTree), the vine walls per arena (fight.js), the lamp halos and the
   *  villagers (W.npcSpots; the newcomers of js/content/folk.js at their W.spots). The same W again (G.debug.world.rebuild): the vines' rise carries over and the villagers
   *  stay the same objects; with a session running, the view shows the world state again (applyWorldState) */
  rebuildWorldState(W, prev = null) {
    const same = prev === W, gt = this.scenery && this.scenery.greatTree;
    this.syncPost(W);        // before anybody is stood on it
    // trunk/root circles + their height from the built tree (once per built tree: a realm swap back to the resident parent
    // brings the same tree, already fitted)
    if (W.fitTreeColliders && (W.treeFitFor !== gt || !gt)) { W.fitTreeColliders(gt && gt.footprint, gt && gt.height); W.treeFitFor = gt; }
    this.buildCuttables();
    this.disposePedestalSeeds();
    this.buildPedestalSeeds();
    const vines = this.vines || {};
    this.disposeVineWalls();
    this.buildVineWalls();
    if (same) for (const id in this.vines) { const o = vines[id], v = this.vines[id]; if (o) { v.k = o.k; v.target = o.target; v.g.visible = v.k > 0.02; v.g.scale.set(1, Math.max(0.01, v.k), 1); } }
    const scale = this.halos ? this.halos.uScale.value : null;   // view.applyFov's pixel scale
    if (this.halos) this.halos.dispose();
    // (haloOut: how far along its rot a lamp's halo hangs: under a lantern's arm unless the lamp says otherwise; bare: its glow is somebody else's, S-091b)
    const lanterns = (W.lamps || []).filter((l) => !l.bare).map((l) => { const d = l.haloOut ?? 0.52; return { x: l.x + Math.cos(l.rot) * d, y: l.y + (l.halo ?? 2.04), z: l.z - Math.sin(l.rot) * d, size: 3.2, color: 0xffb860 }; });
    this.halos = new Halos(this.scene, this.fx.atlas, lanterns);
    if (scale != null) this.halos.uScale.value = scale;
    // villagers: the same W keeps each one (a talk, a scene or an errand may hold it: Ribbit's parade follow is set on the
    // villager the open dialogue captured), a new W builds them from its W.npcSpots and frees the old ones. S-021: a realm
    // swap's resident parent (realms.resident) keeps its villagers out of the scene (W.keptNpcs) and gets them back
    const old = this.npcs || [], kept = !same && W.keptNpcs ? W.keptNpcs : null;
    this.npcs = [];
    W.keptNpcs = null;
    for (const def of [...NPCS, ...FOLK]) {
      const sp = personSpot(W, def, this.S);
      if (!sp) continue;
      const o = (same && old.find((q) => q.id === def.id)) || (kept && kept.find((q) => q.id === def.id));
      if (o && kept) this.scene.add(o.root);
      this.npcs.push(o || new NPC(def, sp));
    }
    if (kept) for (const n of kept) if (!this.npcs.includes(n)) n.dispose();
    if (prev && !same && this.realms && this.realms.resident === prev) {
      prev.keptNpcs = old;
      for (const n of old) if (n.root.parent) n.root.parent.remove(n.root);
    } else for (const n of old) if (!this.npcs.includes(n)) n.dispose();
    this._errandNpcs = null;   // interact.js errandNpc: looked up again in the new list
    // world-bound caches and scratch lists: a freed World (realm swap) is never kept alive through them
    this._thorns = null;
    if (this._dyn) this._dyn.length = 0;
    if (this._edyn) this._edyn.length = 0;
    clearCombatScratch(); clearSpawnScratch(); clearTargetScratch();
    if (this.view && this.view.tp && this.view.tp.clearCache) this.view.tp.clearCache();
    if (this.scenery) this.scenery.calm = this.calmFx();
    if (this.S && this.state === 'play' && prev) this.applyWorldState(true);
  }
  /** what the view shows of the world state, from the save and the runtime state: open chests, the errand items, the
   *  plushies bought, the keepsakes found, the bloom and the seeds on the altar and in the tree; rebuild (setWorld): also
   *  the props cut now (they regrow on their own timers, spawn.js) */
  applyWorldState(rebuild = false) {
    const S = this.S, W = this.world;
    this.syncPost();
    for (const c of W.chests || []) this.scenery.setChestOpen(c.id, !!S.chests[c.id], true);
    this.syncErrands();      // errand items (Clover's rainbow shells that are out, Ribbit's parade lanterns; interact.js)
    this.syncPlushies();     // Miso's counter: the guardian plushies bought (interact.js)
    this.syncSecrets();      // the landmark keepsakes: the found ones gone, an opened bottle (interact.js)
    this.syncFolk(true);
    this.scenery.setBloom(!!S.ending);
    this.treeSeeds.forEach((g) => (g.visible = !!S.ending && this.treeSeedsWanted()));
    this.pedSeeds.forEach((g, i) => (g.visible = S.seeds[SEED_ORDER[i]] === 2));
    if (rebuild) for (const arr of this.cutHash.values()) for (const o of arr) if (o.cut) this.scenery.hide(o);
  }

  /** the post-pass decks and solids that come and go with the story (js/world-post.js; Nell's Jetty, S-068b): each there while its condition holds for the save. At every step, and
   *  before anybody is put on them; a deck that came or went is on the map too */
  syncPost(W = this.world) {
    const S = this.S;
    if (!syncPost(W, (when) => !!S && condTest(S, when)) || W !== this.world) return;
    W.mapCanvas = null;
    if (this.ui && this.ui.setMap && this.ui.W === W) this.ui.setMap(() => W.mapCanvas || (W.mapCanvas = buildMapCanvas(W)), W);
  }
  /** the newcomers (S-068a, js/content/folk.js): each stands at his spot while his `when` holds for the save, and only then. With the session's
   *  start, and a few times a second in play: a scene or a talk may have brought somebody home, who is there once it is over.
   *  And whoever's place is another one now (PLACES, S-068b) goes there: `now` at once, else when the player sees neither him nor the place */
  syncFolk(now = false) {
    const ctx = { hour: ((this.S && this.S.tod) || 0) * 24 };
    for (const n of this.npcs) {
      const sp = personSpot(this.world, n.def, this.S, ctx);
      if (sp && (sp.x !== n.home.x || sp.z !== n.home.z) && (now || (!this.watched(n.pos.x, n.pos.z) && !this.watched(sp.x, sp.z)))) n.moveTo(sp);
    }
    for (const def of FOLK) {
      const sp = personSpot(this.world, def, this.S, ctx), i = this.npcs.findIndex((n) => n.id === def.id);
      if (sp && i < 0) this.npcs.push(new NPC(def, sp));
      else if (!sp && i >= 0) this.npcs.splice(i, 1)[0].dispose();
    }
  }
  /** Pip has just been put down (RealmManager.swap: an arrival, Continue): where somebody stands, as Granny Wick does on the Tower's spawn of an evening (S-088), he goes to the nearest free
   *  ground round that one, on the same floor, looking the way he did → did he have to? A touch is clear: he had walked up to her and saved. (In play nobody comes so near him: watched) */
  stepAside() {
    const pl = this.player, { x: px, y, z: pz } = pl.pos, r = pl.r, W = this.world;
    const inside = (n, x, z) => !n.follow && !n.flight && Math.abs(n.pos.y - y) <= 2 && len2(n.pos.x - x, n.pos.z - z) < n.berth + r - 0.01;
    const n = this.npcs.find((q) => inside(q, px, pz));
    if (!n) return false;
    const dx = px - n.pos.x, dz = pz - n.pos.z, a0 = len2(dx, dz) > 0.05 ? Math.atan2(dx, dz) : n.facing;   // the side he is on; right on her spot: before her
    for (let d = n.berth + r + 0.02; d < 6; d += 0.4) for (let k = 0; k < 24; k++) {
      const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (TAU / 24), x = n.pos.x + Math.sin(a) * d, z = n.pos.z + Math.cos(a) * d;
      if (!standable(W, x, z, y) || Math.abs(pl.floorAt(x, z, y) - y) > 0.5 || (W.inArena && W.inArena(x, z, 1)) || penetration(W, x, z, r, y) > 0.01 || this.npcs.some((q) => inside(q, x, z))) continue;
      pl.warp(x, z, y);
      return true;
    }
    return false;
  }
  /** would the player see somebody come or go at (x, z): in the picture and not a speck far off, or within two steps of Pip? */
  watched(x, z) {
    const p = this.player.pos, d = len2(x - p.x, z - p.z);
    if (d < 2) return true;
    if (d > 90) return false;
    _ball.center.set(x, this.world.ground(x, z) + 0.7, z);
    return this.frustum.intersectsSphere(_ball);
  }

  // ------------------------------------------------------------------ session
  // Saves are validated and migrated by js/save.js (keyed off their `v` field, not SAVE_KEY's name).
  // Saves use home's seed (this.homeSeed), whichever realm is active (after Save & Quit in another realm, this.world is
  // that realm's). A session always starts at home (realms.homeNow); Continue then enters the saved realm under the
  // opening fade, and a debug load's ?realm= does the same once (realms.afterSession)
  hasSave() { return !!loadSave(store.get(SAVE_KEY), this.homeSeed); }
  newGame() {
    audioInit();
    this.S = freshState(this.homeSeed);
    this.realms.homeNow();
    this.startSession(true);
    this.realms.afterSession(true);
  }
  continueGame() {
    audioInit();
    this.backupOldSave();
    const s = loadSave(store.get(SAVE_KEY), this.homeSeed);
    if (!s) return this.newGame();
    this.S = s; // validated, migrated and filled from freshState by loadSave (js/save.js)
    // optional pitch is restored clamped in startSession; an older controls card → show the new one once
    if (!((s.controlsV || 1) >= CONTROLS_V)) this.S.controlsSeen = false;
    this.realms.homeNow();
    this.startSession(false);
    this.realms.afterSession(false);
  }
  // A save from an older version is about to migrate: keep its raw string as it was under SAVE_BAK_KEY first (each
  // migration overwrites the backup before it). Read raw on purpose: store.get parses, and the backup must be untouched.
  backupOldSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw == null) return false;
      const o = JSON.parse(raw);
      if (o === null || typeof o !== 'object' || !Number.isInteger(o.v) || o.v >= SAVE_VERSION) return false;
      localStorage.setItem(SAVE_BAK_KEY, raw);
      return true;
    } catch (e) {
      return false;
    }
  }
  startSession(isNew) {
    // Wave 3: the boot's late warm-up (main.js, perf.js warmLate) still running behind the title finishes here, at once,
    // so the first play frame compiles nothing
    if (this._finishWarm) this._finishWarm();
    const S = this.S;
    const W = this.world;
    // world state from save
    this.resetErrandNpcs();  // a parade villager is back home, not following, until Pip talks to him again
    this.applyWorldState();
    this.resetEntities();
    this.toolHeld = null; this.toolTarget = null; this.beatQ = []; this.beatOn = false;   // tool-run.js: nothing carries over
    this.spawnWorldActors();
    // player + look (facing = look yaw, facing convention; pitch is an optional save field). A corrupted optional field
    // (non-numeric facing / pitch) falls back to the default instead of turning the view NaN
    // The saved spot belongs to S.realm.id (save v8): only a home save's spot is used here. A save in another realm starts
    // at the Tree, and continueGame enters that realm next (realms.afterSession); one from a realm this build lacks (a
    // newer build's) plays this session at home and keeps its realm and spot in the save (saveData)
    let px = W.spawn.x, pz = W.spawn.z, f = Math.PI, pitch = this.defaultPitch();
    const num = (v) => (v != null && v !== '' && Number.isFinite(+v) ? +v : null);
    if (!isNew && this.savedAtHome() && num(S.px) != null && num(S.pz) != null && W.walkable(+S.px, +S.pz) && !W.inArena(+S.px, +S.pz, 1)) {
      px = +S.px; pz = +S.pz; f = num(S.facing) ?? Math.PI; pitch = clamp(num(S.pitch) ?? pitch, -0.6, 0.6);
    }
    this.player.place(px, pz, f);
    this.player.setSword(S.swordLevel);
    this.player.frozen = false;
    this.leaving = false;
    this.clearPresses();
    this.view.setLook(f, pitch);
    this.view.setLookLimit(null);
    this.view.snap();
    this.clock.resetPhase();
    this.state = 'play';
    this.ui.hideTitle();
    this.ui.updateHud(S, true);
    this.ui.showHud(true);
    this.curRegion = -1; this.pendRegion = -1; this.regionCard = false;
    this.autosaveT = 0;
    this.ui.setFade(1);
    this.fadeIn(1.0, () => this.sessionIntro(isNew));   // interact.js (intro talk / controls card / greeting)
    this.updateMusic(true);
    this.events.emit(EV.SESSION, { isNew });
    this._call('onSession', isNew);
  }
  resetEntities() {
    for (const e of this.enemies) e.remove();
    for (const p of this.projectiles) p.pop(false);
    for (const p of this.pickups) p.remove();
    for (const id in this.bosses) this.bosses[id].remove();
    this.enemies = []; this.projectiles = []; this.pickups = []; this.bosses = {};
    if (this.fight) this.endFight(true);
    this.dropScenes();   // a running scene's parts and the queue go (no effects)
    this.fight = null; this.cutscene = null; this.skipScene = null;
    this.fx.ground.clear();
    this.fx.clearLingers();
    this.clearHeldItem();
    this.view.clearShot();
    this.ui.bossBar(null);
    for (const id in this.vines) { const v = this.vines[id]; v.k = v.target = 0; v.g.visible = false; }
  }
  /** the loaded realm's actors from the save (startSession, and every realm swap: realms/manager.js): the bosses awake in
   *  their arenas (fight.js realmBosses: the defs of this realm whose anchor is in W.arenas), the Catchers sat after their
   *  handover, the rematch guardians napping after the bloom and home's seeds dropped but not picked up */
  spawnWorldActors() {
    const S = this.S, here = this.realmBosses();
    for (const [id, a] of here) if (!S.bosses[id]) this.bosses[id] = new Boss(id, a);
    // a boss beaten with a handover sits in its arena after it (S-005; data.js rematch.sits: a Catcher until the bloom,
    // any other def until it naps, S-045), 3 m from the centre toward the entrance
    for (const [id] of here) if (S.bosses[id] && rematch.sits(S, id)) this.bosses[id] = this.satBoss(id);
    this.spawnRematches(true);   // after the bloom, the beaten guardians nap in their arenas for a rematch (fight.js)
    this.spawnMissingSeeds();
  }
  /** a boss sitting after its handover (S-005; Continue before it naps): the arena centre moved 3 m toward its entrance */
  satBoss(id) {
    const a = this.arenaOf(id), b = new Boss(id, a, { sat: true });
    const dx = a.outside.x - a.x, dz = a.outside.z - a.z, l = Math.sqrt(dx * dx + dz * dz) || 1;
    b.pos.set(a.x + (dx / l) * 3, a.h, a.z + (dz / l) * 3);
    b.prev.copy(b.pos);
    b.root.position.copy(b.pos);
    return b;
  }
  spawnMissingSeeds() {
    for (const id of SEED_ORDER) {
      // a Catcher with a handover gives its seed by hand (Talk replays a handover cut short), never as a pickup
      if (HANDOVER[id] || !(this.world.arenas && this.world.arenas[id])) continue;
      if (this.S.bosses[id] && !this.S.seeds[id] && !this.pickups.some((p) => p.kind === 'seed' && p.seedId === id)) {
        const a = this.world.arenas[id];
        this.pickups.push(new Pickup('seed', a.x, a.z, { seedId: id, color: SEEDS[id].color, vy: 6, spread: 0, y0: 1 }));
      }
    }
  }
  /** the save's realm is one this build has (home, or a REALMS id): saveData writes the realm Pip is in */
  inSavedRealm() { const r = this.S && this.S.realm; return !r || r.id === HOME_REALM || Object.hasOwn(REALMS, r.id); }
  /** the save's spot is home's (startSession places Pip there) */
  savedAtHome() { const r = this.S && this.S.realm; return !r || r.id === HOME_REALM; }
  saveData() {
    const S = this.S;
    // a chest is open in the save as soon as its lid is up: what it threw and Pip has not picked up yet goes with it, as `owed`
    // (js/save.js normalize pays it), in what is written alone: S never holds it
    let owed = 0;
    for (const p of this.pickups) if (p.alive && p.owed) owed += p.value;
    const out = () => (owed ? { ...S, owed } : S);
    // a save from a realm this build lacks keeps that realm and its spot untouched: Pip plays this session in home, and a
    // build that has the realm Continues there
    if (!this.inSavedRealm()) return out();
    // the realm Pip is in (S-021): its id, the spawn he last arrived at, his spot (a dungeon or Hollow: its entrance)
    const W = this.world, id = W.realm || HOME_REALM;
    // a replay changes nothing: while one runs, the spot and the look he had before it (it may be staged elsewhere: S-090)
    const c = this.cutscene, p = c && c.type === 'scene' && c.run.replay ? c.pip : null, look = p || this.view;
    const o = realmSave(REALMS[id] || null, W, this.realms.lastSpawn, p || this.player.pos);
    S.realm = o.realm;
    S.px = o.px; S.pz = o.pz;
    if (o.py != null) S.py = o.py; else delete S.py;   // (S-084b: an optional field, as pitch is: only where there are decks)
    if (o.own) { S.facing = look.yaw; S.pitch = +look.pitch.toFixed(4); } else { S.facing = o.facing; S.pitch = 0; }
    const f = this.fight, fa = f && f.phase !== 'won' && o.own ? f.arena : null;   // (own: a dungeon's hall saves its entrance, as all of it does)
    if (fa && fa.outside) { S.px = fa.outside.x; S.pz = fa.outside.z; delete S.py; }
    const seat = this.travel && this.travel.seat;   // on a bench (S-080): Continue finds him standing in front of it
    if (seat) { S.px = seat.front.x; S.pz = seat.front.z; delete S.py; S.facing = seat.front.facing; S.pitch = this.view.mode === 'tp' ? BENCH_TP_PITCH : 0; }
    // beaten and sitting down (bosses.js updateSitting): his win counts already, should Pip go this second. Talk brings his handover
    if (f && f.boss && f.boss.sitting) S.bosses[f.boss.id] = true;
    // …and so does a rematch from the moment it is won, its gems with it (S-061b; fight.js onBossDefeated tells of them 2 s later)
    if (f && f.boss && f.boss.rematch && f.boss.bursting && !f.gems) f.gems = rematch.win(S, f.boss.id);
    // his page counts either with it (BOSS_DEFEATED, which counts a calm otherwise, may never come: bestiary-mod.js leaves this one out)
    if (f && f.boss && !f.counted && (f.boss.sitting || (f.boss.rematch && f.boss.bursting)) && bestKey(f.boss.id)) { f.counted = true; bump(S, f.boss.id); }
    return out();
  }
  /** the gems of a chest that still lie on the floor are Pip's (the save counts them as `owed` already): paid now, before the world they lie in goes (RealmManager.swap) */
  payOwed() {
    let n = 0;
    if (this.state !== 'play' || !this.S) return 0;
    for (const p of this.pickups) if (p.alive && p.owed) { n += p.value; p.remove(); }
    if (!n) return 0;
    this.S.coins += n;
    this.events.emit(EV.COLLECT, { kind: 'gem', value: n });   // the feed's "+<n> gems" line and the gem sound
    return n;
  }
  save(quiet) {
    if (this.state !== 'play' || !this.S || (this.realms && this.realms.saveHold)) return;
    if (this.cutscene && this.cutscene.whole) return;   // S-066: a scene that is all or nothing saves at its end (cutscenes.js startScene)
    if (this.quests) this.quests.starts();
    const ok = store.set(SAVE_KEY, this.saveData());
    if (ok && !quiet) this.ui.toast('✿ Saved');
    if (ok) this.events.emit(EV.SAVE, { quiet: !!quiet });
  }
  saveAndQuit() {
    this.save(true);
    this.leaving = true; // releases the pointer lock during the fade
    this.fadeOutIn(0.5, () => {
      this.resetEntities();
      this.ui.showHud(false);
      this.ui.setPrompt(null);
      this.showTitle();
    });
  }
  /** gameplay pitch at session start / respawn: level in FP, slightly down in TP (RULINGS default −6°) */
  /** the look pitch a spawn, a wake-up or a cut starts at: TP's default (S-050: the room camera's in an interior palette), FP level */
  defaultPitch() {
    if (this.view.mode !== 'tp') return 0;
    if (this.travel && this.travel.behind()) return BENCH_TP_PITCH;   // S-080: over the bench at Pip's back
    const P = this.world && this.world.palette;
    return ((P && P.interior ? TV.interior.pitch : TV.tpPitch) * Math.PI) / 180;
  }
  /** title screen (boot and Save & Quit) */
  showTitle() {
    this.state = 'title';
    this.ui.showTitle(this.hasSave(), (a) => (a === 'continue' ? this.continueGame() : this.newGame()));
    music('title');
    this.events.emit(EV.TITLE, {});
    this._call('onTitle');
  }

  // ------------------------------------------------------------------ transitions
  fadeIn(dur, then) { this.trans = { phase: 'in', t: 0, dur, then }; }
  fadeOutIn(dur, mid, then) { this.trans = { phase: 'out', t: 0, dur, mid, then }; }
  /** hold the screen black (a realm swap's work, realms/manager.js) until a fadeIn replaces it */
  fadeHold() { this.trans = { phase: 'hold', t: 0, dur: 0 }; this.ui.setFade(1); }
  updateTrans(dt) {
    const tr = this.trans;
    if (!tr) return;
    if (tr.phase === 'hold') { this.ui.setFade(1); return; }
    tr.t += dt;
    const k = clamp(tr.t / tr.dur, 0, 1);
    this.ui.setFade(tr.phase === 'out' ? Ease.inOutSine(k) : 1 - Ease.inOutSine(k));
    if (k >= 1) {
      if (tr.phase === 'out') { tr.mid && tr.mid(); tr.phase = 'in'; tr.t = 0; }
      else { this.trans = null; this.ui.setFade(0); tr.then && tr.then(); }
    }
  }

  // ------------------------------------------------------------------ queries used by entities
  // both lists (and their { x, z, r } records) are reused: valid until the next call, never kept by a caller
  dynamicColliders(pl) {
    const out = this._dyn || (this._dyn = []), pool = this._dynPool || (this._dynPool = []);
    out.length = 0;
    // a villager following Pip (Ribbit's parade) is not solid for him: he trails right behind, so Pip turning back in a
    // narrow spot would find the way out blocked (he also steps aside, npcs.js followUpdate)
    const high = this.world.highDecks;   // (S-084b: nor one on the ground under a stair Pip is up on)
    for (const n of this.npcs) if (!n.follow && !n.flight && !(high && Math.abs(n.pos.y - pl.pos.y) > 2)) out.push(rec(pool, out.length, n.pos.x, n.pos.z, n.berth));
    // r2 actors: the boss body stays solid while it dies (until it is gone), sized to keep the FP eye out of its mesh
    const fb = this.fight && this.fight.boss;
    if (fb && !fb.dead && fb.lift < 1) out.push(rec(pool, out.length, fb.pos.x, fb.pos.z, fb.colliderR ?? fb.r * 0.85));
    for (const id in this.bosses) { const b = this.bosses[id]; if ((b.state === 'sleep' || b.sat) && b !== fb) out.push(rec(pool, out.length, b.pos.x, b.pos.z, b.restR)); }
    return out;
  }
  enemyColliders(e) {
    const out = this._edyn || (this._edyn = []), pool = this._edynPool || (this._edynPool = []);
    out.length = 0;
    // a group (S-042 swarm) has no body at its centre: nothing bumps into it
    const ex = e.pos.x, ez = e.pos.z, en = this.enemies;
    for (let i = 0; i < en.length; i++) {
      const o = en[i];
      if (o !== e && o.alive && o.targetable !== false && !o.group) {
        const dx = o.pos.x - ex, dz = o.pos.z - ez;
        if (dx * dx + dz * dz < 4) out.push(rec(pool, out.length, o.pos.x, o.pos.z, o.r * 0.8));
      }
    }
    return out;
  }
  // ground surface queries live on the world (world-collide.js, WP3); these delegates keep the old Game API
  splatK(p) { return this.world.splatK(p.x, p.z); }
  dustColor(p) { return this.world.dustColor(p.x, p.z); }
  surfaceAt(p) { return this.sled && this.sled.onStrip(p.x, p.z) ? 'snow' : this.world.surfaceAt(p.x, p.z, p.y); }   // the sled run's packed snow (S-158a)
  get inControl() { return this.state === 'play' && !this.ui.dlg && !this.ui.shop && !this.ui.menu && !this.cutscene && !this.trans; }
  get skyScene() { return this.skyride?.flight || this.cloudbell?.concert; }
  get playing() { return this.inControl && !this.skyScene; }
  /** the hour (0..24) the world is drawn at: a scene's own (S-066), a realm's frozen one, or the clock's */
  get shownHour() { return (this.sceneTod ?? this.realmTod ?? this.S.tod) * 24; }

  // ------------------------------------------------------------------ frame update
  frame(dt, rawDt) {
    const input = this.input, ui = this.ui, view = this.view;
    this.time += dt;
    U.uTime.value = this.time;
    // look first: raw deltas → yaw/pitch before the steps (0 frames latency); drained whenever look isn't allowed
    view.lookAllowed = this.state === 'play' && (this.playing || !!ui.dlg) && this.player.state !== 'dizzy' && !ui.shop && !ui.menu && view.shotW <= 0.5 && !(this.fight && this.fight.phase === 'intro');
    view.assistPaused = !!(ui.shop || ui.menu); // the world is paused: scripted look assists (boss intro) wait for it
    view.applyLook(input, dt);
    if (this.state !== 'play') { input.takeWheel(); this.updateTrans(rawDt); this.trackModal(); return 0; }
    this.updateTrans(rawDt);
    // modal UI (input.modal: this frame began with one open, so the pad's edges for the per-frame toggles below come from
    // its menu layout, even when the press closes it)
    input.modal = !!(ui.dlg || ui.shop || ui.menu);
    if (ui.dlg) ui.updateDialogue(dt, input);
    else if (ui.shop) ui.updateShop(input);
    // r4: the press that closes a card is the card's (V or RB on the ending's "any button" also switched the view)
    else if (ui.menu) { ui.menuInput(input); if (!ui.menu) input.consumeAll(); }
    else if (!this.cutscene && !this.trans && this.player.state !== 'dizzy') this.gameplayInput(input);
    this.toolFrame(input, dt);   // a held tool's hold / release (tool-run.js)
    // view toggle (also during dialogue), TP shoulder swap and boom zoom
    const free = !ui.shop && !ui.menu && !this.skyScene;
    // (not while a scene runs: it has the camera, and gives back the view it found)
    if (free && !(this.cutscene && this.cutscene.type === 'scene') && input.framePressed('view')) view.toggleMode();
    if (free && input.framePressed('shoulder') && view.mode === 'tp') view.swapShoulder();
    const wh = input.takeWheel();
    if (wh && free) view.zoom(wh);
    this._call('frameInput', input, dt);
    this.debugKeys(input);
    this.trackModal();
    return 1;
  }
  clearPresses() { const p = this.presses; p.attack = p.dash = p.jump = false; }
  /** one intent per fixed step: world wish rotated by this frame's frozen look basis + press edges (arch §7.1), then
   *  the modules' intent(it, canAct) hook may adjust it (lock-on: bodyYaw = target bearing and faceYaw for swings,
   *  WP1/WP4; sprint toggle: WP3). bodyYaw starts null every step: a module holds it by setting it each step */
  buildIntent(canAct) {
    const it = this.intent, v = this.view, input = this.input, p = this.presses;
    const a = canAct ? input.axis() : NO_AXIS, f = v.forward(), r = v.right();
    it.mx = r.x * a.x + f.x * a.y; it.mz = r.z * a.x + f.z * a.y; it.ml = a.l;
    it.lookYaw = v.lookYaw; it.lookPitch = v.lookPitch; it.mode = v.mode; it.bodyShown = v.bodyOut;
    it.attack = p.attack; it.dash = p.dash; it.jump = p.jump;
    it.jumpHeld = input.held('jump'); it.sprint = input.held('sprint');
    // TP: attacks snap the body to the crosshair aim and swing along it
    it.faceYaw = v.mode === 'tp' ? v.aimYaw : null; it.facePitch = v.mode === 'tp' ? v.aimPitch : null;
    it.bodyYaw = null;
    this._call('intent', it, canAct);
    return it;
  }

  // ------------------------------------------------------------------ fixed step (hit-stop freezes are the clock's job)
  step(dt) {
    if (this.state !== 'play') return;
    const S = this.S;
    const pl = this.player;
    const replaying = !!(this.cutscene && this.cutscene.type === 'scene' && this.cutscene.run.replay);
    const canAct = this.playing && pl.state !== 'dizzy' && !(this.fight && this.fight.phase === 'intro');
    const worldRuns = !this.ui.menu && !this.ui.shop && !(this.realms && this.realms.crossing);
    if (!worldRuns) return;
    if (this.cloudbell?.concert) {
      S.playTime += dt;
      this.cloudbell.step(dt);
      return;
    }
    // Nori borrows Pip's render rig. Keep his ground position, quests and
    // actors exactly as they were until he returns to the village.
    if (this.skyride?.flight) {
      S.playTime += dt;
      this.skyride.step(dt);
      return;
    }
    this._call('beforeStep', dt);
    this.syncPost();
    if (!this.cutscene && !this.todFrozen && this.realmTod === null) {   // todFrozen: G.debug.freezeTime; realmTod: frozen-time realm
      const h0 = S.tod * 24;
      S.tod = (S.tod + dt / CFG.dayLength) % 1;
      rollDay(S, h0, S.tod * 24);              // S.flags['clock.day'] +1 at each 05:00 (sky-home.js)
    }
    if (!replaying) {
      S.playTime += dt;
      pl.update(dt, this.buildIntent(canAct), canAct);
      this.clearPresses(); // delivered to the first step after the press
      if (pl.state === 'dizzy') this.updateDizzy(dt);
      if (pl.attackActive && !this.ui.dlg) this.resolveSword(dt); // talking pauses the world: no free hits on it
    } else {
      settle(pl);
      this.clearPresses();
    }
    this.redFlash = Math.max(0, this.redFlash - dt * 2.2);
    this.whiteFlash = Math.max(0, this.whiteFlash - dt * 2.5);
    // entities (G.debug.freezeAI: enemies hold still, only their timers run)
    const talking = !!this.ui.dlg || replaying;
    if (!talking) {
      for (const e of this.enemies) if (e.alive) { if (this.aiFrozen) frozenTick(e, dt); else e.update(dt); }
      for (const e of this.enemies) if (!e.alive && !e.removed) this.killEnemy(e);
      dropRemoved(this.enemies);   // in place: no new array per step
      for (const p of this.projectiles) if (p.alive) p.update(dt);
      keepAlive(this.projectiles);
      for (const p of this.pickups) if (p.alive) p.update(dt);
      keepAlive(this.pickups);
      this.updateFight(dt);
    } else {
      // talking / replay pauses these actors: settle their interpolation so they don't shimmer between prev and pos
      for (const e of this.enemies) settle(e);
      for (const p of this.projectiles) settle(p);
      for (const p of this.pickups) settle(p);
      for (const id in this.bosses) settle(this.bosses[id]);
    }
    if (!this.cutscene && !this.ui.dlg && (this.folkT = (this.folkT || 0) - dt) <= 0) { this.folkT = 0.25; this.syncFolk(); }
    for (const n of this.npcs) n.update(dt);
    this.tickErrands();   // parade lanterns Pip walks past with Ribbit close behind (interact.js)
    if (this.cutscene) this.updateCutscene(dt);
    else this.pumpScenes(dt);   // a queued scene starts once the world is calm (cutscenes.js SceneMixin)
    if (!replaying) {
      this.updateSpawning(dt);
      this.updateRegrowth(dt);
      this.updateRegion(dt);
      this.autosaveT += dt;
      if (this.autosaveT > CFG.autosave && this.playing && !this.fight) { this.autosaveT = 0; this.save(true); }
    }
    this.updateAmbient(dt);
    this._call('afterStep', dt);
  }
  addEnemy(e) { this.enemies.push(e); }
  spawnProjectile(kind, x, y, z, ang, speed, o) { this.projectiles.push(new Projectile(kind, x, y, z, ang, speed, o)); }

  // ------------------------------------------------------------------ region / music
  /** the world's region table (S-027: W.regions; home's is data.js REGIONS itself) */
  get regions() { return (this.world && this.world.regions) || []; }
  /** the S.visited key for region index r of the current world: home's bare index as shipped, else '<realm>:<regionId>'
   *  (save v8 accepts both) → null for an index the table lacks */
  visitKey(r) {
    const W = this.world, R = this.regions[r];
    if (!R) return null;
    return !W.realm || W.realm === HOME_REALM ? r : W.realm + ':' + R.id;
  }
  updateRegion(dt) {
    this.regionCheckT -= dt;
    if (this.regionCheckT > 0) return;
    this.regionCheckT = 0.25;
    const pl = this.player;
    const r = this.world.regionAt(pl.pos.x, pl.pos.z);
    if (r !== this.curRegion) {
      if (r !== this.pendRegion) { this.pendRegion = r; this.pendT = 0; }
      this.pendT += 0.25;
      if (this.pendT >= 0.75 || this.curRegion === -1) {
        const first = this.curRegion === -1;
        this.curRegion = r;
        const R = this.regions[r], key = this.visitKey(r);
        if (!R) return;
        const seen = !!this.S.visited[key];
        // regionCard: the realm was just entered. S-050: a region with card false (a dungeon room) shows none
        if (R.card !== false && (!first || !seen || this.regionCard)) this.ui.showBanner(R.name, R.sub);
        this.regionCard = false;
        this.S.visited[key] = true;
        this.updateMusic();
        this.events.emit(EV.REGION, { id: R.id, first: !seen, session: first });
      }
    }
  }
  /** S-085: the land Pip is in is dim (art-audio.md 5.5): what its REALMS row says lights it again (`lit`, a js/cond.js condition) does
   *  not hold yet. false on home and in every realm without one */
  get landDim() { const R = this.world && this.world.R; return !!(R && R.lit && this.S && !condTest(this.S, R.lit)); }
  updateMusic(force) {
    // S-010: the village theme gains a layer per Starseed placed (0-3), 3 for good after the bloom; set first, so the
    // level is right whichever track plays next (tracks without `layers` ignore it)
    // S-085: a land that can be dim (REALMS `lit`) plays its track's signature voice (layer 1) only once it is lit
    if (this.S) musicLayer(this.world.R && this.world.R.lit ? (this.landDim ? 0 : 1) : this.S.ending ? 3 : progress.placed(this.S));
    if (this.fight && this.fight.phase !== 'won') return;
    if (this.realms && this.realms.crossing) { music('sailing'); return; }   // S-081: aboard the Dandelion
    if (this.wennaTalks) { music('wenna'); return; }   // S-065: hers while she speaks (js/wenna-mod.js), wherever that is
    // S-028: the region's own track (W.regions, S-027; a realm registers its tracks at load), else the realm palette's,
    // else the village theme. The bloomed village plays the ending theme (home only)
    const W = this.world, home = !W.realm || W.realm === HOME_REALM;
    const R = this.regions[this.curRegion < 0 ? W.regionAt(this.player.pos.x, this.player.pos.z) : this.curRegion];
    if (home && this.S && this.S.ending && R && R.id === 'village') { music('ending'); return; }
    music((R && R.music) || (W.palette && W.palette.music) || 'village');
  }

  // ------------------------------------------------------------------ render-side update
  render(alpha, dt) {
    if (this.state !== 'play') return;
    const t = this.time;
    const pl = this.player;
    pl.render(alpha, dt, t);
    for (const e of this.enemies) e.render(alpha, t);
    for (const n of this.npcs) n.render(alpha, t);
    for (const id in this.bosses) this.bosses[id].render(alpha, t);
    for (const p of this.projectiles) p.render(alpha, t);
    for (const p of this.pickups) p.render(alpha, t);
    if (!this.clock.hold) this.scenery.update(dt);
    this.animateSeeds(t);
    if (!this.clock.hold && !this.ui.dlg) { this.tickErrandFx(dt); this.tickSecretFx(dt); }
    // blob shadows: each actor's blob(out) says where and how big (or null); Pip's own only while the camera is out of
    // his head, never under the FP eye
    const B = this.blobs, o = _blob;
    B.begin();
    if (!this.skyride?.flight && this.view.bodyOut && pl.blob(o)) B.add(o.x, o.y, o.z, o.r);
    for (const e of this.enemies) if (e.blob(o)) B.add(o.x, o.y, o.z, o.r);
    for (const n of this.npcs) if (n.blob(o)) B.add(o.x, o.y, o.z, o.r);
    for (const id in this.bosses) if (this.bosses[id].blob(o)) B.add(o.x, o.y, o.z, o.r);
    for (const p of this.projectiles) if (p.blob(o)) B.add(o.x, o.y, o.z, o.r);
    for (const p of this.pickups) if (p.blob(o)) B.add(o.x, o.y, o.z, o.r);
    // Seated Clover shells share the existing soft ground shadows.
    for (const s of this.scenery.shells.values()) if (s.seated && s.group.visible) B.add(s.data.x, s.data.y, s.data.z, 0.36);
    B.end();
    this._call('beforeCamera', alpha, dt);
    // camera: eye / TP boom / shot blend, FOV, layers, occluder uniforms (the view owns all of it)
    this.view.update(alpha, dt);
    // sky & lights
    const h = this.shownHour;
    this.sky.update(h, pl.root.position, this.camera, this.world.lamps, dt, t, this.view.shadowFocus());
    this.sky.updateMote(this.S, h, this.clock.hold || this.ui.menu || this.ui.shop ? 0 : dt);   // S-011b: holds with the world
    // WP8: the water's light / reflections / glints moved to the wp8-atmo module (afterCamera)
    U.uPip.value.copy(pl.root.position);
    this.frustum.setFromProjectionMatrix(_m.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    this._call('afterCamera', alpha, dt);
    // crosshair target (WP4), then the HUD frame: prompt, hearts, floaters, minimap, vignette, flash, boss bar (ui.js, WP6)
    this.target = this.findTarget();
    this.ui.frame(this, dt);
    // the ?debug=1 readout (#debug) at 4 Hz: a text write per frame relaid the overlay 60 times a second. It writes at
    // once when the readout turns on; dt adds up in between (the gizmo rebuild timer inside counts the same seconds)
    if (G.debugOn) {
      this._dbgDt = (this._dbgDt || 0) + dt;
      const now = performance.now();
      if (!this._dbgWas || now - (this._dbgAt || 0) >= 250) { this._dbgAt = now; this.updateDebug(this._dbgDt); this._dbgDt = 0; }
    }
    this._dbgWas = !!G.debugOn;
  }
}

Object.assign(Game.prototype, CombatMixin, TargetingMixin, InteractMixin, FightMixin, CutsceneMixin, SceneMixin, ToolMixin, AmbientMixin, SpawnMixin, DebugMixin);

const _m = new THREE.Matrix4();
const _blob = { x: 0, y: 0, z: 0, r: 0 };
const _ball = new THREE.Sphere(new THREE.Vector3(), 0.8);
/** the pooled collider record i of pool, set to (x, z, r) */
function rec(pool, i, x, z, r) {
  let o = pool[i];
  if (!o) pool[i] = o = { x: 0, z: 0, r: 0 };
  o.x = x; o.z = z; o.r = r;
  return o;
}
/** in-place compaction: drop the removed actors (order kept) */
export function dropRemoved(a) {
  let j = 0;
  for (let i = 0; i < a.length; i++) { const o = a[i]; if (!o.removed) a[j++] = o; }
  a.length = j;
  return a;
}
/** in-place compaction: keep the live actors (order kept) */
export function keepAlive(a) {
  let j = 0;
  for (let i = 0; i < a.length; i++) { const o = a[i]; if (o.alive) a[j++] = o; }
  a.length = j;
  return a;
}
/** an actor the step skipped renders at its sim pose for any alpha */
function settle(o) { if (o.prev) o.prev.copy(o.pos); if (o.prevFacing !== undefined) o.prevFacing = o.facing; }
