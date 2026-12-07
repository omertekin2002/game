// The enemy archetype registry (S-040, js/ai/) and the ENEMY table that names it: every species runs a registered
// archetype, overrides only params its module has, shows its attack ≥ 0.55 s before it can hurt, and carries its realm,
// gems and poof colour. The boss defs (S-043, S-044, js/boss/) obey the bout grammar, keep the Catchers' shipped numbers
// and HP by count, and the move runner picks as the shipped pickAttack did. Bible: docs/roadmap/bible/creatures.md#tests, #boss-grammar. Run with `bun test`.
// The modules (through js/core.js) read `window` and `location` when they are imported, so small stand-ins are installed
// first and taken away again after the last test.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { BOSSES, ENEMY, GEMS, PLACED_ARCHETYPES, PLUSHIES, REMATCH, plushieRows, rematch } from '../js/data.js';
import { actors as TA } from '../js/tune.js';

// the ENEMY ids before anything in this file runs: what ships (no debug test species, S-041)
const SHIPPED = Object.keys(ENEMY);

const NAMES = ['window', 'location'];
let before = [];
let AI, NEUTRAL, registerArchetype, paramsOf, TS, burrower, splitter, swarm, turret, lights, core, BOSS_DEFS, BOSS_MODS, registerBoss, unregisterBoss, MoveRunner, GROUPS, hp, hpMax, startHp, registry, scenes;

beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  ({ AI, NEUTRAL, registerArchetype, paramsOf } = await import('../js/ai/index.js'));
  burrower = await import('../js/ai/burrower.js');
  splitter = await import('../js/ai/splitter.js');
  swarm = await import('../js/ai/swarm.js');
  turret = await import('../js/ai/turret.js');
  core = await import('../js/core.js');
  lights = await import('../js/lights-mod.js');
  ({ BOSS_DEFS, BOSS_MODS, registerBoss, unregisterBoss, GROUPS, hp, hpMax, startHp } = await import('../js/boss/defs.js'));
  registry = await import('../js/content/registry.js');
  scenes = await import('../js/scenes.js');
  ({ MoveRunner } = await import('../js/boss/runner.js'));
  TS = await import('../js/ai/test-species.js');   // installs the debug test species into ENEMY (taken out again below)
});
afterAll(() => {
  for (const id of Object.keys(TS.TEST_SPECIES)) delete ENEMY[id];
  for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; }
});

// the shipped species (the debug test species, realm 'debug', are checked on their own below)
const TYPES = SHIPPED.filter((ty) => ENEMY[ty].realm !== 'debug');
const HOOKS = Object.keys({ windup: 1, armed: 1, onAttackStart: 1, lead: 1, onWind: 1, onBlocked: 1, hurtsOnContact: 1, guarding: 1, onHit: 1, emergeFx: 1, emergeScale: 1, targetable: 1, onPoof: 1,
  hittable: 1, focus: 1, parts: 1, hitPart: 1, whileAnnounce: 1, anchored: 1, noticeRange: 1, gems: 1, onRemove: 1 });
/** an enemy stand-in for the hooks that only read params */
const stub = (type) => ({ type, def: ENEMY[type], p: paramsOf(type), state: 'idle' });

describe('ENEMY entries', () => {
  test('every entry names a registered archetype', () => {
    for (const ty of TYPES) expect({ ty, archetype: ENEMY[ty].archetype, registered: !!AI[ENEMY[ty].archetype] }).toEqual({ ty, archetype: ENEMY[ty].archetype, registered: true });
  });
  test('every params key exists in its module\'s defaults', () => {
    for (const ty of TYPES) {
      const d = AI[ENEMY[ty].archetype].defaults;
      expect(typeof ENEMY[ty].params).toBe('object');
      for (const k of Object.keys(ENEMY[ty].params)) expect({ ty, k, known: k in d }).toEqual({ ty, k, known: true });
    }
  });
  test('realm, gems, poof and model are present', () => {
    for (const ty of TYPES) {
      const e = ENEMY[ty];
      expect({ ty, realm: typeof e.realm, model: typeof e.model, poof: Number.isInteger(e.poof) }).toEqual({ ty, realm: 'string', model: 'string', poof: true });
      expect(e.gems.chance).toBeGreaterThan(0);
      expect(e.gems.chance).toBeLessThanOrEqual(1);
      expect(e.gems.values.length).toBeGreaterThan(0);
      for (const v of e.gems.values) expect(Number.isInteger(v) && v > 0).toBe(true);
    }
  });
  test('the six home species keep the shipped drop, poof colours and realm', () => {
    const poof = { slime: 0xc8f0a0, mushroom: 0xffd0c8, bat: 0xd8c0f0, bee: 0xfff0a0, crab: 0xffc8a0, snowpuff: 0xffffff };
    for (const [ty, col] of Object.entries(poof)) {
      expect({ ty, poof: ENEMY[ty].poof, realm: ENEMY[ty].realm, model: ENEMY[ty].model, params: ENEMY[ty].params }).toEqual({ ty, poof: col, realm: 'home', model: ty, params: {} });
      expect(ENEMY[ty].gems).toEqual({ chance: 0.45, values: [1, 1, 3, 3, 5] });
    }
    expect(GEMS).toEqual({ chance: 0.45, values: [1, 1, 3, 3, 5] });
  });
  test('the six home species run the shipped archetypes', () => {
    const want = { slime: 'hopper', mushroom: 'shooter', bat: 'swooper', bee: 'diver', crab: 'charger', snowpuff: 'lobber' };
    for (const [ty, a] of Object.entries(want)) expect({ ty, a: ENEMY[ty].archetype }).toEqual({ ty, a });
  });
});

describe('telegraph lead', () => {
  test('every attack shows ≥ 0.55 s before it can hurt (wind-up + the lead hook)', () => {
    for (const ty of TYPES) {
      const m = AI[ENEMY[ty].archetype], e = stub(ty);
      const lead = m.hooks.windup(e) + m.hooks.lead(e);
      expect({ ty, lead, ok: lead >= 0.55 - 1e-9 }).toEqual({ ty, lead, ok: true });
    }
  });
  test("the hopper's lead is its crouch plus harmGate (TA.slimeHopGate): the hop hurts only after harmGate in the air", () => {
    const e = stub('slime'), h = AI.hopper.hooks;
    expect(e.p.harmGate).toBe(TA.slimeHopGate);
    expect(h.lead(e)).toBe(TA.slimeHopGate);
    expect(h.windup(e) + h.lead(e)).toBeGreaterThanOrEqual(0.55 - 1e-9);
    Object.assign(e, { hopAttack: true, hopT: e.p.harmGate - 0.01 });
    expect(!!h.hurtsOnContact(e, 'hop')).toBe(false);
    e.hopT = e.p.harmGate;
    expect(!!h.hurtsOnContact(e, 'hop')).toBe(true);
    e.hopAttack = false;                     // an approach hop never hurts
    expect(!!h.hurtsOnContact(e, 'hop')).toBe(false);
  });
});

describe('boss defs (S-043, S-044)', () => {
  test('the three Catchers have defs, in SEED_ORDER, each for its home arena with its Starseed', () => {
    expect(Object.keys(BOSS_DEFS)).toEqual(['woods', 'peaks', 'shores']);
    expect(Object.keys(BOSS_MODS)).toEqual(['woods', 'peaks', 'shores']);
    for (const [id, d] of Object.entries(BOSS_DEFS)) {
      expect({ id, realm: d.realm, anchor: d.arena.anchor, seed: d.reward.seed }).toEqual({ id, realm: 'home', anchor: id, seed: id });
      expect({ id, name: d.name, title: d.title, hp: d.hp, model: d.model }).toEqual({ id, name: BOSSES[id].name, title: BOSSES[id].title, hp: BOSSES[id].hp, model: BOSSES[id].key });
    }
  });
  test('the bout grammar: damaging moves tell ≥ 0.55 s with at most two threats; an opening needs no tool', () => {
    for (const [id, def] of Object.entries(BOSS_DEFS)) {
      for (const [n, m] of Object.entries(def.moves)) {
        if (m.dmg > 0) expect({ id, n, wind: m.wind >= 0.55, threats: m.threats <= 2 }).toEqual({ id, n, wind: true, threats: true });
      }
      expect({ id, open: Object.values(def.moves).some((m) => m.open > 0 && !m.tool) }).toEqual({ id, open: true });
    }
  });
  test('phase tables name only defined moves, each predicate is in the module, each move has a start', () => {
    for (const [id, def] of Object.entries(BOSS_DEFS)) {
      const mod = BOSS_MODS[id];
      expect(def.phases.length).toBeGreaterThan(0);
      for (const p of def.phases) {
        expect(p.below).toBeGreaterThan(0);
        expect(p.below).toBeLessThanOrEqual(1);
        for (const [n, w, pred] of p.table) {
          expect({ id, n, defined: !!def.moves[n], w: w >= 0 }).toEqual({ id, n, defined: true, w: true });
          if (pred) expect({ id, pred, fn: typeof mod.predicates[pred] }).toEqual({ id, pred, fn: 'function' });
        }
      }
      for (const n of Object.keys(def.moves)) expect({ id, n, start: typeof mod.moves[n].start }).toEqual({ id, n, start: 'function' });
      expect(Array.isArray(def.cool) || Array.isArray(TA.cool[def.cool])).toBe(true);
    }
  });
  test("Grumble's def keeps the shipped numbers (BOSSES.woods, TUNE.actors, creatures.md#boss-grumble)", () => {
    const d = BOSS_DEFS.woods;
    expect({ name: d.name, title: d.title, hp: d.hp, model: d.model }).toEqual({ name: BOSSES.woods.name, title: BOSSES.woods.title, hp: BOSSES.woods.hp, model: BOSSES.woods.key });
    expect({ kind: d.kind, height: d.height, r: d.r, enrageAt: d.enrageAt }).toEqual({ kind: 'bout', height: 3.4, r: 1.35, enrageAt: 0.5 });
    expect(TA.cool[d.cool]).toEqual([1.8, 2.8]);
    expect(TA.minions).toBe(1);
    expect(d.phases).toEqual([{ below: 1.0, table: [['stomp', 45], ['spores', 35], ['summon', 20, 'minionsBelow']] }]);
    expect(Object.keys(d.moves)).toEqual(['stomp', 'spores', 'summon']);
    expect(d.moves.stomp).toMatchObject({ wind: 0.55, recover: 0.8, open: 0.8 });
    expect(d.moves.spores).toMatchObject({ wind: 0.55, recover: 0.7, open: 0 });
    expect(d.moves.summon).toMatchObject({ wind: 0.9, recover: 0.6, dmg: 0 });
    expect(Object.keys(BOSS_MODS.woods.states).sort()).toEqual(['recover', 'sporeWind', 'stompAir', 'stompCrouch', 'summon', 'walk']);
  });
  test("Pinch's and Frostbun's defs keep the shipped numbers (TUNE.actors, creatures.md#boss-pinch, #boss-frostbun)", () => {
    const p = BOSS_DEFS.shores, f = BOSS_DEFS.peaks;
    expect({ kind: p.kind, height: p.height, r: p.r, enrageAt: p.enrageAt, cool: p.cool }).toEqual({ kind: 'bout', height: 2.4, r: 1.55, enrageAt: 0.5, cool: 'shores' });
    expect({ kind: f.kind, height: f.height, r: f.r, enrageAt: f.enrageAt, cool: f.cool }).toEqual({ kind: 'bout', height: 4.2, r: 1.35, enrageAt: 0.5, cool: 'peaks' });
    expect(TA.cool.shores).toEqual([1.4, 2.2]);
    expect(TA.cool.peaks).toEqual([1.5, 2.4]);
    expect(p.phases).toEqual([{ below: 1.0, table: [['charge', 42], ['bubbles', 33], ['snap', 40, 'snapNear'], ['snap', 15, 'snapFar']] }]);
    expect(f.phases).toEqual([{ below: 1.0, table: [['leap', 42], ['throw', 33], ['slide', 25]] }]);
    expect(Object.keys(p.moves)).toEqual(['charge', 'bubbles', 'snap']);
    expect(Object.keys(f.moves)).toEqual(['leap', 'throw', 'slide']);
    expect(p.moves.charge).toMatchObject({ telegraph: 'stripe', wind: 0.8, open: 1.2 });
    expect(p.moves.bubbles).toMatchObject({ telegraph: 'fan', wind: TA.bubbleWind, act: 1.2 });
    expect(p.moves.snap).toMatchObject({ telegraph: 'stripe', wind: TA.snapWind, act: TA.snap[3] });
    expect(f.moves.leap).toMatchObject({ telegraph: 'disc', open: 0.9 });
    expect(f.moves.leap.wind).toBeCloseTo(0.45 + 1.15, 9);   // the crouch, then the air (1.15 s calm)
    expect(f.moves.throw).toMatchObject({ telegraph: 'fan', wind: TA.throwWind });
    expect(f.moves.slide).toMatchObject({ telegraph: 'stripe', wind: TA.slideWind, act: TA.slide[1], open: TA.slide[2] });
    // every shipped state name is kept (tests and the HUD read boss.state)
    expect(Object.keys(BOSS_MODS.shores.states).sort()).toEqual(['bubbleWind', 'bubbles', 'charge', 'chargeWind', 'recover', 'snap', 'snapWind', 'stunned', 'walk']);
    expect(Object.keys(BOSS_MODS.peaks.states).sort()).toEqual(['air', 'crouch', 'recover', 'slide', 'slideWind', 'throwWind', 'walk']);
  });
  test('registerBoss refuses a def the runner could not run', () => {
    const mod = { moves: { a: { start() {} } }, states: {}, predicates: { yes: () => true } };
    const def = (o) => ({ id: 'test_boss', moves: { a: { wind: 0.6 } }, phases: [{ below: 1, table: [['a', 1]] }], ...o });
    try {
      expect(() => registerBoss(def({ phases: [{ below: 1, table: [['b', 1]] }] }), mod)).toThrow();
      expect(() => registerBoss(def({ phases: [{ below: 1, table: [['a', 1, 'nope']] }] }), mod)).toThrow();
      expect(() => registerBoss(def({ moves: { a: {}, c: {} } }), mod)).toThrow();
      expect(() => registerBoss(def({ phases: [] }), mod)).toThrow();
      expect(() => registerBoss(def({ id: '' }), mod)).toThrow();
      expect(() => registerBoss(def(), { moves: mod.moves })).toThrow();
      expect(BOSS_DEFS.test_boss).toBeUndefined();
      expect(registerBoss(def({ phases: [{ below: 1, table: [['a', 1, 'yes']] }] }), mod).id).toBe('test_boss');
      expect(BOSS_MODS.test_boss).toBe(mod);
      expect(registry.BOSS_KEYS.has('test_boss')).toBe(true);
    } finally { unregisterBoss('test_boss'); }
    expect(BOSS_DEFS.test_boss).toBeUndefined();
    expect(registry.BOSS_KEYS.has('test_boss')).toBe(false);
  });
  test('S-045: the Catchers hand over through their shipped scenes and carry the shipped PLUSHIES rows and REMATCH', () => {
    for (const id of ['woods', 'peaks', 'shores']) {
      const d = BOSS_DEFS[id];
      expect(d.handover).toEqual({ scene: 'handover-' + id, reward: { seed: id }, sit: 'dizzy' });
      expect(scenes.getScene(d.handover.scene)).not.toBeNull();
      expect(d.plushie).toBe(PLUSHIES.find((p) => p.boss === id));
      expect(d.rematch).toEqual({ ...REMATCH, verb: 'Wake' });
      expect(d.after).toBeUndefined();   // a Catcher talks from CATCHER_TALK and naps in its arena
      expect(registry.BOSS_KEYS.has(id)).toBe(true);
      expect(registry.PLUSH_IDS.has(id)).toBe(true);
    }
    // the registered Catchers change no shop or rematch rule: the shipped three rows, the shipped three rematches
    expect(plushieRows()).toEqual(PLUSHIES);
    expect(rematch.total()).toBe(3);
  });
  test('S-045: a def with handover.lines registers its built handover-<short> scene; unregisterBoss takes it all back', () => {
    const mod = { moves: { a: { start() {} } }, states: {} };
    const def = (o) => ({ id: 'test:dummy', realm: 'sandbox', name: 'Test Dummy', model: 'boss_shroom', hp: 40, moves: { a: { wind: 0.6 } }, phases: [{ below: 1, table: [['a', 1]] }],
      handover: { lines: ['home.handover.woods.1', 'home.handover.woods.2', 'home.handover.woods.3'], reward: { flag: 'test:dummyReward' }, sit: 'dizzy' },
      plushie: { name: 'Test Dummy plushie', desc: 'Soft.', got: 'A plushie!' }, rematch: { hpK: 1.25, enrage: 0.75, gems: 60 }, ...o });
    expect(() => registerBoss(def({ handover: { lines: ['a', 'b'] } }), mod)).toThrow();   // three lines or a scene
    expect(() => registerBoss(def({ rematch: { gems: 60 } }), mod)).toThrow();             // hpK and enrage too
    expect(BOSS_DEFS['test:dummy']).toBeUndefined();
    try {
      registerBoss(def(), mod);
      const sc = scenes.getScene('handover-dummy');
      expect(sc && sc.cast).toEqual({ dummy: 'boss:test:dummy' });
      expect(registry.BOSS_KEYS.has('test:dummy') && registry.PLUSH_IDS.has('test:dummy')).toBe(true);
      expect(startHp(BOSS_DEFS['test:dummy'], {}, true)).toBe(50);   // round(1.25 × 40)
      expect(rematch.hp('test:dummy')).toBe(50);
      expect(() => registerBoss(def({ id: 'other:dummy' }), mod)).toThrow();   // handover-dummy is taken
    } finally { unregisterBoss('test:dummy'); }
    expect(scenes.getScene('handover-dummy')).toBeNull();
    expect(registry.BOSS_KEYS.has('test:dummy') || registry.PLUSH_IDS.has('test:dummy')).toBe(false);
    expect(BOSS_DEFS['other:dummy']).toBeUndefined();
  });
});

describe('HP by count (S-044, creatures.md#hp-formula)', () => {
  const ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  test('three fixture defs in a test group: 74, 82, 90 in all six calm orders; hpMax 90', () => {
    const keys = ['t1:a', 't2:b', 't3:c'];
    GROUPS.testGroup = keys;
    try {
      const defs = keys.map((id) => ({ id, hp: { base: 74, perCalmed: 8, group: 'testGroup' } }));
      for (const order of ORDERS) {
        const S = { bosses: {} }, got = [];
        for (const i of order) { got.push(hp(defs[i], S)); S.bosses[defs[i].id] = true; }
        expect({ order, got }).toEqual({ order, got: [74, 82, 90] });
      }
      for (const d of defs) expect(hpMax(d)).toBe(90);
      // its own calm never counts (a rematch's save has it), nor does a key outside the group
      expect(hp(defs[0], { bosses: { 't1:a': true, woods: true } })).toBe(74);
      expect(hp(defs[0], null)).toBe(74);
    } finally { delete GROUPS.testGroup; }
  });
  test('the Act II Wardens group is systems #ids boss keys; Old Gloop (hp null) still counts for the others', () => {
    expect(GROUPS.act2Wardens).toEqual(['whistlehollow:mossmantle', 'undertow_grotto:gloop', 'granary_vaults:honksworth']);
    const moss = { id: 'whistlehollow:mossmantle', hp: { base: 74, perCalmed: 8, group: 'act2Wardens' } };
    const gloop = { id: 'undertow_grotto:gloop', hp: null };
    expect(hp(gloop, { bosses: {} })).toBeNull();
    expect(hpMax(gloop)).toBeNull();
    expect(hp(moss, { bosses: { 'undertow_grotto:gloop': true } })).toBe(82);
    expect(hp(moss, { bosses: { 'undertow_grotto:gloop': true, 'granary_vaults:honksworth': true } })).toBe(90);
    expect(hpMax(moss)).toBe(90);
  });
  test('the Catchers: 48 / 48 / 50 whatever the save, rematch 60 / 60 / 63 (data.js rematch.hp agrees)', () => {
    const all = { bosses: { woods: true, shores: true, peaks: true } };
    const first = Object.fromEntries(['woods', 'shores', 'peaks'].map((id) => [id, [hp(BOSS_DEFS[id], { bosses: {} }), hp(BOSS_DEFS[id], all), startHp(BOSS_DEFS[id], all)]]));
    expect(first).toEqual({ woods: [48, 48, 48], shores: [48, 48, 48], peaks: [50, 50, 50] });
    const re = Object.fromEntries(['woods', 'shores', 'peaks'].map((id) => [id, [hpMax(BOSS_DEFS[id]), startHp(BOSS_DEFS[id], all, true), rematch.hp(id)]]));
    expect(re).toEqual({ woods: [48, 60, 60], shores: [48, 60, 60], peaks: [50, 63, 63] });
  });
});

describe('the move runner (S-043)', () => {
  const G = () => core.G;
  let had, rnd;
  const boss = (o = {}) => ({ hp: 48, maxHp: 48, cool: 0, forceAtk: null, ...o });
  const minions = (n) => { G().game = { enemies: Array.from({ length: n }, () => ({ minion: true, alive: true })) }; };
  beforeAll(() => { had = G().game; rnd = Math.random; });
  afterAll(() => { G().game = had; Math.random = rnd; });
  /** pick with Math.random fixed at r → { name, calls } */
  const pickAt = (run, r) => {
    let calls = 0;
    Math.random = () => { calls++; return r; };
    try { return { name: run.pick(), calls }; } finally { Math.random = rnd; }
  };
  test('a weighted draw with one Math.random() call, as the shipped pickAttack (stomp 45, spores 35, summon 20)', () => {
    minions(0);
    const run = new MoveRunner(boss(), BOSS_DEFS.woods, BOSS_MODS.woods);
    expect(pickAt(run, 0)).toEqual({ name: 'stomp', calls: 1 });
    expect(pickAt(run, 0.449)).toEqual({ name: 'stomp', calls: 1 });
    expect(pickAt(run, 0.451)).toEqual({ name: 'spores', calls: 1 });
    expect(pickAt(run, 0.799)).toEqual({ name: 'spores', calls: 1 });
    expect(pickAt(run, 0.801)).toEqual({ name: 'summon', calls: 1 });
    expect(pickAt(run, 0.999)).toEqual({ name: 'summon', calls: 1 });
  });
  test('summon weighs 0 while TA.minions minions are about (minionsBelow)', () => {
    minions(TA.minions);
    const run = new MoveRunner(boss(), BOSS_DEFS.woods, BOSS_MODS.woods);
    expect(pickAt(run, 0.999).name).toBe('spores');
    expect(pickAt(run, 0.56).name).toBe('stomp');    // of 45 + 35 + 0 = 80: 44.8 is stomp's
    expect(pickAt(run, 0.57).name).toBe('spores');   // 45.6 is past it
  });
  test('a queued debug move comes first, once, even at weight 0; a move outside the table falls through to the draw', () => {
    minions(TA.minions);
    const b = boss({ forceAtk: 'summon' }), run = new MoveRunner(b, BOSS_DEFS.woods, BOSS_MODS.woods);
    expect(pickAt(run, 0)).toEqual({ name: 'summon', calls: 0 });
    expect(b.forceAtk).toBeNull();
    expect(pickAt(run, 0).name).toBe('stomp');
    b.forceAtk = 'charge';
    expect(pickAt(run, 0)).toEqual({ name: 'stomp', calls: 1 });
    expect(b.forceAtk).toBeNull();
  });
  test('zero-weight rows are skipped (even at r = 0); when every predicate rejects its move, pick and attack return null', () => {
    const started = [];
    const mod = { moves: { a: { start() { started.push('a'); } }, b: { start() { started.push('b'); } } }, states: {}, predicates: { no: () => false } };
    const b = boss();
    const rSkip = new MoveRunner(b, { cool: [1, 2], phases: [{ below: 1, table: [['a', 10, 'no'], ['b', 10]] }] }, mod);
    expect(pickAt(rSkip, 0)).toEqual({ name: 'b', calls: 1 });
    const rNone = new MoveRunner(b, { cool: [1, 2], phases: [{ below: 1, table: [['a', 10, 'no'], ['b', 0]] }] }, mod);
    expect(pickAt(rNone, 0)).toEqual({ name: null, calls: 0 });
    expect(rNone.attack({})).toBeNull();
    expect(started).toEqual([]);
  });
  test('cool-down and phases: ready() counts b.cool down; the phase is the smallest `below` still ≥ hp / maxHp', () => {
    const b = boss({ cool: 0.1 }), run = new MoveRunner(b, BOSS_DEFS.woods, BOSS_MODS.woods);
    expect(run.cool).toEqual(TA.cool.woods);
    expect(run.ready(0.05)).toBe(false);
    expect(run.ready(0.05)).toBe(true);
    const two = { cool: [1, 2], phases: [{ below: 1, table: [['a', 1]] }, { below: 0.5, table: [['b', 1]] }] };
    const r2 = new MoveRunner(b, two, BOSS_MODS.woods);
    expect(r2.cool).toEqual([1, 2]);
    b.hp = 48; expect(r2.phase()).toBe(two.phases[0]);
    b.hp = 25; expect(r2.phase()).toBe(two.phases[0]);
    b.hp = 24; expect(r2.phase()).toBe(two.phases[1]);
    b.hp = 1; expect(r2.phase()).toBe(two.phases[1]);
    // listed low threshold first: the same choice
    const up = { cool: [1, 2], phases: [two.phases[1], two.phases[0]] }, r3 = new MoveRunner(b, up, BOSS_MODS.woods);
    b.hp = 48; expect(r3.phase()).toBe(two.phases[0]);
    b.hp = 25; expect(r3.phase()).toBe(two.phases[0]);
    b.hp = 24; expect(r3.phase()).toBe(two.phases[1]);
    // above every threshold (no `below` reaches hp / maxHp): the top one
    const low = { cool: [1, 2], phases: [{ below: 0.5, table: [['b', 1]] }, { below: 0.8, table: [['a', 1]] }] }, r4 = new MoveRunner(b, low, BOSS_MODS.woods);
    b.hp = 48; expect(r4.phase()).toBe(low.phases[1]);
  });
});

describe("Pinch's near / far snap (S-044)", () => {
  let rnd;
  beforeAll(() => { rnd = Math.random; });
  afterAll(() => { Math.random = rnd; });
  /** the shipped Boss.pickAttack over aiCrab's table at Pip distance d, with Math.random fixed at r */
  const shipped = (d, r) => {
    const table = [['charge', 42], ['bubbles', 33], ['snap', d < 4.5 ? 40 : 15]];
    let x = r * table.reduce((s, t) => s + t[1], 0);
    for (const [n, w] of table) { x -= w; if (x <= 0) return n; }
    return table[0][0];
  };
  test('two rows pick exactly as the shipped one row did, with one Math.random() call, near and far', () => {
    for (const d of [1, 4.4, 4.5, 9]) {
      const b = { hp: 48, maxHp: 48, cool: 0, forceAtk: null, dist: () => d }, run = new MoveRunner(b, BOSS_DEFS.shores, BOSS_MODS.shores);
      for (let i = 0; i <= 200; i++) {
        const r = i / 200;
        let calls = 0;
        Math.random = () => { calls++; return r; };
        let name;
        try { name = run.pick(); } finally { Math.random = rnd; }
        expect({ d, r, name, calls }).toEqual({ d, r, name: shipped(d, r), calls: 1 });
      }
    }
  });
});

describe('archetype modules', () => {
  test('defaults are the shipped TUNE.actors numbers (wind-up, reach)', () => {
    for (const ty of TYPES) {
      const m = AI[ENEMY[ty].archetype], e = stub(ty);
      expect({ ty, wind: m.hooks.windup(e) }).toEqual({ ty, wind: TA.windup[ty] });
      expect({ ty, reach: e.p.reach ?? e.p.range }).toEqual({ ty, reach: TA.reach[ty] });
    }
    expect(AI.lobber.defaults.snowK).toBe(TA.snowK);
    expect(AI.lobber.defaults.flight).toEqual(TA.snowT);
  });
  test('each module has the shape Enemy reads', () => {
    for (const m of Object.values(AI)) {
      expect(typeof m.update).toBe('function');
      expect(typeof m.render).toBe('function');
      expect(typeof m.init).toBe('function');
      expect(m.attack.states).toContain(m.attack.wind);
      expect(typeof m.attack.kind).toBe('string');
      expect(m.glint.length).toBe(3);
      expect(m.hurtY.length).toBe(2);
      expect(m.hurtY[1]).toBeGreaterThan(m.hurtY[0]);
      expect(m.aura.length).toBe(3);
      for (const h of HOOKS) expect({ id: m.id, h, fn: typeof m.hooks[h] }).toEqual({ id: m.id, h, fn: 'function' });
      expect(typeof m.ranges).toBe('object');
    }
  });
  test('only the shipped species-specific rules are hooked', () => {
    expect(!!AI.charger.hooks.guarding({ ...stub('crab'), state: 'charge', facing: 0 }, 0.5)).toBe(true);
    expect(!!AI.charger.hooks.guarding({ ...stub('crab'), state: 'charge', facing: 0 }, 1.5)).toBe(false);
    expect(!!AI.charger.hooks.guarding({ ...stub('crab'), state: 'idle', facing: 0 }, 0)).toBe(false);
    expect(!!AI.charger.hooks.guarding({ ...stub('crab'), p: { ...paramsOf('crab'), guard: false }, state: 'charge', facing: 0 }, 0)).toBe(false);
    for (const id of ['hopper', 'shooter', 'swooper', 'diver', 'lobber', 'burrower', 'splitter', 'kiter']) expect(AI[id].hooks.guarding).toBe(NEUTRAL.guarding);
    for (const id of ['hopper', 'shooter', 'swooper', 'diver', 'charger', 'lobber']) {
      expect(AI[id].hooks.targetable).toBe(NEUTRAL.targetable);
      expect(AI[id].hooks.onPoof).toBe(NEUTRAL.onPoof);
    }
    expect(paramsOf('snowpuff')).toMatchObject({ groundMove: true, groundHit: true, alt: 0.35 });
    expect(paramsOf('bat')).toMatchObject({ alt: 1.5, spawnEmerge: 'sky' });
    expect(paramsOf('bee')).toMatchObject({ alt: 1.0, spawnEmerge: 'sky', bushy: true });
    expect(paramsOf('crab')).toMatchObject({ waterEmerge: true, guard: true });
    expect(paramsOf('nope')).toEqual({});
  });
  test('registerArchetype completes the hooks from NEUTRAL and needs an id, update and render', () => {
    const m = registerArchetype({ id: 'test_dummy', update() {}, render() {}, hooks: { lead: () => 0.2 } });
    try {
      expect(AI.test_dummy).toBe(m);
      expect(m.hooks.lead()).toBe(0.2);
      expect(m.hooks.armed()).toBe(true);
      expect(m.hooks.emergeScale()).toBeNull();
      expect(m.hooks.emergeFx()).toBe(false);
      expect(m.hooks.windup({ p: { windup: 0.6 } })).toBe(0.6);
    } finally { delete AI.test_dummy; }
    expect(() => registerArchetype({ update() {}, render() {} })).toThrow();
    expect(() => registerArchetype({ id: 'x' })).toThrow();
  });
});

// S-041: the four new archetypes, their debug test species and what keeps those out of a player's game
const RANGE_IDS = ['burrower', 'shield', 'splitter', 'kiter'];
const stubOf = (id, params = {}) => ({ p: { ...AI[id].defaults, ...params }, state: 'idle', facing: 0, r: 0.45 });

describe('S-041 archetypes', () => {
  test('defaults are creatures.md#archetype-table\'s numbers, and tier defaults to 1', () => {
    expect(AI.burrower.defaults).toMatchObject({ moundSpeed: 3.0, ringR: 1.3, tell: 0.75, lock: 0.25, popDmg: 1, exposed: 1.4, dive: 0.4, reach: 8, anyGround: false, tier: 1 });
    expect(AI.shield.defaults).toMatchObject({ turn: 120, bashWind: 0.65, bash: 1.8, bashT: 0.25, guardArc: 60, stagger: 1.0, tier: 1 });
    expect(AI.splitter.defaults).toMatchObject({ childType: 'slime', n: 2, childHp: 1, childEmerge: 0.7, tier: 1 });
    expect(AI.kiter.defaults).toMatchObject({ band: [6, 10], retreat: 3.2, throwWind: 0.60, shotSpeed: 9, lob: false, volley: 1, cornerT: 0.5, dizzy: 1.6, tier: 1 });
  });
  test('the allowed ranges: tell 0.70-0.95, turn 90-150, n 2-3, retreat 2.6-3.6, each holding its default', () => {
    expect(AI.burrower.ranges).toEqual({ tell: [0.70, 0.95] });
    expect(AI.shield.ranges).toEqual({ turn: [90, 150] });
    expect(AI.splitter.ranges).toEqual({ n: [2, 3] });
    expect(AI.kiter.ranges).toEqual({ retreat: [2.6, 3.6] });
    for (const m of Object.values(AI)) for (const [k, [lo, hi]] of Object.entries(m.ranges)) {
      expect({ id: m.id, k, known: k in m.defaults, ok: lo <= m.defaults[k] && m.defaults[k] <= hi }).toEqual({ id: m.id, k, known: true, ok: true });
    }
  });
  test('every species (shipped and test) sets a ranged param only inside its range', () => {
    for (const [ty, e] of Object.entries(ENEMY)) {
      const R = AI[e.archetype].ranges;
      for (const [k, v] of Object.entries(e.params || {})) if (R[k]) expect({ ty, k, v, ok: v >= R[k][0] && v <= R[k][1] }).toEqual({ ty, k, v, ok: true });
    }
  });
  test('each draws its tell ≥ 0.55 s before it can hurt (wind-up + lead), also at the bottom of its range', () => {
    for (const id of RANGE_IDS) {
      const h = AI[id].hooks, e = stubOf(id);
      expect({ id, ok: h.windup(e) + h.lead(e) >= 0.55 - 1e-9 }).toEqual({ id, ok: true });
    }
    expect(AI.burrower.hooks.windup(stubOf('burrower', { tell: 0.70 }))).toBeGreaterThanOrEqual(0.55);
    expect(AI.splitter.hooks.windup(stubOf('splitter')) + AI.splitter.hooks.lead(stubOf('splitter'))).toBeCloseTo(0.55, 9);   // the hopper's
  });
  test('burrower: targetable only while exposed; it surfaces only on soft walkable ground, off decks, water and towns', () => {
    const h = AI.burrower.hooks, e = stubOf('burrower');
    for (const [state, ok] of [['travel', false], ['tell', false], ['announce', false], ['dive', false], ['exposed', true]]) expect({ state, t: !!h.targetable({ ...e, state }) }).toEqual({ state, t: ok });
    // a stand-in world: 64 × 64 cells, one sand cell at (5, 5), a bridge at x 20, water below z −20, home's village at x < −10
    const n = 64, half = 32, splatA = new Float32Array(n * n * 4);
    const W = {
      realm: 'home', regions: [{ id: 'village' }, { id: 'woods' }], bridges: [{}], n, half, splatA,
      regionAt: (x) => (x < -10 ? 0 : 1), walkable: (x, z) => z > -20, hAt: (x, z) => (z > -20 ? 1 : -1),
      bridgeAt: (x) => (Math.abs(x - 20) < 1 ? 0 : null), ground: () => 1,
      splatK(x, z) { return Math.round(z + half) * n + Math.round(x + half); },
    };
    splatA[W.splatK(5, 5) * 4 + 3] = 1;
    const P = AI.burrower.defaults, any = { ...P, anyGround: true };
    expect(burrower.canSurface(W, 5, 5, P)).toBe(true);           // sand
    expect(burrower.canSurface(W, 6, 6, P)).toBe(false);          // grass
    expect(burrower.canSurface(W, 6, 6, any)).toBe(true);         // anyGround
    expect(burrower.canSurface(W, 20, 6, any)).toBe(false);       // a bridge deck
    expect(burrower.canSurface(W, 6, -25, any)).toBe(false);      // water
    expect(burrower.canSurface(W, 1, 6, any)).toBe(false);        // 11 m from the village
    expect(burrower.canSurface(W, 3, 6, any)).toBe(true);         // 13 m from it
    W.ground.soft = (x, z) => x === 6 && z === 6;                 // a realm's soft earth
    expect(burrower.canSurface(W, 6, 6, P)).toBe(true);
    // a small town (r = 2 m) centred 9 m away at 22.5° off-axis (between the old 8-ray / 2-ring samples) is caught
    const tx = 9 * Math.sin(Math.PI / 8), tz = 9 * Math.cos(Math.PI / 8);
    const W2 = { ...W, realm: 'act2', regions: [{ id: 'wild' }, { id: 'hamlet', town: true }], regionAt: (x, z) => (Math.hypot(x - tx, z - tz) <= 2 ? 1 : 0) };
    expect(burrower.nearTown(W2, 0, 0)).toBe(true);
    expect(burrower.canSurface(W2, 0, 0, any)).toBe(false);
    // cell bounds check: a town cell at (8, -8) covers [7.5, 8.5] × [-8.5, -7.5], whose corner (8.5, -8.5) is 11.71 m from (16.51, -16.99)
    const W3 = { ...W, size: n - 1, realm: 'act2', regions: [{ id: 'wild' }, { id: 'hamlet', town: true }], regionAt: (x, z) => (Math.round(x) === 8 && Math.round(z) === -8 ? 1 : 0) };
    expect(burrower.nearTown(W3, 16.51, -16.99)).toBe(true);
    expect(burrower.canSurface(W3, 16.51, -16.99, any)).toBe(false);
  });
  test('shield: a hit within ±guardArc of its facing is guarded; behind or staggered it is not', () => {
    const h = AI.shield.hooks, D2R = Math.PI / 180, e = stubOf('shield');
    expect(!!h.guarding(e, 0)).toBe(true);
    expect(!!h.guarding(e, 59 * D2R)).toBe(true);
    expect(!!h.guarding(e, -59 * D2R)).toBe(true);
    expect(!!h.guarding(e, 61 * D2R)).toBe(false);
    expect(!!h.guarding(e, Math.PI)).toBe(false);
    expect(!!h.guarding({ ...e, state: 'stagger' }, 0)).toBe(false);
    expect(!!h.guarding(stubOf('shield', { guardArc: 30 }), 40 * D2R)).toBe(false);
  });
  test('splitter: children are spread 1.2 m apart around the poof point; it moves and attacks as a hopper', () => {
    for (const n of [2, 3]) {
      const S = splitter.childSpots(3, 4, n, 0.3);
      expect(S.length).toBe(n);
      for (let i = 0; i < n; i++) expect(Math.hypot(S[i].x - S[(i + 1) % n].x, S[i].z - S[(i + 1) % n].z)).toBeCloseTo(1.2, 9);
    }
    expect(AI.splitter.update).toBe(AI.hopper.update);
    expect(AI.splitter.hooks.hurtsOnContact).toBe(AI.hopper.hooks.hurtsOnContact);
    expect(AI.splitter.hooks.onPoof).not.toBe(NEUTRAL.onPoof);
  });
});

describe('S-041 debug test species', () => {
  const ids = ['test_burrower', 'test_shield', 'test_splitter', 'test_kiter', 'test_swarm', 'test_turret', 'test_mimic', 'test_ghost'];
  test('nothing ships with a test_* id; only debug code imports js/ai/test-species.js', () => {
    expect(SHIPPED.filter((id) => /^test_/.test(id) || ENEMY[id].realm === 'debug')).toEqual([]);
    const ROOT = join(import.meta.dir, '..', 'js'), hits = [];
    // a static or dynamic import of it, from any file under js/
    const IMPORT = /(?:from\s*|import\s*\(\s*)['"][^'"]*test-species\.js['"]/;
    const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.js') && IMPORT.test(readFileSync(p, 'utf8'))) hits.push(relative(ROOT, p)); } };
    walk(ROOT);
    expect(hits).toEqual(['debug/debug.js']);
    expect(readFileSync(join(ROOT, 'debug', 'debug.js'), 'utf8')).toMatch(/if \(G\.debugAllowed\) G\.debug\.testSpecies = import\('\.\.\/ai\/test-species\.js'\)/);
  });
  test('one per archetype: Test <Archetype>, hp 4, r 0.45, emerge ground, gem tier 1, poof #cccccc, realm debug, its tint', () => {
    expect(Object.keys(TS.TEST_SPECIES)).toEqual(ids);
    const tint = { burrower: 0xa07850, shield: 0x7f8fa8, splitter: 0x8cc63f, kiter: 0xc98bd8, swarm: 0xe0b040, turret: 0x8a8f78, mimic: 0x9a6034, ghost: 0xd8e4ff };
    for (const id of ids) {
      const a = id.slice(5), e = ENEMY[id];
      expect(e).toBe(TS.TEST_SPECIES[id]);
      // the mimic wears the shipped chest; the others are blobs of their tint
      expect(e).toMatchObject({ name: 'Test ' + a[0].toUpperCase() + a.slice(1), hp: 4, r: 0.45, emerge: 'ground', archetype: a, model: a === 'mimic' ? 'mimic_chest' : id, poof: 0xcccccc, realm: 'debug', tint: tint[a] });
      expect(e.gems).toEqual({ chance: 0.45, values: [1, 3] });
      for (const k of Object.keys(e.params)) expect({ id, k, known: k in AI[a].defaults }).toEqual({ id, k, known: true });
    }
    expect(ENEMY.test_burrower.params).toEqual({ anyGround: true });
    expect(ENEMY.test_splitter.params).toEqual({ childType: 'slime' });
    expect(paramsOf('test_kiter').band).toEqual([6, 10]);
    expect(TS.installTestSpecies()).toEqual(ids);   // a second install keeps the entries
    expect(ENEMY.test_kiter).toBe(TS.TEST_SPECIES.test_kiter);
  });
});

// S-042: the last four archetypes, the combat hooks they brought and the light sources the ghost asks
const S042 = ['swarm', 'turret', 'mimic', 'ghost'];

describe('S-042 archetypes', () => {
  test('all 14 archetypes are registered, in creatures.md#archetype-table order', () => {
    expect(Object.keys(AI).filter((id) => id !== 'test_dummy')).toEqual(['hopper', 'shooter', 'swooper', 'diver', 'charger', 'lobber', 'burrower', 'shield', 'splitter', 'kiter', 'swarm', 'turret', 'mimic', 'ghost']);
  });
  test("defaults are creatures.md#archetype-table's numbers (the issue's table), and tier defaults to 1", () => {
    expect(AI.swarm.defaults).toMatchObject({ members: 4, orbitR: 2.5, trail: 5, dartWind: 0.60, dartSpeed: 7, dartT: 0.4, memberHp: 1, oneToken: true, rest: 0.6, tier: 1 });
    expect(AI.turret.defaults).toMatchObject({ turn: 90, aim: 0.80, lock: 0.30, shot: 10, burst: 1, reload: 1.2, range: 14, tier: 1 });
    expect(AI.mimic.defaults).toMatchObject({ notice: 2.5, spring: 0.8, bite: 2.2, biteWind: 0.60, bites: 3, tired: 1.5, gems: 5, tier: 1 });
    expect(AI.ghost.defaults).toMatchObject({ drift: 1.2, alphaUnlit: 0.25, bumpWind: 0.65, bump: 3, bumpT: 0.3, shyBack: 1.0, shyT: 0.4, reach: 3, tier: 1 });
  });
  test('the allowed ranges: members 3-6, aim 0.70-1.00, none for the mimic, bumpWind 0.60-0.80', () => {
    expect(AI.swarm.ranges).toEqual({ members: [3, 6] });
    expect(AI.turret.ranges).toEqual({ aim: [0.70, 1.00] });
    expect(AI.mimic.ranges).toEqual({});
    expect(AI.ghost.ranges).toEqual({ bumpWind: [0.60, 0.80] });
  });
  test('each draws its tell ≥ 0.55 s before it can hurt, also at the bottom of its range', () => {
    for (const id of S042) {
      const h = AI[id].hooks, e = stubOf(id);
      expect({ id, ok: h.windup(e) + h.lead(e) >= 0.55 - 1e-9 }).toEqual({ id, ok: true });
    }
    expect(AI.turret.hooks.windup(stubOf('turret', { aim: 0.70 }))).toBeGreaterThanOrEqual(0.55);
    expect(AI.ghost.hooks.windup(stubOf('ghost', { bumpWind: 0.60 }))).toBeGreaterThanOrEqual(0.55);
    // the mimic: its '?' (spring) comes before the bite's own wind-up
    expect(AI.mimic.defaults.spring + AI.mimic.hooks.windup(stubOf('mimic'))).toBeCloseTo(1.4, 9);
  });
  test('placed archetypes (turret, mimic) are exactly PLACED_ARCHETYPES; the rest are rolled', () => {
    for (const m of Object.values(AI)) expect({ id: m.id, placed: !!m.placed }).toEqual({ id: m.id, placed: PLACED_ARCHETYPES.has(m.id) });
    expect([...PLACED_ARCHETYPES].sort()).toEqual(['mimic', 'turret']);
  });
  test('the swarm and the ghost wind up with sounds of their own, which js/audio.js has', () => {
    const src = readFileSync(join(import.meta.dir, '..', 'js', 'audio.js'), 'utf8');
    expect(AI.swarm.cue).toBe('swarmBuzz');
    expect(AI.ghost.cue).toBe('ghostChime');
    for (const n of ['swarmBuzz', 'ghostChime', 'squeak', 'whoosh', 'creak']) expect({ n, has: new RegExp('\\b' + n + ': function').test(src) }).toEqual({ n, has: true });
    for (const m of Object.values(AI)) if (m.cue) expect(['swarmBuzz', 'ghostChime']).toContain(m.cue);
  });
  test('the hooks they change, and nothing else: anchored, targetable, hittable, notice, gems, parts', () => {
    const mimic = AI.mimic.hooks, e = stubOf('mimic');
    for (const [state, t, still, nr] of [['disguised', false, true, 0], ['spring', true, true, 0], ['idle', true, false, null], ['tired', true, false, null]]) {
      expect({ state, t: !!mimic.targetable({ ...e, state }), still: !!mimic.anchored({ ...e, state }), nr: mimic.noticeRange({ ...e, state }) }).toEqual({ state, t, still, nr });
    }
    expect(mimic.gems(e)).toEqual({ chance: 1, values: [5] });   // a poof always drops 5
    expect(AI.mimic.findable).toBe(false);                       // the Chime Bell ignores it
    expect(!!AI.turret.hooks.anchored(stubOf('turret'))).toBe(true);
    expect(AI.turret.hooks.hittable).toBe(NEUTRAL.hittable);      // always hittable
    expect(AI.turret.hooks.noticeRange(stubOf('turret'))).toBe(14); // it notices Pip as far out as it aims (TA.notice is shorter)
    expect(AI.swarm.hooks.parts({ members: [1, 2] })).toEqual([1, 2]);
    for (const id of ['hopper', 'shooter', 'swooper', 'diver', 'charger', 'lobber', 'burrower', 'shield', 'splitter', 'kiter']) {
      for (const h of ['hittable', 'focus', 'parts', 'hitPart', 'whileAnnounce', 'anchored', 'noticeRange', 'gems']) expect({ id, h, same: AI[id].hooks[h] === NEUTRAL[h] }).toEqual({ id, h, same: true });
    }
    expect(NEUTRAL.hittable()).toBe(true);
    expect(NEUTRAL.focus()).toBeNull();
    expect(NEUTRAL.parts()).toBeNull();
    expect(NEUTRAL.anchored()).toBe(false);
    expect(NEUTRAL.noticeRange()).toBeNull();
    expect(NEUTRAL.gems()).toBeNull();
  });
  test('swarm: a dart reaches dartSpeed × dartT (2.8 m)', () => {
    expect(swarm.dartLen(AI.swarm.defaults)).toBeCloseTo(2.8, 9);
  });
  test("turret: aims and rotates its stripe until the lock threshold, then locks its bearing", () => {
    const e = { ...stubOf('turret'), state: 'aim', st: 0.6, facing: 0, aimA: 0, shots: 0, stripe: { flash: 0, m: { rotation: { y: 0 } } } };
    AI.turret.update(e, 0.2, { d: 6, toP: 0.5, active: true, ready: true, mx: 0, mz: 0 });
    expect(e.facing).toBeGreaterThan(0.2);
    expect(e.aimA).toBe(e.facing);
    expect(e.stripe.m.rotation.y).toBe(e.aimA);
    expect(e.stripe.flash).toBe(0);
    const locked = e.aimA;
    e.st = e.p.lock;
    AI.turret.update(e, 0.2, { d: 6, toP: 1.2, active: true, ready: true, mx: 0, mz: 0 });
    expect(e.facing).toBe(locked);
    expect(e.aimA).toBe(locked);
    expect(e.stripe.m.rotation.y).toBe(locked);
    expect(e.stripe.flash).toBe(1);
  });
  test("turret: its shot never hurts past the stripe's end (muzzle + flight + contact width = range)", () => {
    const G = core.G, had = G.player;
    G.player = { r: 0.3 };
    try {
      const e = stubOf('turret');
      expect((e.r + 0.1) + turret.shotReach(e) + 0.24 + G.player.r).toBeCloseTo(e.p.range, 9);
      expect(turret.shotReach({ ...e, p: { ...e.p, range: 0.5 } })).toBe(0);
    } finally { G.player = had; }
  });
});

describe('S-042 light sources', () => {
  test('litAt: inside any source that is on, the edge included', () => {
    const L = [{ id: 'a', x: 0, z: 0, r: 4, on: true }, { id: 'b', x: 10, z: 0, r: 2, on: false }];
    expect(lights.litAt(L, 0, 0)).toBe(true);
    expect(lights.litAt(L, 4, 0)).toBe(true);
    expect(lights.litAt(L, 4.01, 0)).toBe(false);
    expect(lights.litAt(L, 10, 0)).toBe(false);                  // off
    L[1].on = true;
    expect(lights.litAt(L, 11, 1)).toBe(true);
    expect(lights.litAt([], 0, 0)).toBe(false);
  });
  test('the module: addLightSource / removeLightSource, G.debug.light, and each world keeps its own', () => {
    const reg = {}, game = { player: { pos: { x: 3, z: 4 } }, registerDebug: (ns, o) => (reg[ns] = o) };
    const mod = { ...lights.default };
    mod.attach(game);
    expect(game.litAt(0, 0)).toBe(false);
    const s = game.addLightSource({ x: 0, z: 0, r: 4 });
    expect(s).toMatchObject({ x: 0, z: 0, r: 4, on: true });
    expect(game.litAt(1, 1)).toBe(true);
    s.on = false;
    expect(game.litAt(1, 1)).toBe(false);
    expect(game.addLightSource({ x: 0, z: 0, r: 0 })).toBeNull();
    const t1 = game.addLightSource({ id: 'torch', x: 20, z: 0, r: 4 }), t2 = game.addLightSource({ id: 'torch', x: 30, z: 0, r: 4 });
    expect(game.lightSources.filter((q) => q.id === 'torch')).toEqual([t2]);   // an id given twice replaces the first
    expect(t1.x).toBe(20); expect(game.litAt(20, 0)).toBe(false); expect(game.litAt(30, 0)).toBe(true);
    expect(game.removeLightSource('torch')).toBe(true);
    expect(game.removeLightSource(s.id)).toBe(true);
    expect(game.removeLightSource(s.id)).toBe(false);
    const d = reg.light(undefined, undefined, 6);                // the test light, at Pip by default
    expect(d).toMatchObject({ x: 3, z: 4, r: 6, on: true });
    expect(game.litAt(8, 4)).toBe(true);
    reg.light.clear();
    expect(game.litAt(8, 4)).toBe(false);
    // each world keeps its own sources: a swap shows the new world's (none yet), a return finds the old ones again
    const W1 = {}, W2 = {};
    game.world = W1;
    game.addLightSource({ id: 'torch', x: 0, z: 0, r: 4 });
    game.world = W2;
    expect(game.lightSources).toEqual([]);
    expect(game.litAt(0, 0)).toBe(false);
    game.addLightSource({ id: 'lamp', x: 9, z: 0, r: 2 });         // added in the new world's onWorld, whatever the module order
    game.world = W1;
    expect(game.lightSources.map((q) => q.id)).toEqual(['torch']);
    expect(game.litAt(0, 0)).toBe(true);
    game.world = W2;
    expect(game.lightSources.map((q) => q.id)).toEqual(['lamp']);
    // G.debug.light.clear() keeps the array (a holder of game.lightSources is not left stale)
    const arr = game.lightSources;
    reg.light(9, 9, 1);
    reg.light.clear();
    expect(game.lightSources).toBe(arr);
    expect(arr.map((q) => q.id)).toEqual(['lamp']);
  });
});
