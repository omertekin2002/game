// Boot: renderer, asset loading (with progress), world generation, scene assembly, title, fixed-step loop (clock.js).
import * as THREE from 'three';
import { G, audioInit, store } from './core.js';
import { EV } from './events.js';
import { CFG, SAVE_KEY } from './data.js';
import { loadSave } from './save.js';
import { loadAll, Assets } from './assets.js';
import { generateRealm, PALETTES } from './realms/index.js';
import { attachPost } from './world-post.js';
import { World } from './world.js';
import { CellGrid } from './world-collide.js';
import { Noise, RNG } from './util.js';
import { REGIONS } from './data.js';
import { buildMapCanvas, seedNoiseGrain } from './terrain.js';
import { buildWorldView } from './world-view.js';
import { installPropModels } from './props.js';
import { Sky } from './sky.js';
import { FX } from './fx.js';
import { ViewController } from './view/view.js';
import { PointerLock } from './input-lock.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { Game } from './game.js';
import { Clock } from './clock.js';
import { Enemy, warmProjectiles } from './entities.js';
import { settings } from './settings.js';
import { LAYER } from './util.js';
import { Boss } from './bosses.js';
import perfMod, { dprFor } from './perf/perf.js';
import { perf as TPerf } from './tune.js';
import { registerServiceWorker } from './pwa.js';

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

/** software WebGL rasteriser (SwiftShader, llvmpipe, …): every shader compile stalls the CPU main thread for hundreds of
 *  ms, so slicing the second warm-up half behind the title would freeze it and starve Assets.loadDeferred() */
function softwareGl(renderer) {
  try {
    const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const r = String((dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '');
    return /swiftshader|llvmpipe|softpipe|software|lavapipe|microsoft basic render/i.test(r);
  } catch (e) { return false; }
}

/** home's World for `seed` (Wave 3): generated off the main thread by js/world-worker.js, which also keeps it in
 *  IndexedDB and reads it back on the next boot (?nocache=1 skips the cache), so worldgen runs on another core while the
 *  assets load and decode. The worker also computes the terrain's noise and grain bytes (terrain.js seedNoiseGrain).
 *  Without a worker (?noworker=1), or when it fails or takes over 30 s, the main thread generates it as before
 *  (generateRealm + attachPost; terrain.js then computes the noise and grain itself) → World */
function homeWorld(seed) {
  const q = location.search;
  const here = () => { const w = generateRealm('home', { seed }); attachPost(w); w._src = 'main'; return w; };
  if (typeof Worker !== 'function' || /[?&]noworker=1/.test(q)) return nextFrame().then(here);
  return new Promise((resolve) => {
    let wk = null, timer = 0, settled = false;
    const out = (w) => { if (settled) return; settled = true; clearTimeout(timer); resolve(w); };
    const fail = (why) => {
      if (settled) return;
      if (G.debugAllowed) console.warn('[Starseed] world worker:', why, '— generating on the main thread');
      try { if (wk) wk.terminate(); } catch (e) { /* gone */ }
      out(null);
    };
    // the Pages build (tools/build-pages.mjs) bundles the worker and defines STARSEED_BUNDLE; local dev runs the source
    const file = typeof STARSEED_BUNDLE !== 'undefined' ? './world-worker.bundle.js' : './world-worker.js';
    try { wk = new Worker(new URL(file, import.meta.url), { type: 'module' }); } catch (e) { fail(e); return; }
    timer = setTimeout(() => fail('no world after 30 s'), 30000);
    // (after the World arrives the worker may still be writing it to IndexedDB: it closes itself when done)
    wk.onmessage = (e) => {
      const d = e.data || {};
      if (!d.world) { fail(d.error || 'no world'); return; }
      // the terrain's noise / grain bytes came along: terrain.js makes its shared textures from them
      if (d.detail) { try { seedNoiseGrain(d.detail.noise, d.detail.grain); } catch (err) { /* computed here instead */ } }
      try { out(hydrateWorld(d.world, d.src)); } catch (err) { fail(err); }
    };
    wk.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); fail((e && e.message) || 'worker error'); };
    wk.onmessageerror = () => fail('message could not be read');
    wk.postMessage({ seed, cache: !/[?&]nocache=1/.test(q) && typeof indexedDB !== 'undefined', detail: true });
  }).then((w) => w || nextFrame().then(here));
}
/** a structured-clone World (worker / IndexedDB) made whole again: the class prototypes come back (World, the collider
 *  hash and placement grids, the noise) and the tables decorateHome links by reference (palette, regions); the object
 *  graph inside (c.prop, o.collider, the hash's cells) survived the clone as it was. W.rng (a closure) is a fresh one:
 *  nothing reads home's after generate → World */
function hydrateWorld(w, src) {
  Object.setPrototypeOf(w, World.prototype);
  for (const k of ['cHash', '_ph']) if (w[k] && typeof w[k] === 'object') Object.setPrototypeOf(w[k], CellGrid.prototype);
  if (w.noise && typeof w.noise === 'object') Object.setPrototypeOf(w.noise, Noise.prototype);
  w.rng = new RNG(w.seed * 7 + 3);
  w.palette = PALETTES.home;
  w.regions = REGIONS;
  if (w.realm !== 'home' || !(w.H instanceof Float32Array) || !Array.isArray(w.props) || !Array.isArray(w.deco) || !Array.isArray(w.colliders) ||
    !w.cHash || !Array.isArray(w.cHash.cells) || !w._postAttached) throw new Error('incomplete World from the worker');
  w._src = src;
  return w;
}
let titleUp;
// the service worker registers once the title is up (?nosw=1 removes it right away, even if the boot then fails)
registerServiceWorker(new Promise((r) => { titleUp = r; }));

async function boot() {
  const canvas = document.getElementById('game');
  const uiRoot = document.getElementById('ui');
  const ui = new UI(uiRoot);
  G.ui = ui;
  const q = location.search.match(/[?&]seed=(\d+)/);
  const saved = loadSave(store.get(SAVE_KEY), CFG.seed);
  const seed = q ? +q[1] : (saved && saved.seed) || CFG.seed;
  // home's World first (homeWorld: a worker, or its IndexedDB copy): the worker loads and generates while the WebGL
  // context starts (its first sync with the GPU process can take a few hundred ms) and the assets load
  const worldP = homeWorld(seed);
  let renderer;
  try {
    // alpha: false — an opaque drawing buffer (the scene always paints a sky): the compositor skips blending the canvas
    renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: 'high-performance', stencil: false });
  } catch (e) {
    ui.setLoading(0, 'Oh no — this browser could not start WebGL2. Try a recent Chrome, Firefox or Safari.');
    throw e;
  }
  renderer.setPixelRatio(dprFor(settings.get('quality')));   // WP7: DPR cap per quality (auto 1.5, low 1, high 2); dynamic resolution scales the main pass (perf.js)
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // a player build never reads the shader logs: without the check three links every program without a synchronous
  // getProgramParameter / getShaderInfoLog round trip (a pipeline stall per program at boot). ?debug=1 keeps it (the
  // in-page tests read program.diagnostics)
  renderer.debug.checkShaderErrors = !!G.debugAllowed;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fd8f0);
  const camera = new THREE.PerspectiveCamera(67, window.innerWidth / window.innerHeight, 0.08, TPerf.far);   // WP7: world far plane 300 m
  camera.position.set(0, 20, 30);
  Object.assign(G, { renderer, scene, camera, THREE });

  // the assets load (fetches, off-thread image decodes) while the island is generated: worldgen reads none of them
  // (procedural props, the splat and colliders); the scene is built from both once the assets are in. Home comes from
  // the worker started above (the realm registry's generateRealm('home') + attachPost there)
  const loadP = loadAll(renderer, (p) => ui.setLoading(p * 0.55, 'Gathering sparkles...'));
  loadP.catch(() => {});   // (awaited below: a failure still fails the boot, only without an unhandled-rejection report first)
  const world = await worldP;
  G.world = world;
  if (G.debugOn) {
    console.log(`[Starseed] world (${world._src}) generated in ${world.genMs.toFixed(0)} ms — props ${world.props.length}, deco ${world.deco.length}, carved ${world.carved}`);
    console.assert(world.unreachable.length === 0, '[Starseed] unreachable targets', world.unreachable);
  }
  await loadP;
  // the deferred models (the bloom tree, the guardians: assets/manifest.js) load now, behind the scene build and the
  // warm-up; what is built before one lands takes it when it does (Assets.onModel)
  const modelsP = Assets.loadModels();
  installPropModels(Assets.gltf);
  ui.setLoading(0.72, 'Planting trees...');
  const { terrain, water, scenery } = buildWorldView(world, scene);   // each with its dispose() (S-019)
  G.scenery = scenery;
  ui.setLoading(0.85, 'Waking the villagers...');
  const sky = new Sky(scene);
  G.sky = sky;
  sky.sun.shadow.camera.layers.enable(LAYER.BODY); // Pip's body is invisible to the FP camera but always casts
  const fx = new FX(scene);
  G.fx = fx;
  const query = location.search;
  const lock = new PointerLock(canvas, { nolock: /[?&]nolock=1/.test(query), raw: () => settings.get('rawInput') });
  G.lock = lock;
  const input = new Input(canvas, uiRoot, lock);
  G.input = input;
  const view = new ViewController({ camera, renderer, settings });
  // the map image is made after the title is up (idle below), or at the first map / minimap draw if play comes first;
  // kept on the World: a realm swap back home reuses it (S-021)
  ui.setMap(() => world.mapCanvas || (world.mapCanvas = buildMapCanvas(world)), world);
  const clock = new Clock();
  clock.manual = /[?&]fixed=1/.test(query);
  G.clock = clock;
  const game = new Game({ renderer, scene, camera, view, lock, input, ui, fx, sky, world, scenery, terrain, water, waterMat: water.material, clock });
  // view mode: ?view=fp|tp overrides for this page load only; otherwise the setting (FP; portrait phones TP)
  const qv = query.match(/[?&]view=(fp|tp)\b/);
  view.setMode(qv ? qv[1] : settings.get('view'), { instant: true });

  // warm shader programs (incl. enemy variants) so the first encounter doesn't hitch
  // WP7: the Game starts in 'title'; until game.showTitle() below the boot is still running (and yields to the browser
  // for the loading bar), so anything that waits for the title (test drivers, newGame) must not see it yet
  game.state = 'boot';
  ui.setLoading(0.94, 'Brewing potions...');
  game.player.place(world.spawn.x, world.spawn.z);
  view.snap();
  game.player.render(1, 0.016, 0);
  view.update(1, 0.016);
  sky.update(9.6, game.player.pos, camera, world.lamps, 0.016, 0);
  const mask = camera.layers.mask;
  // WP7 + Wave 3: the warm-up comes in two halves. Before the title: the day light set (the title-time sky, 9.6 h) for
  // the scene as built, every mesh drawn once with every layer on (programs, uploads, shadow variants) plus the
  // dynamic-resolution quad. After the title is up (warmLate below): the night set, the warm actors and both their sets
  // (a parallel compile already yielded to the browser while the driver linked: no extra frame then)
  await perfMod.warmup(renderer, scene, camera, async (on, yielded) => { ui.setLoading(0.97, 'Brewing potions...'); if (!yielded && on) await nextFrame(); }, null, { sets: [false] });
  // Wave 3: the second half of the warm-up — one of each enemy and realm boss (WP7: their models compile here, not at
  // the first one in view), one of every ground telegraph / pop-up WP5 makes during play (kept undisposed so its program
  // stays alive) and WP3's footprint mesh, then the night set for the whole scene and the day set for those. On hardware
  // GPUs this runs behind the opaque title in short slices after deferred HD textures land (or synchronously in
  // game.startSession if the player clicks Play first); on software WebGL (SwiftShader / llvmpipe) we finish it under
  // the loading bar so CPU shader compiles do not freeze the title or starve Assets.loadDeferred()
  const sp = world.spawn, gy = world.ground(sp.x, sp.z), warm = [], warmBoss = [], warmFx = [], warmProj = [];
  const lateOpts = {
    build: [
      ...['slime', 'mushroom', 'bat', 'bee', 'crab', 'snowpuff'].map((t) => () => { warm.push(new Enemy(t, sp.x, sp.z)); }),
      ...game.realmBosses().map(([id, a]) => () => { warmBoss.push(new Boss(id, a)); }),
      () => { warmProj.push(...warmProjectiles(sp.x, gy + 1.2, sp.z)); },   // the instanced projectile batches (S-047)
      () => {
        for (const f of [() => fx.ground.shockwave(sp.x, gy, sp.z), () => fx.ground.disc(sp.x, gy, sp.z, 1), () => fx.ground.line(sp.x, gy, sp.z, 0, 2, 1),
          () => fx.ground.crack(sp.x, gy, sp.z, 2), () => fx.ground.alert({ x: sp.x, y: gy, z: sp.z }, 1), () => fx.ground.glint(sp.x, gy + 1, sp.z),
          () => fx.ground.aura({ x: sp.x, y: gy, z: sp.z }), () => fx.ground.zone(sp.x, gy, sp.z, 2), () => fx.ground.stripe(sp.x, gy, sp.z, 0, 3, 1)]) {
          try { warmFx.push(f()); } catch (e) { /* optional */ }
        }
      },
      () => { for (const m of game.modules || []) if (m && typeof m.printMesh === 'function') { try { m.printMesh(); } catch (e) { /* optional */ } } },
    ],
    // WP7: the owners' own teardown (whatever they added, they remove), with their materials kept undisposed so the
    // warmed programs stay alive (the slime's see-through body and the ground telegraphs would recompile at every first sight)
    teardown: () => {
      for (const e of warm) e.remove();
      for (const b of warmBoss) b.remove();
      for (const it of warmFx) if (it) fx.ground.remove(it);
      for (const p of warmProj) p.pop(false);
    },
    onDone: (ctl) => {
      game._finishWarm = null;
      game.warmMs = Math.round(ctl.ms);
      if (game.state === 'title') renderer.render(scene, camera);   // the plaza again behind the title (the slices drew a corner)
    },
  };
  const swGl = softwareGl(renderer);
  let late = null;
  if (swGl) {
    ui.setLoading(0.97, 'Brewing potions...');
    await modelsP;   // (the warm guardians compile their models' programs, not the procedural rigs')
    late = perfMod.warmLate(renderer, scene, camera, { ...lateOpts, sync: true });
  }
  // the last boot frame stays on the canvas behind the fading title (nothing draws there): redraw it with the view's own
  // layers, so it shows the plaza from Pip's eye and not the inside of his hood
  camera.layers.mask = mask;
  renderer.render(scene, camera);

  // live rAF frame / frames still to draw under a held cursor menu (the loop below)
  let liveFrame = false, menuFresh = 2;
  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    view.onResize(w, h); // aspect, Hor+ FOV, particle + halo pixel scale
    game.onResize(w, h);
    menuFresh = 2;
  };
  window.addEventListener('resize', resize);
  resize();

  ui.setLoading(1, 'Ready!');
  // flush the warmup / plaza backdrop frame before lifting the loading screen: ~1 frame on hardware GPUs, and on
  // software WebGL it keeps the backlogged GPU process from stalling the title and Assets.loadDeferred()
  await nextFrame();
  ui.hideLoading();
  game.showTitle();
  const deferred = Assets.loadDeferred();   // HD / deferred textures after the title is up (Assets.onTex listeners swap them in)
  // the map image (a pixel pass over the whole island) once the browser is idle behind the title (ui.ensureMap: at once
  // if play needs it first)
  const idle = window.requestIdleCallback ? (fn) => window.requestIdleCallback(fn, { timeout: 2000 }) : (fn) => setTimeout(fn, 200);
  idle(() => { try { ui.ensureMap(); } catch (e) { /* made at the first map draw */ } });
  if (!swGl) {
    late = perfMod.warmLate(renderer, scene, camera, {
      ...lateOpts,
      after: Promise.race([deferred, new Promise((r) => setTimeout(r, 1500))]),
    });
    game._finishWarm = () => late.finish();
  }
  // the Pages build's service worker (js/pwa.js) precaches the whole site for offline play: it registers once the deferred
  // textures are in (or after 10 s), so it does not compete with them, and mostly reads what the boot already fetched
  Promise.race([deferred, new Promise((r) => setTimeout(r, 10000))]).then(titleUp);
  window.addEventListener('pointerdown', () => audioInit(), { once: true });
  window.addEventListener('keydown', () => audioInit(), { once: true });
  window.addEventListener('beforeunload', () => game.save(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.save(true); });

  // ---------------------------------------------------------------- loop
  // renderer.info sums every pass of a frame (shadow + main + later the viewmodel pass). It is reset just before
  // the first pass, so the overlay (drawn in game.render) shows the previous frame's total.
  renderer.info.autoReset = false;
  // a cursor menu (pause, settings, controls, map, journal, shop) holds the world still: in the live loop only, the
  // frozen picture is drawn for a couple of frames after the menu opens or anything that changes it (a modal switch, a
  // setting, the view mode, a resize, a restored context, the camera itself), then left on the canvas, so neither the
  // GPU nor the compositor's backdrop blur redo an identical frame. Input, game.frame and the UI keep running
  // (G.debug.advance / forced frames and the manual clock's redraw always draw)
  const menuCamM = new THREE.Matrix4(), menuCamP = new THREE.Matrix4();
  const menuDirty = () => { menuFresh = 2; };
  for (const ev of [EV.MODAL, EV.SETTINGS, EV.VIEW_MODE]) game.events.on(ev, menuDirty);
  canvas.addEventListener('webglcontextrestored', menuDirty);
  const fxBusy = () => {
    const tr = game.player.trail, rip = game.waterMat && game.waterMat.uniforms && game.waterMat.uniforms.uRipCount;
    return !!(fx.norm.list.length || fx.add.list.length || fx.ground.items.length || fx.ground.tr.n ||
      (tr && tr.active && game.player.state !== 'attack') || (rip && rip.value > 0));
  };
  const menuHeld = (fxChanged) => {
    if (!liveFrame || game.state !== 'play' || !clock.hold || !(ui.menu || ui.shop)) { menuFresh = 2; return false; }
    if (fxChanged || game.trans || game._sceneDirty) { game._sceneDirty = false; menuFresh = Math.max(menuFresh, 1); }
    camera.updateMatrixWorld();
    if (!menuCamM.equals(camera.matrixWorld) || !menuCamP.equals(camera.projectionMatrix)) {
      menuCamM.copy(camera.matrixWorld); menuCamP.copy(camera.projectionMatrix);
      menuFresh = Math.max(menuFresh, 1);
    }
    if (menuFresh > 0) { menuFresh--; return false; }
    return true;
  };
  // draw = false runs every render-side update but skips the GPU passes (long scripted G.debug.advance runs)
  const renderFrame = (alpha, dt, draw = true) => {
    const hadFx = fxBusy();
    game.render(alpha, dt);
    // (behind the title while the late warm-up runs, its telegraphs hold still: none expires and disposes its material
    // between two slices; the title shows no effect)
    if (!(late && late.busy && game.state === 'title')) fx.update(dt);
    if (!draw) return;
    // The fitting room draws just the miniature stage. Keep it responsive
    // to dragging while the island and its simulation are paused.
    if (ui.menu === 'fitting') return ui.fitting.draw(renderer, dt);
    if (menuHeld(hadFx || fxBusy())) return;
    renderer.info.reset();
    if (game.state !== 'play') return;         // the title draws nothing (modules' afterRender only follows a main pass)
    const gt = game.gpuT;                      // GPU timer, only while G.debug.perf() samples (main = shadow + world)
    if (gt) gt.begin('main');
    renderer.render(scene, camera);
    if (gt) gt.end('main');
    game.afterRender(dt);
  };
  clock.stepFn = (dt) => game.step(dt);
  clock.renderFn = renderFrame;
  // one frame: snap/accumulate → input → frame (look first, modal routing) → fixed steps → render.
  // force runs the steps even with the manual clock (G.debug.advance drives whole frames through here)
  const runFrame = (rawDt, force = false, draw = true) => {
    const dt = clock.frame(rawDt, force);
    input.update(dt);
    if (game.state === 'title') ui.titleInput(input);
    game.frame(dt, Math.min(rawDt, clock.MAX_DT));
    clock.run();
    renderFrame(clock.alpha, dt, draw);
    return dt;
  };
  game.runFrame = runFrame;
  // manual clock (G.debug.manual / clock({ manual }) / ?fixed=1): rAF runs no frames at all (no input, look, view
  // blends, shots, fades, dialogue or steps), so tests are deterministic; it only redraws the last frame
  const redraw = () => {
    if (game.state !== 'play') return;
    if (ui.menu === 'fitting') return ui.fitting.draw(renderer, 0);
    renderer.info.reset();
    renderer.render(scene, camera);
    game.afterRender(0);
  };
  let last = performance.now(), fpsAcc = 0, fpsN = 0;
  // (the first reading needs 0.5 s of frames, and a software-WebGL frame can take seconds: until then 0, so the test
  // surface (RULINGS §2.4: G.game.fps is a number) holds from boot, #58)
  game.fps = 0; game.frameMs = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const rawDt = Math.max(0, (now - last) / 1000);
    last = now;
    const t0 = performance.now();
    try {
      if (clock.manual) { if (clock.redraw) redraw(); }
      else {
        // a live frame: the menu hold above and the shadow cache (perf.js) apply only here
        liveFrame = game.liveFrame = true;
        try { runFrame(rawDt); } finally { liveFrame = game.liveFrame = false; }
      }
    } catch (e) {
      if (!loop.errs) loop.errs = 0;
      if (loop.errs++ < 8) console.error('[Starseed]', e);
    }
    fpsAcc += rawDt; fpsN++;
    if (fpsAcc > 0.5) { game.fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
    game.frameMs = performance.now() - t0;
  }
  requestAnimationFrame(loop);
}

boot().catch((e) => {
  console.error('[Starseed] boot failed', e);
  const ls = document.querySelector('#loading .ls');
  if (ls) ls.textContent = 'Something went wrong while growing the island: ' + (e && e.message ? e.message : e);
});
