// The `tools` in-page suite (S-048; registered by js/debug/tests.js, only loaded with ?debug=1): abilities, gate objects
// and the movement hooks, end to end.
//   thornvine through the registry: S-013's home brambles are W.gates records; the starter sword bounces with "Too
//     tough for this sword.", the Shiny Sword's third hit opens the ring through game.openGate (the flag, the wither)
//   debug_float crosses the gap (debug realm sandbox_gates): from A's east edge, a sprint and a hop land on the ground
//     (x < 4) without the ability, and on B (x > 4, y ≈ 2) with G.debug.ability('debug_float') and Hop held
//   mods reset: once the ability is gone, player.mods equals the defaults again
//   context-first pill: a test gate type (debug_gate, needs ability:debug_float, toolVerb Use) says its line once per
//     approach without the need, then shows [T] Use · Test gate and the tool press opens it
//   S-057, the Glowbud Lantern (js/tools/lantern.js), at home and in the debug dungeon sandbox_dark:
//   the tool key      raises and lowers it by day: the pool keeps its four lights and no program compiles, one light is over
//                     Pip's left hand, warm gold, the held bulb bright, at most two draw calls more in either view; the HUD
//                     slot shows its icon, audit clean
//   its light         game.litAt is true 5.9 m from Pip and false at 6.1 m, false lowered; 8.9 m with the Bright Wick
//   Kindle            Use on both lanterns of sandbox_dark opens r1:g1 (lit, saved, in the light pool, its collider out), with
//                     its chime and sparks, the paper lit, the petals on the floor and the roots at the jambs; the
//                     lantern-only r2:g1 ignores them and opens by Kindle; both stay after a Continue, with no slide
//   no lamp lit       a world without lamps leaves no pool light of the last one shining (home at night, a save before)
//   its strength      full in the dark and indoors, a glimmer by day, full in a cavern by day (where it raises itself)
//   in Pip's Nook     by night it takes one of the sconces' four lights and gives it back by day; nothing compiles; a Continue there
//   a gate outside    game.openGate on a glowbud_door gate: its colliders out, the Lantern up, its chime and sparks
//   the ghost         a swing whiffs with the Lantern lowered and lands with it raised
//   auto-raise        up in the dark r2, down again in r1; a press wins until the dark ends; at night, and after a Continue
//                     in it; the title and a new session leave nothing up
//   without it        Look · Glowbud door / Lantern say their lines and open nothing
//   first person      the bud's bounds on the screen lie in the lower left quarter, on wide and tall screens
//   third person      the model hangs or is held within 0.5 m of Pip's left side, bobbing as he runs
import { store } from '../../core.js';
import { MOD_DEFAULTS } from '../../player.js';
import { GATES, gateFlag, registerGate, unregisterGate } from '../../gates.js';
import { GATE_OPEN } from '../../gates-mod.js';
import { yawOf } from '../../util.js';
import { shapeDist } from '../../world-collide.js';
import { SAVE_KEY } from '../../data.js';
import { t as text } from '../../text/index.js';
import { audit } from '../../hud/hud.js';
import { sheetReady } from '../../hud/icons.js';
import { EV } from '../../events.js';
import { LANTERN } from '../../tools/lantern.js';
import { awake } from './awake.js';
import { Pickup } from '../../entities.js';

const FIX = {};
/** a save fixture by name (fetched once from the served repo) → a fresh copy */
async function fixture(name) {
  if (!FIX[name]) {
    const r = await fetch(new URL('../../../tests/fixtures/saves/' + name + '.json', import.meta.url));
    FIX[name] = await r.json();
  }
  return structuredClone(FIX[name]);
}
/** Continue `obj` (G.debug.loadSave) and run the session fade-in and its greeting out */
function load(t, obj) {
  const { D, game } = t;
  D.loadSave(obj);
  for (let i = 0; i < 200 && (game.trans || game.ui.dlg); i++) { if (game.ui.dlg) t.dlgDone(); t.frames(3); }
  t.resetPlayer();
  t.frames(2);
}
const until = (t, cond, max) => { for (let i = 0; i < max; i++) { if (cond()) return i; t.frames(1); } return cond() ? max : -1; };
const feedLines = (game) => game.ui.feed.lines.filter((l) => !l.out).map((l) => l.e.textContent);
/** stand `dist` m from thornvine ring `id`'s centre on open ground, facing it → the ring */
function atRing(t, id, dist = 3) {
  const { game, D } = t, W = game.world, ring = W.thorns.find((r) => r.id === id);
  t.clearEnemies(); t.resetPlayer();
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, x = ring.x + Math.sin(a) * dist, z = ring.z + Math.cos(a) * dist;
    if (!W.walkable(x, z) || W.colliders.some((c) => c.active !== false && c.post !== id && shapeDist(c, x, z) < 0.8)) continue;
    D.teleport(x, z, yawOf(ring.x - x, ring.z - z), 0);
    t.frames(2);
    return ring;
  }
  t.ok(false, 'no open ground round ' + id);
  return ring;
}
/** one swing (a press, then frames until it is over and the combo has lapsed) */
function swingOnce(t) {
  const pl = t.game.player;
  t.press('attack'); t.frames(2);
  until(t, () => pl.state !== 'attack', 60);
  t.frames(30);
}
/** the realm `id`, entered once (the realm suite's helper, alone) → its World or null */
async function enter(t, id, spawn) {
  const { game, D } = t;
  if (game.realms.id !== id || spawn) {
    const r = await D.realm(id, spawn);
    if (!t.ok(r && r.ok !== false && game.realms.id === id, `entered ${id}`, r)) return null;
  }
  t.frames(2);
  return game.world;
}

/** a synthetic intent for direct fixed steps (wp3's): yaw = look, (x, y) = stick (y forward) */
function intentFor(o = {}) {
  const yaw = o.yaw ?? 0, x = o.x || 0, y = o.y || 0, l = Math.min(1, Math.hypot(x, y));
  const f = { x: Math.sin(yaw), z: Math.cos(yaw) }, r = { x: -Math.cos(yaw), z: Math.sin(yaw) };
  const k = l > 1e-6 ? l / Math.hypot(x, y) : 0;
  return { mx: (r.x * x + f.x * y) * k, mz: (r.z * x + f.z * y) * k, ml: l, lookYaw: yaw, lookPitch: 0, mode: 'fp', attack: false, dash: !!o.dash,
    jump: !!o.jump, jumpHeld: !!o.jumpHeld, sprint: !!o.sprint, sprintToggle: false, faceYaw: null, facePitch: null, bodyYaw: null, bodyShown: false };
}
/** one fixed step of the player with the abilities module's hook first (game.buildIntent's order: modules, then Pip) */
function step(game, it) {
  const mod = game.modules.find((m) => m.name === 'abilities');
  mod.intent(it, true);
  game.player.update(1 / 60, it, true);
}
const EAST = Math.PI / 2;

// ------------------------------------------------------------------ S-057: the Lantern
const DARK = 'sandbox_dark';
/** frames until the swap (and its fades) are over */
async function settleSwap(t, max = 20000) {
  const { game } = t;
  for (let i = 0; i < max && (game.realms.busy || game.trans); i++) {
    if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await new Promise((r) => setTimeout(r, 0));
  }
}
const lanternMod = (game) => game.modules.find((m) => m.name === 'lantern');
const GOLD = 0xffd98a;
/** the glow the bulb held in third person is drawn with */
function bulbGlow(game) {
  let k = null;
  lanternMod(game).body.group.traverse((o) => { const u = o.isMesh && o.material && o.material.userData; if (u && u.glowK) k = u.glowK.value.x; });
  return k;
}
/** fn() run, the sounds and the additive sparks it made → { sounds: [{ n, x, z }], sparks: [the particle, as spawned] } */
function heardSeen(t, fn) {
  const A = t.G.audio, P = t.game.fx.add, sf = A.sfx, sp = P.spawn, sounds = [], sparks = [];
  A.sfx = function (n, o) { sounds.push({ n, x: o && o.x, z: o && o.z }); return sf.call(this, n, o); };
  P.spawn = function (o) { const p = sp.call(this, o); if (p) sparks.push({ ...p, p }); return p; };
  try { fn(); } finally { A.sfx = sf; delete P.spawn; }
  return { sounds, sparks };
}
/** the flower of sparks and the chime of a Kindle at fx: heard once, from there; ≥ 15 stars for 0.5 s, opening every way */
function popped(t, R, fx, what) {
  const near = R.sparks.filter((p) => Math.hypot(p.x - fx.x, p.y - fx.y, p.z - fx.z) < 0.4), stars = near.filter((p) => p.life === 0.5 && Math.hypot(p.vx, p.vy, p.vz) > 0.8);
  const c = R.sounds.filter((s) => s.n === 'lantern_pop');
  t.ok(c.length === 1 && Math.hypot(c[0].x - fx.x, c[0].z - fx.z) < 0.01, what + ': its chime, from where it is', R.sounds);
  t.ok(stars.length >= 15 && stars.some((p) => p.vy > 0.8) && stars.some((p) => p.vy < -0.8), what + ': a flower of sparks for 0.5 s', { all: R.sparks.length, near: near.length, stars: stars.length });
}
/** instance s of the kit (js/props-interior.js slots) as it is drawn: its scale and its vertices in the world */
function drawn(t, s) {
  const m = new t.THREE.Matrix4(), v = new t.THREE.Vector3(), k = new t.THREE.Vector3(), pos = s.mesh.geometry.attributes.position, pts = [];
  s.mesh.getMatrixAt(s.i, m); m.decompose(new t.THREE.Vector3(), new t.THREE.Quaternion(), k); m.premultiply(s.mesh.matrixWorld);
  for (let i = 0; i < pos.count; i++) pts.push(v.fromBufferAttribute(pos, i).applyMatrix4(m).clone());
  return { k: k.y, pts, seen: s.mesh.visible && !!s.mesh.parent };
}
const kitSlots = (game, id) => game.modules.find((m) => m.name === 'dungeon').view.kit.slots[id] || [];
/** is lantern id's paper drawn lit, unlit, both or none? */
function paper(t, id) {
  const on = (piece) => kitSlots(t.game, id).some((s) => s.piece === piece && drawn(t, s).seen && drawn(t, s).k > 0.99), off = (piece) => kitSlots(t.game, id).every((s) => s.piece !== piece || drawn(t, s).k < 0.01);
  if (on('lantern_wall:on') && off('lantern_wall')) return 'lit';
  return on('lantern_wall') && off('lantern_wall:on') ? 'unlit' : 'neither';
}
/** glowbud door e as it is drawn: how high its petals reach over the floor, and how close its roots come to the middle of
 *  the doorway up to 2 m (m) */
function bud(t, e) {
  const L = kitSlots(t.game, e.id).map((s) => [s.piece, drawn(t, s)]), of = (re) => L.filter(([p, d]) => re.test(p) && d.seen).flatMap(([, d]) => d.pts);
  const petals = of(/^(bud_petal|door_glowbud)$/), roots = of(/^bud_root$/).filter((p) => p.y - e.y < 2);
  return { petals: petals.length, high: Math.max(...petals.map((p) => p.y - e.y)), gap: Math.min(...roots.map((p) => Math.hypot(p.x - e.x, 0))) };
}
const isShut = (b) => b.petals > 0 && b.high > 2, isOpen = (b) => b.petals > 0 && b.high < 0.7 && b.gap > 0.6;
/** the Lantern in Pip's pocket and equipped (or taken away again), lowered */
function own(t, on = true) {
  const S = t.game.S;
  if (on) t.D.give('lantern');
  else { delete S.items.lantern; delete S.flags.equip; delete S.abilities.lantern; }
  if (on) S.flags.equip = 1;
  t.game.lantern.pulse = 0; t.game.lantern.raised = false;
  t.frames(2);
}
/** Pip in sandbox_dark, its puzzles as on a first visit → its World or null */
async function darkRealm(t) {
  const { game } = t, S = game.S;
  if (S.dungeons) delete S.dungeons[DARK];
  for (const k of Object.keys(S.chests)) if (k.startsWith(DARK + ':')) delete S.chests[k];
  const W = await enter(t, DARK, game.realms.id === DARK ? 'entry' : null);
  await settleSwap(t);
  t.clearEnemies(); t.resetPlayer();
  return W;
}
const saidLines = (game) => (game.ui.dlg ? game.ui.dlg.lines.map(String) : null);
const DIRS = { N: [0, -1, Math.PI], E: [1, 0, EAST], S: [0, 1, 0], W: [-1, 0, -EAST] };
/** Pip `dist` m from interactable o (its aim point), looking `dir` at it → the prompt's label, or null */
function lookAt(t, o, dir, dist) {
  const [dx, dz, yaw] = DIRS[dir];
  t.D.teleport(o.x - dx * dist, o.z - dz * dist, yaw, 0);
  t.frames(3);
  return t.game.target && t.game.target.o === o ? t.game.target.label : null;
}
const spotOf = (game, id) => game.modules.find((m) => m.name === 'dungeon').pz.kindles.find((o) => o.ent.id === id);
/** the calls of one drawn frame (all passes) */
function drawCalls(t) {
  const info = t.game.renderer.info, auto = info.autoReset;
  info.autoReset = false;
  try { info.reset(); t.frames(1, { draw: true }); return info.render.calls; } finally { info.autoReset = auto; }
}
/** from platform A (x −11), roll into a sprint east and hop at x ≥ −5.3, holding Hop, until Pip lands → { x, y, airT,
 *  hopX, modsAir (player.mods mid-fall) } */
function hopEast(t) {
  const { game, D } = t, pl = game.player;
  D.teleport(-11, 0, EAST, 0);
  pl.vel.set(0, 0); pl.state = 'normal'; pl.dashCD = 0; pl.dashBuffer = 0; pl.jumpBuffer = 0; pl.restT = 0; pl.sprint = false; pl.sprintMode = null;
  step(game, intentFor({ yaw: EAST }));
  step(game, intentFor({ yaw: EAST, y: 1, dash: true, sprint: true }));
  let hopX = null, modsAir = null, n = 0;
  for (; n < 240 && hopX === null; n++) {
    const hop = pl.grounded && pl.state === 'normal' && pl.pos.x >= -5.3;
    if (hop) hopX = pl.pos.x;
    step(game, intentFor({ yaw: EAST, y: 1, sprint: true, jump: hop, jumpHeld: hop }));
  }
  const t0 = n;
  for (; n < 600; n++) {
    step(game, intentFor({ yaw: EAST, y: 1, sprint: true, jumpHeld: true }));
    if (!modsAir && !pl.grounded && pl.vy < -1) modsAir = { ...pl.mods };
    if (pl.grounded && n > t0 + 2) break;
  }
  return { x: +pl.pos.x.toFixed(3), y: +pl.pos.y.toFixed(3), airT: +((n - t0) / 60).toFixed(3), hopX: hopX === null ? null : +hopX.toFixed(3), modsAir, sprint: pl.sprint };
}
const sameMods = (m) => Object.keys(MOD_DEFAULTS).every((k) => m[k] === MOD_DEFAULTS[k]) && Object.keys(m).length === Object.keys(MOD_DEFAULTS).length;

export default function register(suite) {
  suite('tools', [
    ['thornvine through the registry: sword 1 bounces with its line; sword 2 cuts in three hits through game.openGate and sets gate:home:thorn-woods', async (t) => {
      const { game, G, D } = t, id = 'home:thorn-woods';
      load(t, await fixture('act1-fresh'));
      const rec = game.world.gates.find((g) => g.id === id);
      t.ok(!!rec && rec.type === 'thornvine' && rec.flag === gateFlag(id), 'the woods bramble is a W.gates record of type thornvine with its shipped flag', rec);
      t.eq(game.world.gates.filter((g) => g.type === 'thornvine').length, 4, 'all four home brambles are registered');
      t.eq(game.S.swordLevel, 1, 'act1-fresh: the starter sword');
      D.freezeAI(true);
      const opened = [], orig = game.openGate;
      game.openGate = (g) => { opened.push(g.id); return orig(g); };
      try {
        atRing(t, id);
        game.ui.feed.clear();
        for (let i = 0; i < 3; i++) swingOnce(t);
        t.ok(feedLines(game).includes('Too tough for this sword.'), 'sword 1: the feed reads "Too tough for this sword."', feedLines(game));
        t.ok(!game.S.flags[gateFlag(id)] && !game.gateIsOpen(rec), 'no gate flag, the gate is closed');
        t.eq(opened.length, 0, 'openGate never called');
        load(t, await fixture('act1-2seed'));
        D.freezeAI(true);
        t.eq(game.S.swordLevel, 2, 'act1-2seed: the Shiny Sword');
        const rec2 = game.world.gates.find((g) => g.id === id);
        t.ok(game.gateNeedMet(rec2), 'the need (ability:sword2) holds');
        atRing(t, id);
        swingOnce(t); swingOnce(t);
        t.ok(!game.S.flags[gateFlag(id)] && opened.length === 0, 'two hits: still closed');
        swingOnce(t);
        t.eq(JSON.stringify(opened), JSON.stringify([id]), 'the third hit opened it through game.openGate');
        t.ok(game.S.flags[gateFlag(id)] === true && store.get(SAVE_KEY).flags[gateFlag(id)] === true, 'gate:home:thorn-woods set and saved');
        const st = G.debug.thorns()[id];
        t.ok(st.cut && !st.blocks, 'the ring is cut and its collider inactive (GATE_OPEN.thornvine: S-013\'s wither)', st);
        t.frames(Math.ceil(GATES.thornvine.wither * 60) + 5);
        t.ok(!G.debug.thorns()[id].ringShown, 'withered away after 0.8 s');
        t.ok(G.debug.gates().find((g) => g.id === id).open, 'G.debug.gates(): open');
        t.eq(orig(rec2), false, 'opening it again does nothing');
      } finally { game.openGate = orig; D.freezeAI(false); }
    }],
    ['debug_float crosses the gap: without it Pip lands on the ground (x < 4); with it and Hop held he lands on B (x > 4, y ≈ 2)', async (t) => {
      const { game, D } = t;
      try {
        const W = await enter(t, 'sandbox_gates');
        if (!W) return;
        t.ok(W.gates.some((g) => g.type === 'gap') && W.props.some((p) => p.type === 'leaf_flag'), 'the gap gate record and the leaf-flag post on B');
        D.ability('debug_float', false);
        const plain = hopEast(t);
        t.note('plain', plain);
        t.ok(plain.hopX !== null && plain.hopX >= -5.3 && plain.hopX <= -4.3, 'hopped from A\'s east edge', plain);
        t.ok(plain.x < 4 && Math.abs(plain.y - 1) < 0.05, `without the ability: down on the ground at x ${plain.x} < 4, y ${plain.y} ≈ 1`, plain);
        t.ok(sameMods(plain.modsAir || {}), 'without it the mods stay the defaults in the air', plain.modsAir);
        t.eq(D.ability('debug_float'), true, 'G.debug.ability(\'debug_float\') → true');
        const fl = hopEast(t);
        t.note('float', fl);
        t.ok(fl.modsAir && fl.modsAir.gravityK === 0.25 && fl.modsAir.fallCap === 2, 'falling with Hop held: gravityK 0.25, fallCap 2', fl.modsAir);
        t.ok(fl.x > 4 && Math.abs(fl.y - 2) < 0.05, `with it: on B at x ${fl.x} > 4, y ${fl.y} ≈ 2`, fl);
        t.ok(fl.airT > plain.airT * 1.8, `a longer flight (${fl.airT} s vs ${plain.airT} s)`);
      } finally {
        D.ability('debug_float', false);
        if (game.realms.id !== 'home') await D.realm('home');
      }
    }],
    ['mods reset: once the ability is removed, player.mods equals the defaults', async (t) => {
      const { game, D } = t, pl = game.player;
      try {
        if (!(await enter(t, 'sandbox_gates', 'a'))) return;
        D.ability('debug_float');
        t.ok(sameMods(pl.mods), 'standing: the defaults (the hook acts only while falling)', pl.mods);
        // walk off A's west rim? A hop from the top and a fall with Hop held, through the real loop
        D.teleport(-8, 0, -EAST, 0); t.frames(2);
        t.hold('jump');
        until(t, () => !pl.grounded && pl.vy < -0.5, 60);
        t.ok(pl.mods.gravityK === 0.25 && pl.mods.fallCap === 2, 'falling with Hop held (the real loop): the float hook is on', { ...pl.mods });
        D.ability('debug_float', false);
        t.frames(1);
        t.ok(sameMods(pl.mods), 'the ability removed: player.mods equals MOD_DEFAULTS at the next step', { ...pl.mods });
        t.release('jump');
        until(t, () => pl.grounded, 120);
        t.ok(!D.ability().includes('debug_float') && D.ability().every((id) => game.S.abilities[id] || id.startsWith('sword') || id === 'boat'), 'G.debug.ability() no longer lists debug_float', D.ability());
      } finally {
        t.release();
        D.ability('debug_float', false);
        if (game.realms.id !== 'home') await D.realm('home');
      }
    }],
    ['context-first pill: a debug gate needing ability:debug_float says its line once without it, then shows [T] Use · Test gate and the tool press opens it', async (t) => {
      const { game, D, ui, input } = t;
      const W = game.world, pl = game.player, seen = [], opened = [];
      registerGate({ type: 'debug_gate', needs: 'ability:debug_float', toolVerb: 'Use', name: 'Test gate', no: 'Not yet, little one.', size: [1, 1.2] });
      GATE_OPEN.debug_gate = (g2, g) => { opened.push(g.id); };
      const off = game.events.on(t.EV.TOOL, (p) => seen.push(p));
      input.setDevice('keyboard');
      const p = pl.pos, yaw = pl.facing, gx = p.x + Math.sin(yaw) * 2, gz = p.z + Math.cos(yaw) * 2;
      const rec = { id: 'test-1', type: 'debug_gate', x: gx, z: gz, rot: 0 };
      W.gates.push(rec);
      try {
        D.ability('debug_float', false);
        D.teleport(p.x - Math.sin(yaw) * 8, p.z - Math.cos(yaw) * 8, yaw, 0); t.frames(2);
        game.ui.feed.clear();
        D.teleport(gx - Math.sin(yaw) * 2, gz - Math.cos(yaw) * 2, yaw, 0); t.frames(3);
        t.eq(feedLines(game).filter((l) => l === 'Not yet, little one.').length, 1, 'without the need: its line once on approach');
        t.ok(game.toolTarget === null && ui.promptEl.querySelector('.pk').textContent !== 'T', 'no tool target, no [T] pill');
        t.frames(30);
        t.eq(feedLines(game).filter((l) => l === 'Not yet, little one.').length, 1, 'not again while Pip stays');
        D.ability('debug_float');
        t.frames(2);
        const tt = game.toolTarget;
        t.ok(!!tt && tt.gate === rec && tt.needs === null, 'with the need: the gate is the context tool target', tt && { verb: tt.verb, name: tt.name, needs: tt.needs });
        t.ok(!ui.promptHidden && ui.promptEl.querySelector('.pk').textContent === 'T' && ui.promptEl.querySelector('.pv').textContent === 'Use' && ui.promptEl.querySelector('.pn').textContent === 'Test gate',
          'the pill reads [T] Use · Test gate', ui.promptEl.textContent);
        t.press('tool'); t.frames(2);
        t.eq(JSON.stringify(opened), JSON.stringify(['test-1']), 'the tool press ran GATE_OPEN.debug_gate once');
        t.ok(game.S.flags['gate:home:test-1'] === true, 'gate:home:test-1 set (gate:<realm>:<id>)', game.S.flags);
        t.ok(seen.length === 1 && seen[0].gate === 'test-1' && seen[0].id === null, 'EV.TOOL { id: null, gate: test-1 }', seen);
        t.ok(game.toolTarget === null, 'an open gate is no target');
        t.press('tool'); t.frames(2);
        t.eq(opened.length, 1, 'a second press: nothing (no equipped tool)');
      } finally {
        off();
        W.gates.splice(W.gates.indexOf(rec), 1);
        delete GATE_OPEN.debug_gate;
        unregisterGate('debug_gate');
        D.ability('debug_float', false);
        delete game.S.flags['gate:home:test-1'];
        t.frames(1);
      }
    }],
    ['Lantern: the tool key raises and lowers it; the pool keeps 4 lights and no program compiles, one light at the Lantern, at most 2 draw calls more; its HUD icon, audit clean', async (t) => {
      const { game, D, ui, input } = t, sky = game.sky, L = game.lantern, p = game.player.pos;
      const S = game.S, tod = S.tod;
      try {
        input.setDevice('keyboard');
        D.setTime(12); D.freezeTime(true); D.freezeAI(true);
        own(t, false);
        t.press('tool'); t.frames(2);
        t.ok(!L.on && !D.lantern().light, 'without the Lantern the key does nothing');
        own(t);
        D.standAt('sign'); t.frames(20);
        const countLights = () => { let n = 0; game.scene.traverse((o) => { if (o.isPointLight) n++; }); return n; };
        for (const view of ['fp', 'tp']) {
          D.setView(view); t.frames(40); t.clearEnemies();
          const lights = countLights(), c0 = drawCalls(t);
          drawCalls(t);
          const had = new Set(game.renderer.info.programs.map((q) => q.cacheKey)), n0 = had.size;
          t.press('tool'); t.frames(40); t.clearEnemies();
          t.ok(L.raised && L.on, view + ': raised');
          const c1 = drawCalls(t), fresh = game.renderer.info.programs.filter((q) => !had.has(q.cacheKey)).map((q) => q.name + ' ' + String(q.cacheKey).slice(-420)), l = D.lantern().light;
          t.note(view, { before: c0, raised: c1, programs: n0, fresh, light: l });
          t.ok(c1 - c0 <= 2, `${view}: ${c1 - c0} draw calls more (≤ 2)`, { c0, c1 });
          t.eq(fresh.length, 0, view + ': no new shader program (raised at noon)');
          t.ok(sky.lampLights.length === 4 && countLights() === lights, view + ': the pool keeps its four lights', countLights());
          const at = sky.lampLights.filter((q) => q.intensity > 0 && Math.hypot(q.position.x - p.x, q.position.z - p.z) < 0.6);
          t.ok(at.length === 1 && sky.lampLights.every((q) => q.visible) && Math.abs(at[0].distance - 6) < 1e-6, view + ': one of them is over the Lantern, reaching 6 m', l);
          t.eq(at.length && at[0].color.getHex(), GOLD, view + ': warm gold');
          t.near(bulbGlow(game), 1.4, 0.01, view + ': the held bulb shines');
          t.press('tool'); t.frames(60);
          t.ok(!L.on && !D.lantern().light && !sky.lightHeld, view + ': lowered, the light given back');
          t.near(bulbGlow(game), 0.2, 0.01, view + ': the bulb on his belt only glimmers');
          t.ok(sky.lampLights.every((q) => q.intensity === 0 && q.distance === 10 && q.decay === 2 && q.color.getHex() !== GOLD), view + ': the pool as the lamps use it');
          t.ok(sky.lampLights.every((q) => !q.visible), view + ': and off again by day');
        }
        // the HUD slot: the Lantern's own cell, nothing overlapping
        const r = await sheetReady('icons_items');
        D.setView('fp'); t.press('tool'); t.frames(4);
        await t.wait(300); await t.nextFrame(); t.settle();
        const ico = ui.toolEl.querySelector('.ico');
        t.ok(!ui.toolEl.classList.contains('hidden') && (r !== 'ok' || !ico.classList.contains('noimg')), 'the slot shows the Lantern\'s icon', ui.toolEl.innerHTML);
        const a = audit();
        t.eq(a.count, 0, 'hud.audit() clean with the Lantern raised', a.list);
      } finally { own(t, false); S.tod = tod; D.freezeTime(false); D.freezeAI(false); D.setView('fp'); }
    }],
    ['Lantern: game.litAt is true 5.9 m from Pip and false at 6.1 m; false lowered; 9 m with the Bright Wick', async (t) => {
      const { game, D } = t, S = game.S, p = game.player.pos, tod = S.tod;
      const lit = (d) => [0, 1, 2, 3].map((k) => game.litAt(p.x + Math.sin(k * EAST) * d, p.z + Math.cos(k * EAST) * d)).join();
      const all = 'true,true,true,true', none = 'false,false,false,false';
      try {
        D.setTime(12); D.freezeTime(true); D.light.clear();
        own(t);
        t.eq(lit(0.5), none, 'lowered: no light');
        t.press('tool'); t.frames(2);
        t.eq(lit(5.9), all, 'raised: lit 5.9 m away');
        t.eq(lit(6.1), none, 'and dark at 6.1 m');
        const x0 = p.x;
        D.teleport(p.x + 10, p.z, 0, 0); t.frames(2);
        t.ok(lit(5.9) === all && !game.litAt(x0 - 1, p.z), 'it goes with Pip');
        S.items.bright_wick = 1; t.frames(2);
        t.ok(lit(8.9) === all && lit(9.1) === none && D.lantern().light.r === 9, 'with the Bright Wick: 9 m, and so does the light', D.lantern().light);
        delete S.items.bright_wick;
        t.press('tool'); t.frames(2);
        t.eq(lit(0.5), none, 'lowered again');
      } finally { delete S.items.bright_wick; own(t, false); S.tod = tod; D.freezeTime(false); }
    }],
    ['Lantern in sandbox_dark: Kindle on both lanterns opens r1:g1; the lantern-only r2:g1 opens only by Kindle; both after a Continue', async (t) => {
      const { game, D } = t;
      try {
        let W = await darkRealm(t);
        if (!W) return;
        own(t);
        // the first gem and heart dropped in a dungeon compile nothing (js/dungeon-mod.js warmWaves). Only the page's first
        // dungeon can tell, and only one with no slime in its waves (they share the program): in this suite, this one
        D.teleport(0, -9, 0, -0.3); t.frames(4, { draw: true });
        const progs = () => game.renderer.info.programs.map((q) => q.name + '#' + q.id), had = new Set(progs());
        const drops = ['gem', 'heart'].map((k, i) => new Pickup(k, i - 0.5, -7, { vy: 0, spread: 0 }));
        t.frames(4, { draw: true });
        for (const d of drops) d.remove();
        t.eq(progs().filter((q) => !had.has(q)).join(), '', 'no new shader program for the first drops');
        t.eq(D.dungeon.kindle('r2:zz'), null, 'no such thing to kindle');
        const mod = game.modules.find((m) => m.name === 'dungeon'), S = game.S;
        let P = mod.pz;
        const g1 = P.doors.find((d) => d.e.id === 'r1:g1'), g2 = P.doors.find((d) => d.e.id === 'r2:g1');
        t.ok(!g1.open && g1.col.active && !g2.open && g2.col.active, 'both buds shut and solid');
        t.ok(isShut(bud(t, g1.e)) && isShut(bud(t, g2.e)), 'and drawn shut', [bud(t, g1.e), bud(t, g2.e)]);
        const seen = [], off = game.events.on(EV.PUZZLE, (q) => seen.push(q.id + ':' + q.on));
        for (const [id, dir] of [['r1:l1', 'W'], ['r1:l2', 'E']]) {
          const o = spotOf(game, id);
          t.eq(lookAt(t, o, dir, 2.15), null, id + ': out of reach at 2.15 m');
          t.eq(lookAt(t, o, dir, 1.9), 'Kindle · Lantern', id + ': the prompt within 2 m, with a level look');
          t.eq(lookAt(t, o, dir, 0.7), 'Kindle · Lantern', id + ': and close by');
          t.eq(paper(t, id), 'unlit', id + ': its paper');
          popped(t, heardSeen(t, () => { t.press('interact'); t.frames(2); }), o.fx, id);
          t.eq(paper(t, id), 'lit', id + ': its paper');
          t.ok(S.dungeons[DARK].lit[id] === true && store.get(SAVE_KEY).dungeons[DARK].lit[id] === true, id + ': lit for good, saved at once');
          t.ok(game.lantern.on && !game.lantern.raised && game.lantern.pulse > 0.9, id + ': the Lantern is up for it', D.lantern());
          t.ok(W.lamps.some((l) => l.id === id) && game.litAt(o.x, o.z - 3.9), id + ': it joins the light pool and lights 4 m');
          t.ok(o.off && D.dungeon.state().lanterns[id], id + ': no longer to be kindled');
          t.eq(g1.open, id === 'r1:l2', id + ': r1:g1 ' + (id === 'r1:l2' ? 'opens' : 'waits for the other one'));
          t.frames(64);
          t.ok(!game.lantern.on, id + ': down again after a second');
        }
        off();
        t.eq(seen.filter((x) => !x.startsWith('r1:l') || x.endsWith('true')).join(), 'r1:l1:true,r1:l2:true,r1:g1:true', 'EV.PUZZLE for each');
        t.ok(!g1.col.active && g1.k === 1 && S.dungeons[DARK].open['r1:g1'] === true, 'r1:g1 stands open for good');
        t.ok(isOpen(bud(t, g1.e)) && isShut(bud(t, g2.e)), 'its petals lie on the floor, its roots at the jambs; r2:g1 is still a bud', [bud(t, g1.e), bud(t, g2.e)]);
        // through the open bud, really walked
        D.teleport(-3, -8.5, 0, 0); D.move(0, 1);
        until(t, () => game.player.pos.z > -2, 240); D.move(0, 0); t.frames(2);
        t.ok(game.player.pos.z > -2 && D.dungeon.info().room === 'r2', 'Pip walks through into r2', game.player.pos.toArray());
        // the lantern-only door: every lantern is lit, it is still shut
        t.ok(!g2.open && g2.col.active, 'r2:g1 (lanternOnly) does not listen to lanterns');
        const o2 = spotOf(game, 'r2:g1');
        t.eq(lookAt(t, o2, 'S', 3.2), null, 'r2:g1: out of reach at 3.2 m');
        t.eq(lookAt(t, o2, 'S', 2.9), 'Kindle · Glowbud door', 'r2:g1: the prompt within 3 m');
        popped(t, heardSeen(t, () => { t.press('interact'); t.frames(2); }), o2.fx, 'r2:g1');
        t.ok(g2.open && !g2.col.active && S.dungeons[DARK].open['r2:g1'] === true && store.get(SAVE_KEY).dungeons[DARK].open['r2:g1'] === true, 'Kindle opens it, saved at once');
        t.ok(g2.k > 0 && g2.k < 0.2, 'its petals begin to fold', g2.k);
        t.frames(48);
        t.eq(g2.k, 1, 'and lie open after 0.8 s');
        t.ok(isOpen(bud(t, g2.e)), 'on the floor', bud(t, g2.e));
        // a Continue: everything as it was, no petal moving
        D.loadSave(structuredClone(S)); t.frames(2); await settleSwap(t); t.frames(1);
        t.eq(game.realms.id, DARK, 'Continue came back in');
        P = mod.pz; W = game.world;
        const st = D.dungeon.state();
        t.ok(st.lanterns['r1:l1'] && st.lanterns['r1:l2'] && st.doors['r1:g1'] && st.doors['r2:g1'], 'the lanterns lit and the doors open', st);
        t.ok(P.doors.filter((d) => d.e.glyph === 'g').every((d) => d.k === 1 && !d.col.active && d.use.off), 'the doors stand open at once');
        t.ok(P.doors.filter((d) => d.e.glyph === 'g').every((d) => isOpen(bud(t, d.e))) && ['r1:l1', 'r1:l2'].every((id) => paper(t, id) === 'lit'), 'and are drawn so, the papers lit');
        t.eq(W.lamps.length, 2, 'each lit lantern is one lamp of the pool');
      } finally { t.dlgDone(); D.move(0, 0); own(t, false); if (game.realms.id !== 'home') await D.realm('home'); }
    }],
    ['Lantern: where no lamp is lit no pool light shines: after home at night, with a save from before a Kindle, by day with it raised', async (t) => {
      const { game, D } = t, sky = game.sky, tod = game.S.tod;
      const lamps = () => sky.lampLights.filter((l, i) => sky.lampHeld[i] === null && l.intensity > 0).map((l) => [+l.intensity.toFixed(2), ...l.position.toArray().map((v) => +v.toFixed(1))]);
      try {
        own(t);
        D.freezeTime(true);
        const night = () => { D.setTime(22); const l = game.world.lamps[0]; D.teleport(l.x + 2, l.z, 0, 0); t.frames(3); return lamps().length; };
        t.ok(night() > 0, 'home at night: its lamps shine', lamps());
        const W = await darkRealm(t);
        if (!W) return;
        t.frames(2);
        t.eq(W.lamps.length, 0, 'sandbox_dark has no lamp yet');
        t.eq(JSON.stringify(lamps()), '[]', 'and none of home\'s shines there');
        const before = structuredClone(game.S);
        D.dungeon.kindle('r1:l1'); D.dungeon.kindle('r1:l2'); D.dungeon.warp('r1'); t.frames(70);
        t.ok(lamps().length > 0, 'both lanterns kindled: they shine', lamps());
        D.loadSave(before); t.frames(2); await settleSwap(t); t.frames(2);
        t.ok(game.realms.id === DARK && game.world.lamps.length === 0, 'a save from before: both are out');
        t.eq(JSON.stringify(lamps()), '[]', 'and so are their lights');
        await D.realm('home'); await settleSwap(t);
        t.ok(night() > 0, 'home at night again');
        await D.realm('sandbox', 'centre'); await settleSwap(t);
        D.setTime(12); own(t); t.press('tool'); t.frames(4);
        t.ok(!!D.lantern().light && !game.world.lamps.length, 'the lampless sandbox at noon, the Lantern raised', D.lantern());
        t.eq(JSON.stringify(lamps()), '[]', 'it is the only light');
      } finally { own(t, false); game.S.tod = tod; D.freezeTime(false); if (game.realms.id !== 'home') await D.realm('home'); }
    }],
    ['Lantern: its light is full in the dark and indoors and a glimmer by day; a cavern raises it at noon; a glowbud_door gate outside opens by it', async (t) => {
      const { game, D } = t, L = game.lantern, W = game.world, R = W.R, tod = game.S.tod, full = LANTERN.power * 0.93, i = () => D.lantern().light.i;
      const rec = { id: 'test-bud', type: 'glowbud_door', x: 0, z: 0, rot: 0 }, col = { gate: 'test-bud', active: true }, other = { gate: 'test-other', active: true };
      try {
        own(t); D.freezeTime(true); D.setTime(12); t.frames(2);
        t.press('tool'); t.frames(30);
        t.ok(i() > 0.3 && i() < LANTERN.power * 0.25, 'noon: the sun is brighter', i());
        t.ok(game.litAt(game.player.pos.x + 5.9, game.player.pos.z), 'its reach is the same');
        t.press('tool'); t.frames(30);
        // a cavern (a realm kind no realm has yet): dark at any hour
        const S0 = L.on;
        W.R = { ...R, kind: 'cavern' }; t.frames(30);
        t.ok(!S0 && L.raised && i() > full, 'in a cavern at noon it raises itself, at full strength', D.lantern());
        W.R = R; t.frames(30);
        t.ok(!L.on, 'and lowers outside');
        D.setTime(22); t.frames(30);
        t.ok(L.on && i() > full, 'at night: full', D.lantern());
        D.setTime(12); t.frames(30);
        // a glowbud door outside a dungeon (js/gates-mod.js openGate; no realm places one yet)
        rec.x = game.player.pos.x; rec.z = game.player.pos.z + 2; W.gates.push(rec); W.colliders.push(col, other);
        t.ok(!L.on && !game.gateIsOpen(rec), 'the gate is shut, the Lantern down');
        const r = heardSeen(t, () => game.openGate(rec));
        popped(t, r, { x: rec.x, y: W.ground(rec.x, rec.z) + 1.2, z: rec.z }, 'the gate');
        t.ok(game.gateIsOpen(rec) && !col.active && other.active, 'open: its own colliders are out', [col, other]);
        t.ok(L.on && !L.raised, 'the Lantern goes up for it');
        t.frames(64);
        t.ok(!L.on, 'and down again');
        W.gates.splice(W.gates.indexOf(rec), 1); W.colliders.splice(W.colliders.indexOf(col), 2);
        if (!await darkRealm(t)) return;
        D.dungeon.warp('r1'); own(t); t.press('tool'); t.frames(30);
        t.ok(!game.darkRoom && i() > full, 'a lit room of a dungeon at noon: full', D.lantern());
      } finally {
        W.R = R;
        for (const [list, o] of [[W.gates, rec], [W.colliders, col], [W.colliders, other]]) { const k = list.indexOf(o); if (k >= 0) list.splice(k, 1); }
        delete game.S.flags['gate:home:test-bud'];
        own(t, false); game.S.tod = tod; D.freezeTime(false); if (game.realms.id !== 'home') await D.realm('home');
      }
    }],
    ['Lantern in Pip\'s Nook: up by night among the sconces it takes one of their four lights and gives it back, compiles nothing, and is up after a Continue', async (t) => {
      const { game, D } = t, sky = game.sky, tod = game.S.tod;
      const held = () => sky.lampHeld.filter((h) => h === 'lantern').length, sconces = () => sky.lampLights.filter((l, i) => sky.lampHeld[i] === null && l.intensity > 0).length;
      const progs = () => game.renderer.info.programs.map((q) => q.name + '#' + q.id);
      try {
        own(t); awake(D); D.flags.set('lanternGot', true);
        D.freezeTime(true); D.setTime(12);
        await D.realm('nook'); await settleSwap(t); D.setView('fp', { instant: true }); t.frames(60, { draw: true });
        t.eq(game.world.lamps.length, 4, 'four sconces');
        t.ok(!game.lantern.on && held() === 0 && sconces() === 4, 'by day it stays down and all four burn', [held(), sconces()]);
        const had = new Set(progs());
        D.setTime(22); t.frames(60, { draw: true });
        t.ok(game.lantern.on && held() === 1 && sconces() === 3, 'by night it comes up: one light is its own, three are the sconces\'', [held(), sconces()]);
        t.ok(D.lantern().light.i > LANTERN.power * 0.93, 'at full strength', D.lantern().light);
        D.setView('tp', { instant: true }); t.frames(5, { draw: true });
        t.eq(progs().filter((q) => !had.has(q)).join(), '', 'no new shader program');
        D.loadSave(structuredClone(game.S)); t.frames(2); await settleSwap(t); t.frames(30);
        t.ok(game.realms.id === 'nook' && game.lantern.on && held() === 1 && sconces() === 3, 'after a Continue there: the same', [game.realms.id, held(), sconces()]);
        D.setTime(12); t.frames(30);
        t.ok(!game.lantern.on && held() === 0 && sconces() === 4, 'by day the light is the sconces\' again', [held(), sconces()]);
      } finally {
        own(t, false); awake(D, null); D.flags.set('lanternGot', null);
        game.S.tod = tod; D.freezeTime(false); D.setView('fp', { instant: true }); if (game.realms.id !== 'home') await D.realm('home');
      }
    }],
    ['Lantern: test_ghost in the dark r3 is hit with it raised, and a swing whiffs with it lowered', async (t) => {
      const { game, D } = t;
      try {
        const W = await darkRealm(t);
        if (!W) return;
        own(t);
        D.dungeon.open('r1:g1'); D.dungeon.open('r2:g1');
        D.freezeAI(true);
        D.freezeAI(false); D.god(true); D.dungeon.warp('r3'); t.frames(60); D.freezeAI(true);
        const e = game.enemies.find((q) => q.type === 'test_ghost');
        if (!t.ok(!!e, 'the wave\'s ghost is there', D.dungeon.waves())) return;
        const swing = () => { t.resetPlayer(); D.teleport(e.pos.x, e.pos.z - 1.2, 0, 0); t.frames(2); e.iframes = 0; e.lastSwing = -1; const hp = e.hp; t.press('attack'); t.frames(30); return hp - e.hp; };
        if (game.lantern.on) t.press('tool');
        t.frames(3);
        t.ok(!game.lantern.on && !e.hittable, 'lowered in the dark: not to be hit');
        t.eq(swing(), 0, 'the swing passes through');
        t.press('tool'); t.frames(2);
        t.ok(game.lantern.on && e.hittable, 'raised: it is solid');
        t.ok(swing() > 0, 'the swing lands');
      } finally { D.freezeAI(false); t.clearEnemies(); own(t, false); if (game.realms.id !== 'home') await D.realm('home'); }
    }],
    ['Lantern: it raises itself in the dark r2 and lowers in the lit r1; a press wins until the dark ends; at night too, after a Continue too; the title leaves nothing up', async (t) => {
      const { game, D } = t, L = game.lantern, tod = game.S.tod;
      try {
        const W = await darkRealm(t);
        if (!W) return;
        own(t);
        const go = (r) => { D.dungeon.warp(r); t.frames(4); return L.on; };
        t.eq(go('r1'), false, 'lit r1: down');
        t.eq(go('r2'), true, 'dark r2: up');
        t.eq(go('r1'), false, 'back in r1: down');
        go('r2'); t.press('tool'); t.frames(30);
        t.eq(L.on, false, 'a press in the dark lowers it, and it stays down');
        go('r1');
        t.eq(go('r2'), true, 'the next dark raises it again');
        go('r1'); t.press('tool'); t.frames(30);
        t.eq(L.on, true, 'a press in the light raises it, and it stays up');
        t.eq(go('r2') && !go('r1'), true, 'until the next dark ends');
        // Pip gets dizzy in the dark: he wakes in the lit hall with it down
        go('r2'); game.S.hp = 1; D.down();
        until(t, () => game.player.state !== 'dizzy' && !game.trans, 600); t.frames(4);
        t.ok(!L.on && D.dungeon.info().room === 'r1', 'awake at the entrance: down', D.lantern());
        await D.realm('home'); await settleSwap(t);
        D.freezeTime(true); D.setTime(12); t.frames(3);
        t.eq(L.on, false, 'home by day: down');
        D.setTime(20); t.frames(3);
        t.eq(L.on, true, 'at night: up');
        D.loadSave(structuredClone(game.S)); for (let i = 0; i < 200 && (game.trans || game.ui.dlg); i++) { if (game.ui.dlg) t.dlgDone(); t.frames(3); }
        t.frames(20);
        t.ok(L.on && !!D.lantern().light && game.sky.lampHeld.filter(Boolean).length === 1, 'a Continue at night: up, one light held', D.lantern());
        D.setTime(12); t.frames(40);
        t.ok(!L.on && !D.lantern().light, 'morning: down');
        t.press('tool'); t.frames(10);
        t.ok(L.on, 'raised by hand');
        lanternMod(game).onTitle();
        t.ok(!L.on && !game.sky.lightHeld && !lanternMod(game).body.group.visible && !game.lightSources.some((s) => s.id === 'lantern' && s.on), 'the title: down, its light and its source gone');
      } finally { own(t, false); game.S.tod = tod; D.freezeTime(false); if (game.realms.id !== 'home') await D.realm('home'); }
    }],
    ['Lantern: without it the glowbud door and the wall-lantern only say their line', async (t) => {
      const { game, D } = t;
      try {
        const W = await darkRealm(t);
        if (!W) return;
        own(t, false);
        for (const [id, dir, dist, label, line] of [['r1:g1', 'S', 2.5, 'Look · Glowbud door', 'ui.gate.glowbud_door.no'], ['r1:l1', 'W', 1.5, 'Look · Lantern', 'ui.kindle.no']]) {
          t.eq(lookAt(t, spotOf(game, id), dir, dist), label, id + ': the prompt');
          t.press('interact'); t.frames(2);
          t.eq(JSON.stringify(saidLines(game)), JSON.stringify([text(line)]), id + ': its line');
          t.dlgDone(); t.frames(2); await t.wait(130);
        }
        const st = D.dungeon.state();
        t.ok(!st.doors['r1:g1'] && !st.lanterns['r1:l1'] && !game.lantern.on, 'nothing opened, nothing lit', st);
        // the hum: once per approach, in first person
        const A = t.G.audio, sf = A.sfx, heard = [];
        A.sfx = function (n, o) { heard.push(n); return sf.call(this, n, o); };
        try {
          const g = W.dungeon.ents['r1:g1'], hums = () => heard.filter((n) => n === 'cairnHum').length;
          D.setView('fp');
          D.teleport(11, -13, 0, 0); t.frames(3); heard.length = 0;
          D.teleport(g.x, g.z - 5, 0, 0); t.frames(30);
          t.eq(hums(), 1, 'the shut bud hums once within 6 m');
          D.teleport(11, -13, 0, 0); t.frames(3); D.teleport(g.x, g.z - 5, 0, 0); t.frames(3);
          t.eq(hums(), 2, 'and again on the next approach');
        } finally { A.sfx = sf; }
      } finally { t.dlgDone(); if (game.realms.id !== 'home') await D.realm('home'); }
    }],
    ['Lantern in first person: the bud lies in the lower left quarter of the screen, on wide and tall screens; the hands let go of it for a potion, a talk and an item-get', async (t) => {
      const { game, D } = t, vm = D.vm.module, S = game.S, tod = S.tod;
      try {
        D.setTime(12); D.freezeTime(true); D.setView('fp');
        own(t);
        t.frames(30);
        t.eq(vm.leftBounds(), null, 'lowered: out of view');
        t.press('tool'); t.frames(60);
        const at = [];
        for (const aspect of [null, 21 / 9, 4 / 3, 9 / 19]) {
          const b = vm.leftBounds(aspect);
          at.push({ aspect: aspect ? +aspect.toFixed(2) : 'page', ...b });
          t.ok(!!b && b.x0 >= -1 && b.x1 <= 0 && b.y0 >= -1 && b.y1 <= 0, `the bud inside x −1 … 0, y −1 … 0 (${aspect ? aspect.toFixed(2) : 'this page'})`, b);
          t.ok(!!b && b.y1 - b.y0 > 0.12, 'and big enough to read', b);
        }
        t.note('bud', at);
        t.eq(D.vm().handL, 'item', 'in the left fist');
        S.potions = 1; S.hp = 1; t.press('potion'); t.frames(10);
        t.eq(D.vm().handL, 'prop', 'the potion takes the hand');
        t.frames(80);
        t.eq(D.vm().handL, 'item', 'and gives it back');
        game.ui.say(['Hello.'], {}); t.frames(40);
        t.eq(vm.leftBounds(), null, 'a talk: out of view');
        t.ok(game.lantern.on && !!D.lantern().light, 'its light stays');
        t.dlgDone(); t.frames(20);
      } finally { t.dlgDone(); own(t, false); S.tod = tod; D.freezeTime(false); }
    }],
    ['Lantern in third person: on his belt or held out, within 0.5 m of Pip\'s left side, bobbing as he runs', async (t) => {
      const { game, D } = t, pl = game.player, S = game.S, tod = S.tod, v = new t.THREE.Vector3();
      /** the model's middle in Pip's own frame: + left, up, + ahead */
      const local = () => {
        const g = lanternMod(game).body.group;
        g.updateWorldMatrix(true, true); v.set(0, 0.125, 0).applyMatrix4(g.matrixWorld);
        const dx = v.x - pl.root.position.x, dz = v.z - pl.root.position.z, f = pl.root.rotation.y;
        return { left: dx * Math.cos(f) - dz * Math.sin(f), up: v.y - pl.root.position.y, ahead: dx * Math.sin(f) + dz * Math.cos(f), shown: g.visible };
      };
      const near = (q) => q.shown && q.left > 0.1 && Math.hypot(q.left - 0.2, q.ahead) < 0.5 && q.up > 0.1 && q.up < 0.9;
      try {
        D.setTime(12); D.freezeTime(true); D.setView('tp');
        own(t);
        D.teleport(pl.pos.x, pl.pos.z, 0.7, 0); t.frames(40);
        const belt = local();
        t.press('tool'); t.frames(60);
        const held = local();
        t.note('model', { belt, held });
        t.ok(near(belt), 'lowered: on his belt at his left', belt);
        t.ok(near(held) && held.left > belt.left + 0.08 && held.ahead > belt.ahead + 0.1 && held.up > belt.up + 0.08, 'raised: held out, further left, ahead and up', held);
        let lo = Infinity, hi = -Infinity;
        D.move(0, 1);
        for (let i = 0; i < 60; i++) { t.frames(1); if (i > 20) { const q = local(); lo = Math.min(lo, q.up); hi = Math.max(hi, q.up); t.ok(near(q), 'running: still at his side', q); } }
        D.move(0, 0);
        t.ok(hi - lo > 0.02, 'it bobs with his stride', { lo, hi });
      } finally { D.move(0, 0); own(t, false); S.tod = tod; D.freezeTime(false); D.setView('fp'); }
    }],
  ], { desc: 'S-057 the Glowbud Lantern; S-048 abilities, gate objects and movement hooks: thornvine through the registry, debug_float over sandbox_gates\' gap, the mods reset, the context-first pill', prepare: { view: 'fp', pose: 'spawn', god: true } });
}
