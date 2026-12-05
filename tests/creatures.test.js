// The enemy archetype registry (S-040, js/ai/) and the ENEMY table that names it: every species runs a registered
// archetype, overrides only params its module has, shows its attack ≥ 0.55 s before it can hurt, and carries its realm,
// gems and poof colour. Bible: docs/roadmap/bible/creatures.md#tests. Run with `bun test`.
// The modules (through js/core.js) read `window` and `location` when they are imported, so small stand-ins are installed
// first and taken away again after the last test.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { ENEMY, GEMS } from '../js/data.js';
import { actors as TA } from '../js/tune.js';

const NAMES = ['window', 'location'];
let before = [];
let AI, NEUTRAL, registerArchetype, paramsOf;

beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  ({ AI, NEUTRAL, registerArchetype, paramsOf } = await import('../js/ai/index.js'));
});
afterAll(() => {
  for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; }
});

const TYPES = Object.keys(ENEMY);
const HOOKS = Object.keys({ windup: 1, armed: 1, onAttackStart: 1, lead: 1, onWind: 1, onBlocked: 1, hurtsOnContact: 1, guarding: 1, onHit: 1, emergeFx: 1, emergeScale: 1 });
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
    }
  });
  test('only the shipped species-specific rules are hooked', () => {
    expect(!!AI.charger.hooks.guarding({ ...stub('crab'), state: 'charge', facing: 0 }, 0.5)).toBe(true);
    expect(!!AI.charger.hooks.guarding({ ...stub('crab'), state: 'charge', facing: 0 }, 1.5)).toBe(false);
    expect(!!AI.charger.hooks.guarding({ ...stub('crab'), state: 'idle', facing: 0 }, 0)).toBe(false);
    expect(!!AI.charger.hooks.guarding({ ...stub('crab'), p: { ...paramsOf('crab'), guard: false }, state: 'charge', facing: 0 }, 0)).toBe(false);
    for (const id of ['hopper', 'shooter', 'swooper', 'diver', 'lobber']) expect(AI[id].hooks.guarding).toBe(NEUTRAL.guarding);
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
