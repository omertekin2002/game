// The realm swap (S-021, docs/roadmap/bible/systems.md#realm-swap): RealmManager (game.realms, G.realms) takes Pip from
// the realm he is in to another one in the page, with no reload: fade out, the loading card, save, tear down (or keep
// as the resident parent), generate (or reuse the resident parent), build, place Pip, fade in. Every portal, boat trip,
// dungeon and memory goes through enter(). Portals (S-026, js/portals.js) reach it too: a `use` portal through Use
// (interact.js usePortal), a walk-in one through stepPortals each fixed step; seePortals reports first sight.
//
// Resident parent: entering a realm whose `parent` is the realm Pip leaves (or, S-054, an interior by a door) keeps that
// one: its terrain group, water mesh and Scenery root leave the scene (kept, not freed: so no traversal of the scene, from the WP7 culler and light scans
// to the atmosphere's water lookup and the warm-ups, ever sees them) and its World stays in this.resident. Going back
// reuses them with no generation. What binds to the world (S-020: game.setWorld → rebuildWorldState and each module's
// onWorld) is built again on return, except the two costly parts, which keep the resident's build: WP9's world dressing
// (world-mod.js stashBuild: the crown, landmarks, signs, lamp pools…) and the villagers (W.keptNpcs); the map card stays
// on the World (W.mapCanvas) and the Great Tree's collider fit is not redone for the same tree. At most two realms are
// resident: the active one and its parent; entering any other realm frees the old resident.
//
// Realm assets (S-029): a realm's tagged manifest entries (its PWA bundle, assets/realms/<id>/) load before the swap
// (Assets.loadRealm, under the loading card) and the service worker is asked to cache the bundle (js/pwa.js
// requestBundle) when one of its portals is first seen (EV.PORTAL_SEEN; a land across the sea: on its jetty, js/land-ahead.js) and at entry at the latest. They stay loaded
// while the realm is active or is the parent or child of the active one (keepAssets): back home from the sandbox keeps
// the sandbox's art, a third realm entering frees it (Assets.unloadRealm). That is wider than the World residency above,
// which keeps only the parent.
//
// Sailing (S-081, how 'sail', js/sail-mod.js): the same swap under the sailing card (ui `load_sailing`), which stays CROSSING.min s at least
// with its tip and the track `sailing`. this.crossing is true from the card's first frame to its last: the world holds (js/game.js step),
// so nothing walks up to Pip and no banner runs out behind it. The land's `travel['chart:<id>']` is in the arrival's own save.
//
// S-087b: the World of a land sailed to is made by the world worker (js/world-ask.js askLand, asked for as the fade begins) while the card is up; the swap takes
// it as it is, or makes it here when there is no worker or none within LAND_WAIT.
//
// Timing (this.last): ms is the swap's own work (save, teardown, generation, build, setWorld, warm-up, placement), not the
// fades nor the frame the loading card waits for; genMs the generation (0 for a resident parent; of a World from the worker, what taking it in cost the page: `off` true); buildMs the build,
// setWorld (every module's onWorld) and the warm-up. A crossing adds card, how long it was up, and waited, how long after asking for it the World's worker answered or was given up.
import { G, addTrack, addAmbience, musicAhead } from '../core.js';
import { EV } from '../events.js';
import { Assets } from '../assets.js';
import { attachPost } from '../world-post.js';
import { buildWorldView } from '../world-view.js';
import { installLandModels } from '../props.js';
import { REALMS, generateRealm } from './index.js';
import { askLand } from '../world-ask.js';
import { walkableNear, standable, bootRealm, savedRealm, cardOf } from './place.js';
import { portalState, portalDest, WALK_HOLD, SEEN_R } from '../portals.js';
import { requestBundle } from '../pwa.js';
import { dstate } from '../dungeon-puzzle.js';
import { t as text } from '../text/index.js';

const FADE = 0.35;   // s, the fade out and the fade in
const now = () => performance.now();
/** how long the loading card waits for its own painting (ms) */
const CARD_WAIT = 300;
/** the sailing card (S-081): how long it stays at least (s); with nothing slow behind it it is gone by `max` (systems.md#realm-swap). What the land's
 *  files and generation take is never cut short. `rise`: the page stays free this long, for the card to come up whole; `ahead`: then so much of the tune is
 *  handed over, before the page is busy; `ready` (S-087b): until then at most the swap waits for what is still being made ready for the land, time the card stays up in any case */
export const CROSSING = { min: 4, max: 6, rise: 0.4, ahead: 6, ready: 2 };
/** S-087b: how long a crossing waits for the land's World from the world worker, from the first of the fade (ms): then the page makes it itself */
export const LAND_WAIT = 5000;
/** one rendering opportunity: the loading card is on screen before the work starts */
const paint = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const modOf = (game, name) => (game.modules || []).find((m) => m && m.name === name) || null;
/** S-062: the bundles realm `id`'s art is in (its REALMS entry's `bundle`: another realm's when it shares that one's walls, as the
 *  Nook does Under the Roots', or a list, S-093: an isle's Hollow has its land's rock and Under the Roots' walls), else its own */
export const bundlesOf = (id) => [].concat((Object.hasOwn(REALMS, id) && REALMS[id].bundle) || id);
/** whose loading card a swap to realm `id` shows (js/ui.js showRealmCard, cardArt) */
const cardFor = (id, how) => cardOf(id, REALMS, (k) => !!Assets.entry('ui', 'load_' + k), how);
const realmOf = (W) => (W && W.realm) || 'home';
const _pt = { x: 0, y: 0, z: 0 };
/** realm ids whose tracks and beds are registered this page (once per page) */
const sounded = new Set();
/** S-028: realm R's own music and ambience (`tracks { name: def }`, `beds { name: bed }`) go to G.audio before its
 *  first build, so js/audio.js never grows by a land's music; a bad one is refused by G.audio with a warning (the
 *  region's track then stays whatever played). Every way into a realm runs this: enter(), a portal, Continue, ?realm= */
export function registerRealmAudio(R) {
  if (!R || sounded.has(R.id)) return;
  sounded.add(R.id);
  for (const [name, def] of Object.entries(R.tracks || {})) addTrack(name, def);
  for (const [name, bed] of Object.entries(R.beds || {})) addAmbience(name, bed);
}

export class RealmManager {
  /** 'swap' (the in-page swap) or 'reload' (debug loads only: enter() reloads the page with ?realm=<id> instead) */
  static mode = 'swap';

  constructor(game) {
    this.game = game;
    this.resident = null;        // the kept parent World, or null
    this.residentParts = null;   // its { terrain, water, scenery }, out of the scene
    this.lastSpawn = null;       // the spawn Pip last arrived at in the active realm (the save's S.realm.spawn)
    this.last = null;            // { id, prev, ms, genMs, buildMs } of the last swap
    this.busy = false;
    this.crossing = false;       // S-081: the sailing card is up
    this.saveHold = false;       // true while Continue / ?realm= is still on home before its swap places Pip
    this.boot = G.debugAllowed ? bootRealm(location.search, REALMS) : null;   // ?realm=<id>&spawn=<id>, taken once
    this.lastPortal = null;      // the portal record Pip last went through (S-026)
    this.sinceArrive = Infinity; // s of fixed steps since Pip last arrived in a realm (the walk-in hold-off)
    this.seen = new Set();       // portal ids already reported by EV.PORTAL_SEEN this page session
    this.seeT = 0;
    // S-029: a portal first seen asks the service worker for its bundle (the portal's `bundle`, else its target realm)
    if (game.events) game.events.on(EV.PORTAL_SEEN, (e) => { const b = e && (e.bundle || e.realm); if (b && b !== 'home') bundlesOf(b).forEach((q) => requestBundle(q)); });
  }
  /** the active realm's id */
  get id() { return realmOf(this.game.world); }

  /** why a swap cannot start now (a fight or a boss intro, a cutscene or scene, a modal, a fade, a beat still pending
   *  (game.later: a chest's lid beat grants its reward after 0.42 s) or Pip held (frozen, an item held up), Pip airborne
   *  or dizzy), or null */
  refuse() {
    const g = this.game, ui = g.ui;
    if (this.busy) return 'busy';
    if (g.state !== 'play') return 'not playing';
    if (g.skyScene) return 'in flight';
    if (g.fight) return g.fight.phase === 'intro' ? 'boss intro' : 'fight';
    if (g.cutscene) return 'cutscene';
    if (ui.dlg || ui.shop || ui.menu) return 'modal';
    if (g.trans) return 'fade';
    if ((g._later && g._later.length) || g.player.frozen || g.heldItem) return 'beat';
    if (g.player.state === 'dizzy') return 'dizzy';
    if (!g.player.grounded) return 'airborne';
    return null;
  }

  /** take Pip to realm `id` at spawn `spawnId` (default: the realm's arrive) → Promise of { ok: true, ...this.last } once
   *  the fade in is done, or { ok: false, why } at once when the swap cannot start (refuse(), an unknown realm) */
  enter(id, spawnId = null, how = 'debug', o = {}) {
    const R = Object.hasOwn(REALMS, id) ? REALMS[id] : null;
    if (!R) return Promise.resolve({ ok: false, why: 'unknown realm ' + id });
    const why = this.refuse();
    if (why) return Promise.resolve({ ok: false, why });
    spawnId = spawnId || R.arrive;
    if (RealmManager.mode === 'reload' && G.debugAllowed) {
      const q = new URLSearchParams(location.search);
      q.set('realm', id); q.set('spawn', spawnId);
      this.game.save(true);
      location.search = '?' + q.toString();
      return Promise.resolve({ ok: true, reload: true, id });
    }
    const g = this.game;
    this.busy = true;
    if (how === 'sail' && id !== 'home') o = { ...o, land: askLand(id, LAND_WAIT), asked: now() };   // (a land has no resident parent: its World is always made)
    if (g.ui.cardArt) g.ui.cardArt(cardFor(id, how));   // (its loading card's painting: under way before the rest of its files ask for the line)
    g.player.frozen = true;          // 1: input lock (the fade also stops gameplay input: game.playing)
    g.player.vel.set(0, 0);
    return new Promise((resolve) => {
      g.fadeOutIn(FADE, () => { this.run(id, spawnId, how, o).then(resolve, (e) => resolve(this.failed(e))); });
    });
  }

  /** a session just started at home (game.startSession under its opening fade): enter the realm ?realm= asks for (once
   *  per page load, debug only), else the realm the save is in (continue), still under that fade; the session's own fade
   *  in (and its intro) runs once Pip is there → Promise of the swap's result, or null when Pip stays home */
  afterSession(isNew) {
    const g = this.game;
    let want = null;
    if (this.boot) { want = { id: this.boot.id, spawn: this.boot.spawn, at: null, how: 'boot' }; this.boot = null; }
    else if (!isNew) { const s = savedRealm(g.S, REALMS, G.debugAllowed); if (s) want = { ...s, how: 'continue' }; }
    if (!want || want.id === this.id) return null;
    const tr = g.trans;
    this.busy = true;
    this.saveHold = true;        // hold beforeunload / visibilitychange saves until swap() places Pip in want.id
    g.player.frozen = true;
    return this.run(want.id, want.spawn || REALMS[want.id].arrive, want.how, { at: want.at, save: false, resume: tr })
      .catch((e) => this.failed(e));
  }

  /** back home at once, with no fade, save or event (the title's New Game / Continue: the session starts at home; the
   *  in-page tests' prepare). Home's actors come back only in play (at the title, startSession spawns them) */
  homeNow() {
    this.saveHold = false;
    if (this.id === 'home' && !this.resident) return;
    if (this.id !== 'home') this.swap('home', 'tree', { save: false });
    else this.disposeResident();
  }

  // ------------------------------------------------------------------ the steps
  /** steps 2-9 under a fade that is already black: the card, the swap, the fade in. o.resume: the session's opening fade
   *  to run instead of the 0.35 s one (its `then`, the session intro, runs after the arrival) */
  async run(id, spawnId, how, o) {
    const g = this.game, R = REALMS[id], prev = this.id, sea = how === 'sail', art = cardFor(id, how);
    g.fadeHold();
    g.ui.showRealmCard(R.name, art, sea ? text(o.tip || 'home.tip.sailing') : '');   // 2: the loading card, its own painting on it (S-062: it waits a moment for one not fetched yet)
    const up = now();
    if (sea) { this.crossing = true; g.updateMusic(); }
    g.ui.notices.hideBanner();        // (the name of the place he leaves stays behind)
    await Promise.race([g.ui.cardArt(art), new Promise((ok) => setTimeout(ok, CARD_WAIT))]);
    await paint();
    if (sea) await new Promise((ok) => setTimeout(ok, CROSSING.rise * 1000));
    // 5 (ahead of the teardown, so the world is never half gone while the network works): the realm's bundle (S-029):
    // the service worker caches it for offline play (not awaited: the assets load from the network or the cache anyway)
    if (id !== 'home') bundlesOf(id).forEach((q) => requestBundle(q));
    try { await Promise.all(bundlesOf(id).map((q) => Assets.loadRealm(q))); } catch (e) { if (G.debugOn) console.warn('[Starseed] realm assets ' + id, e); }   // missing keys fall back
    installLandModels(Assets.gltf, id);   // S-084a: the painted models of the land's own props, before its scene is built
    const world = o.land ? await o.land.done : null, waited = o.land ? now() - o.asked : 0;
    if (sea && g.sail) await g.sail.ahead.finish(id, up + CROSSING.ready * 1000);   // S-087b: he was quicker than the warm-up at the jetty
    if (sea) musicAhead(CROSSING.ahead);
    const r = this.swap(id, spawnId, sea ? { ...o, world, travel: 'chart:' + id } : o);   // 3, 4, 6, 7, 8
    this.saveHold = false;
    if (sea) {
      const left = CROSSING.min * 1000 - (now() - up);
      if (left > 0) await new Promise((ok) => setTimeout(ok, left));
      this.crossing = false;
      r.card = +(now() - up).toFixed(0); r.waited = +waited.toFixed(0);
      g.updateMusic();
    }
    g.ui.hideRealmCard();
    this.arrivalCard(R);
    const done = () => {
      this.busy = false;
      g.player.frozen = false;
      this.sinceArrive = 0;
      g.events.emit(EV.REALM, { id, prev, spawn: this.lastSpawn, how });
      this.nextCards();
      if (G.debugOn) console.log(`[Starseed] realm ${id} in ${r.ms.toFixed(0)} ms (generate ${r.genMs.toFixed(0)}, build ${r.buildMs.toFixed(0)})`);
    };
    const res = { ok: true, ...this.last };
    if (o.resume) {
      const tr = o.resume, then = tr.then;
      tr.phase = 'in'; tr.t = 0;
      tr.then = () => { done(); if (then) then(); };
      g.trans = tr;
      return res;
    }
    await new Promise((r2) => g.fadeIn(FADE, r2));   // 9
    done();
    return res;
  }

  /** S-062: the loading cards of the realms the portals here lead to, fetched ahead of the first Use */
  nextCards() {
    const g = this.game, W = g.world;
    if (!g.S || !g.ui.cardArt) return;
    const ctx = g.talkCtx ? g.talkCtx() : {};
    for (const p of W.portals || []) if ((p.how === 'sail' || (p.to && p.to.realm !== this.id)) && portalState(p, g.S, ctx) === 'open') g.ui.cardArt(cardFor(p.to && p.to.realm, p.how));
  }

  /** the synchronous middle (steps 3, 4, 6, 7, 8) → this.last. o: { save (default true), at: { x, z, facing, pitch, y }
   *  (Continue: Pip's saved spot, used when standable), world: realm id's World, made by the world worker (S-087b), actors (default true: the realm's bosses, home's seeds), travel: a key of S.travel he has from here on (S-081), from:
   *  { realm, spawn } (the door Pip came in by, usePortal) } */
  swap(id, spawnId, o = {}) {
    const g = this.game, R = REALMS[id], prevW = g.world, prev = realmOf(prevW);
    const t0 = now();
    registerRealmAudio(R);                                      // its tracks and beds, before the region plays one
    if (o.save !== false) { g.payOwed(); g.save(true); }        // 3: the realm Pip leaves, his spot there (a chest's gems he left on its floor are his)
    // 4: teardown, unless the realm left is the new one's parent (then it is kept, out of the scene)
    g.resetEntities();
    for (const P of [g.fx.norm, g.fx.add]) { P.free.push(...P.list); P.list.length = 0; }   // S-054: its motes, petals and fireflies stay behind
    const parts = { terrain: g.terrain, water: g.water, scenery: g.scenery };
    const back = !!(this.resident && realmOf(this.resident) === id);
    prevW.regrowList = g.regrow;                                // its props cut now regrow when it is active again
    g.regrow = [];
    const keep = prev !== id && (R.parent === prev || !!(o.from && o.from.realm === prev));   // the realm left waits as the resident parent
    if (keep) {
      this.disposeResident();
      this.detach(parts);
      this.resident = prevW; this.residentParts = parts;
    } else {
      disposeParts(parts);
      prevW.regrowList = null;
      if (this.resident && !back && realmOf(this.resident) !== R.parent) this.disposeResident();
    }
    this.keepAssets(id, prev, keep);                            // (S-029) the realm assets leaving go before the new view is built
    // 6: the resident parent again, or a new World (home again from its seed, with its post-pass solids)
    const tGen = now();
    let W, built = null;
    if (back) {
      W = this.resident; built = this.residentParts;
      this.resident = this.residentParts = null;
      this.attach(built);
    } else {
      // (attachPost returns the colliders it added, not the World: it is generated, then its post-pass solids attached)
      W = id === 'home' ? generateRealm('home', { seed: g.homeSeed }) : o.world || generateRealm(id);
      attachPost(W);
      // S-054: an interior entered by a door: its way out leads back there
      const out = o.from && W.portals.find((q) => q.door === true && q.id === id + ':exit');
      if (out) { out.to = { ...o.from }; out.name = REALMS[prev].name; out.bundle = prev; }
    }
    const took = !back && o.world ? o.world._took : 0, genMs = back ? 0 : now() - tGen + took;
    // 7: build (or show) the view, hand it to the game and the modules, warm up what is new
    const tBuild = now();
    if (!built) built = buildWorldView(W, g.scene);
    g.regrow = W.regrowList || [];
    W.regrowList = null;
    const tWorld = now();
    g.setWorld(W, built);
    const worldMs = now() - tWorld;
    g.realmTod = typeof R.tod === 'number' ? R.tod : null;   // a frozen time of day renders at it and holds S.tod (realm-tod)
    if (o.actors !== false && g.state === 'play') g.spawnWorldActors();   // its bosses (by their defs' anchors) and home's seeds
    const tWarm = now();
    this.warm(back ? null : built);
    const warmMs = now() - tWarm;
    const buildMs = now() - tBuild;
    // 8: Pip at the spawn, on walkable ground, facing the spawn's way (Continue: his saved spot when it still is, on the floor he was on)
    const hasSpawn = !!(W.spawns && Object.hasOwn(W.spawns, spawnId));
    const sp = hasSpawn ? W.spawns[spawnId] : W.spawn;
    this.lastSpawn = hasSpawn ? spawnId : R.arrive;
    const at = o.at && standable(W, o.at.x, o.at.z, o.at.y ?? null) && !(W.inArena && W.inArena(o.at.x, o.at.z, 1)) ? o.at : null;
    const p = at || walkableNear(W, sp.x, sp.z, 6) || sp;
    const facing = at && at.facing != null ? at.facing : sp.facing ?? Math.PI;
    const pitch = at && at.pitch != null ? Math.max(-0.6, Math.min(0.6, at.pitch)) : sp.pitch ?? g.defaultPitch();
    g.player.place(p.x, p.z, facing, at ? at.y : null);
    g.stepAside();                                              // (somebody may live on that spot at this hour)
    g.view.setLook(facing, pitch);
    g.view.setLookLimit(null);
    g.view.snap();
    g.clock.resetPhase();
    g.curRegion = -1; g.pendRegion = -1;
    if (o.travel && g.S) g.S.travel[o.travel] = true;
    if (o.save !== false) g.save(true);                         // the bible's autosave: the save is in the new realm now
    this.last = { id, prev, ms: +(now() - t0 + took).toFixed(1), off: !!took, genMs: +genMs.toFixed(1), buildMs: +buildMs.toFixed(1), worldMs: +worldMs.toFixed(1), warmMs: +warmMs.toFixed(1) };
    return this.last;
  }

  // ------------------------------------------------------------------ portals (S-026)
  /** take Pip through portal p (open: portalState): to its destination (a debug force's included), how 'portal', or 'door'
   *  through a door (S-054). A door into an interior: the realm Pip leaves waits outside (o.from: kept resident whichever
   *  realm it is) and the interior's way out leads back to this door's `back` spawn */
  usePortal(p) {
    const to = portalDest(p), R = REALMS[to.realm];
    this.lastPortal = p;
    const from = p.door != null && p.back && R && R.kind === 'interior' && REALMS[this.id].kind !== 'interior' ? { realm: this.id, spawn: p.back } : null;
    const id = this.id, idle = !this.busy, r = this.enter(to.realm, to.spawn, p.door != null ? 'door' : 'portal', from ? { from } : {});
    // S-059: a dungeon's way out that finishes it (`done`), once the swap has begun (a refused one leaves nothing), before its save
    if (p.done && idle && this.busy) dstate(this.game.S, id, true).done = true;
    return r;
  }
  /** each fixed step (js/portals-mod.js afterStep): a walk-in portal (how 'walk' / 'climb') takes Pip through when he
   *  stands grounded inside its radius, it is open, WALK_HOLD s have passed since he arrived and a swap may start now
   *  (refuse(): a refused swap just waits for a later step, with no toast) */
  stepPortals(dt) {
    this.sinceArrive += dt;
    const g = this.game, W = g.world, pl = g.player;
    if (this.busy || this.sinceArrive < WALK_HOLD || !g.S || !W || !W.portals || !W.portals.length || !pl.grounded) return null;
    let ctx = null;
    for (const p of W.portals) {
      if ((p.how !== 'walk' && p.how !== 'climb') || Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z) > p.r) continue;
      if (portalState(p, g.S, ctx || (ctx = g.talkCtx())) !== 'open' || this.refuse()) continue;
      return this.usePortal(p);
    }
    return null;
  }
  /** each frame after the camera (js/portals-mod.js afterCamera): the first time an open portal is within SEEN_R m of Pip
   *  and its point 1 m up is inside the view frustum (game.frustum, set from this frame's camera), EV.PORTAL_SEEN { id,
   *  bundle, realm } (its target realm; the constructor turns it into a bundle cache request, S-029). Checked 4 times a
   *  second */
  seePortals(dt) {
    const g = this.game, W = g.world;
    if ((this.seeT -= dt) > 0 || this.busy || g.state !== 'play' || !g.S || !W || !W.portals || !W.portals.length) return;
    this.seeT = 0.25;
    const pl = g.player.pos;
    let ctx = null;
    for (const p of W.portals) {
      if (p.how === 'sail' || this.seen.has(p.id) || Math.hypot(p.x - pl.x, p.z - pl.z) > SEEN_R) continue;
      if (portalState(p, g.S, ctx || (ctx = g.talkCtx())) !== 'open') continue;
      _pt.x = p.x; _pt.y = (p.y ?? W.ground(p.x, p.z)) + 1; _pt.z = p.z;
      if (!g.frustum || !g.frustum.containsPoint(_pt)) continue;
      this.seen.add(p.id);
      g.events.emit(EV.PORTAL_SEEN, { id: p.id, bundle: p.bundle ?? null, realm: portalDest(p).realm });
    }
  }

  /** S-029: after a swap from `prev` to `id`, the bundles that stay loaded are `id`'s (bundlesOf) and, when one is the
   *  other's parent, `prev`'s; every other loaded realm's assets are disposed (Assets.unloadRealm) */
  keepAssets(id, prev, kept = false) {
    const R = REALMS[id], P = Object.hasOwn(REALMS, prev) ? REALMS[prev] : null, keep = new Set(bundlesOf(id));
    if (prev !== id && (kept || R.parent === prev || (P && P.parent === id))) for (const q of bundlesOf(prev)) keep.add(q);
    for (const r of [...Assets.realms]) if (!keep.has(r)) Assets.unloadRealm(r);
  }

  /** the arrival region's name card: the region under Pip from the world's own region table (S-027; game.updateRegion's
   *  banner rules, shown even for a region seen before); a world without a region table shows the realm's name */
  arrivalCard(R) {
    const g = this.game, RS = g.world && g.world.regions;
    if (R.id === 'home' || (Array.isArray(RS) && RS.length)) { g.regionCard = true; return; }
    if (g.ui.showBanner) g.ui.showBanner(R.name, '');
  }

  /** the WP7 warm-up on the new view only (its terrain, water and Scenery, plus what a module hands over through
   *  warmRoots(): S-051's dungeon kit; the other modules' new builds compile at first sight or in the culler's next
   *  pass). A returning resident parent is already warm: only the programs the modules' rebuilt materials need are
   *  compiled */
  warm(built) {
    const g = this.game, perf = modOf(g, 'wp7-perf');
    try {
      const extra = built ? (g.modules || []).flatMap((m) => (m && typeof m.warmRoots === 'function' ? m.warmRoots() : [])) : [];
      if (built && perf && perf.warmup) perf.warmup(g.renderer, g.scene, g.camera, null, [built.terrain.group, built.water.mesh, built.scenery.root, ...extra]).catch((e) => { if (G.debugOn) console.warn('[Starseed] realm warm-up', e); });
      else g.renderer.compile(g.scene, g.camera);
    } catch (e) { if (G.debugOn) console.warn('[Starseed] realm warm-up', e); }
  }

  detach(parts) {
    for (const o of viewObjects(parts)) if (o.parent) o.parent.remove(o);
  }
  attach(parts) {
    for (const o of viewObjects(parts)) this.game.scene.add(o);
  }
  /** free the resident parent's view (its modules' builds went with the swap that left it) */
  disposeResident() {
    if (!this.resident) return;
    disposeParts(this.residentParts || {});
    for (const n of this.resident.keptNpcs || []) n.dispose();   // its villagers, kept by game.rebuildWorldState
    this.resident.regrowList = this.resident.keptNpcs = null;
    this.resident = this.residentParts = null;
  }
  /** a swap that threw: the game is unlocked and the fade lifted, whatever state the world is in (debug logs it) */
  failed(e) {
    const g = this.game, sea = this.crossing;
    if (G.debugOn) console.error('[Starseed] realm swap failed', e);
    // failed between the teardown and setWorld: the realm Pip is still in gets its view back
    if (this.resident && g.world === this.resident) { this.attach(this.residentParts); this.resident = this.residentParts = null; }
    this.busy = this.crossing = false;
    this.saveHold = false;
    g.player.frozen = false;
    g.ui.hideRealmCard();
    if (sea) g.updateMusic();
    if (!g.trans || g.trans.phase === 'hold') g.fadeIn(FADE);
    return { ok: false, why: 'error: ' + (e && e.message ? e.message : e) };
  }
}

/** the scene objects of a built view: the terrain group, the water mesh, the Scenery root */
function viewObjects(p) {
  return [p.terrain && p.terrain.group, p.water && p.water.mesh, p.scenery && p.scenery.root].filter(Boolean);
}
function disposeParts(p) {
  for (const k of ['terrain', 'water', 'scenery']) if (p[k] && p[k].dispose) p[k].dispose();
}

