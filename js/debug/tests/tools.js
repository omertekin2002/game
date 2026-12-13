// The `tools` in-page suite (S-048; registered by js/debug/tests.js, only loaded with ?debug=1): abilities, gate objects
// and the movement hooks, end to end.
//   thornvine through the registry: S-013's home brambles are W.gates records; the starter sword bounces with "Too
//     tough for this sword.", the Shiny Sword's third hit opens the ring through game.openGate (the flag, the wither)
//   debug_float crosses the gap (debug realm sandbox_gates): from A's east edge, a sprint and a hop land on the ground
//     (x < 4) without the ability, and on B (x > 4, y ≈ 2) with G.debug.ability('debug_float') and Hop held
//   mods reset: once the ability is gone, player.mods equals the defaults again
//   context-first pill: a test gate type (debug_gate, needs ability:debug_float, toolVerb Use) says its line once per
//     approach without the need, then shows [T] Use · Test gate and the tool press opens it
import { store } from '../../core.js';
import { MOD_DEFAULTS } from '../../player.js';
import { GATES, gateFlag, registerGate, unregisterGate } from '../../gates.js';
import { GATE_OPEN } from '../../gates-mod.js';
import { yawOf } from '../../util.js';
import { shapeDist } from '../../world-collide.js';
import { SAVE_KEY } from '../../data.js';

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
  ], { desc: 'S-048 abilities, gate objects and movement hooks: thornvine through the registry, debug_float over sandbox_gates\' gap, the mods reset, the context-first pill', prepare: { view: 'fp', pose: 'spawn', god: true } });
}
