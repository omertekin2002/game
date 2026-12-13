// Gate objects (S-048; docs/roadmap/bible/systems.md#gates): the 17-type registry as data, its text, the thornvine rows
// S-013 runs, the flag keys and the home rings as W.gates records. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { CFG } from '../js/data.js';
import { freshState } from '../js/save.js';
import { GATES, GATE_TYPES, THORNS, registerGate, unregisterGate, gateFlag, gateKey, needsAbility, thornGates, thornCut, gateOpens } from '../js/gates.js';
import { ABILITY_IDS } from '../js/content/registry.js';
import { parse } from '../js/cond.js';
import { t, has as hasText } from '../js/text/index.js';
import { worldAll } from './lib/world-cache.js';
import '../js/abilities.js';

const save = (patch = {}) => ({ ...freshState(CFG.seed), ...patch });
// systems.md#gates, as the S-048 issue copies it: type → [needs, no line, cue sound present?, cue radius]
const TABLE = {
  thornvine: ['ability:sword2', 'Too tough for this sword.', 8],
  thornglass: ['ability:sword3', 'Too tough for this sword.', 8],
  glowbud_door: ['ability:lantern', 'The bud is waiting for a light.', 6],
  dark_mouth: ['ability:lantern', 'Too dark to see. A light would help.', 10],
  updraft: ['ability:glide', 'Something lifts you... a little.', 15],
  gap: ['ability:glide', null, null],
  tide_stone: ['ability:tide', 'Water\'s too high. Or too low.', 8],
  hookbloom: ['ability:hook', null, 14],
  receiver: ['ability:sunglass', 'It looks like it wants sunshine. Lots.', 8],
  soft_earth: ['ability:dig', 'Soft earth. Something\'s down there.', 4],
  root_gate: ['ability:dig', 'Sealed with roots.', 10],
  star_door: ['ability:starsong', 'The stars on it are asleep.', 10],
  bell_target: ['ability:sling', null, 12],
  cold_brazier: ['ability:sling', 'Cold as a toad.', null],
  ice_wall: ['ability:sling', 'Brr. Something warm might help.', 10],
  ivy: ['ability:climb', 'Pip slides off.', 6],
  cloud_mote: ['ability:cloudstep', null, 2.5],
};

describe('the registry', () => {
  test('17 types in systems\' table order, each { type, needs, size, verb, toolVerb, no, cue }, needs / no / cue as the table', () => {
    expect(GATE_TYPES).toEqual(Object.keys(TABLE));
    for (const [type, [needs, no, r]] of Object.entries(TABLE)) {
      const g = GATES[type];
      expect(g).toMatchObject({ type, needs });
      for (const k of ['size', 'verb', 'toolVerb', 'no', 'cue', 'name']) expect(Object.hasOwn(g, k)).toBe(true);
      expect(g.size === null || (g.size.length === 2 && g.size.every((n) => n > 0))).toBe(true);
      expect(g.name).toBe(`ui.gate.${type}.name`);
      expect(hasText(g.name)).toBe(true);
      if (no === null) expect(g.no).toBeNull();
      else { expect(g.no).toBe(`ui.gate.${type}.no`); expect(t(g.no)).toBe(no); }
      expect(g.cue ? g.cue.r : null).toBe(r);
      expect(parse(needs).kind).toBe('ability');
      expect(ABILITY_IDS.has(needsAbility(needs))).toBe(true);
      expect(Object.isFrozen(g)).toBe(true);
    }
  });
  test('the prompt verbs of systems\' tool table: Kindle (Use), Ring / Hook / Dig (tool); sword gates open by the blade', () => {
    const verbs = Object.fromEntries(GATE_TYPES.map((k) => [k, [GATES[k].verb, GATES[k].toolVerb]]).filter(([, v]) => v[0] || v[1]));
    expect(verbs).toEqual({ glowbud_door: ['Kindle', null], tide_stone: [null, 'Ring'], hookbloom: [null, 'Hook'], soft_earth: [null, 'Dig'], root_gate: [null, 'Dig'] });
    expect(GATE_TYPES.filter((k) => GATES[k].by === 'sword')).toEqual(['thornvine', 'thornglass']);
  });
  test('thornvine keeps S-013\'s runtime fields', () => {
    expect(GATES.thornvine).toMatchObject({ hits: 3, reset: 4, wither: 0.8, say: 'Too tough for this sword.', sayEvery: 3, cue: { sfx: 'thornRustle', r: 8, every: 5 } });
    expect(t(GATES.thornvine.no)).toBe(GATES.thornvine.say);
  });
  test('registerGate adds a test type (a plain name), refuses a duplicate or a bad row; unregisterGate never drops a shipped type', () => {
    const g = registerGate({ type: 'debug_gate', needs: 'ability:debug_float', toolVerb: 'Use', name: 'Test gate' });
    try {
      expect(g).toMatchObject({ type: 'debug_gate', needs: 'ability:debug_float', toolVerb: 'Use', verb: null, name: 'Test gate', by: 'tool' });
      expect(() => registerGate({ type: 'debug_gate' })).toThrow('gates: duplicate type debug_gate');
      expect(() => registerGate({ type: 'Bad Type' })).toThrow('gates: bad row');
    } finally { unregisterGate('debug_gate'); }
    expect(GATES.debug_gate).toBeUndefined();
    unregisterGate('thornvine');
    expect(GATES.thornvine).toBeDefined();
  });
});

describe('flags and needs', () => {
  test('gateFlag / gateKey: a record\'s own flag, else gate:<realm>:<id>', () => {
    expect(gateFlag('home:thorn-woods')).toBe('gate:home:thorn-woods');
    expect(gateKey({ id: 'gap-ab' }, 'sandbox_gates')).toBe('gate:sandbox_gates:gap-ab');
    expect(gateKey({ id: 'home:thorn-woods', flag: 'gate:home:thorn-woods' }, 'home')).toBe('gate:home:thorn-woods');
    expect([needsAbility('ability:hook'), needsAbility('flag:x'), needsAbility(null)]).toEqual(['hook', null, null]);
  });
  test('gateOpens reads the need through abilities.has; thornCut reads the shipped flag', () => {
    expect([gateOpens(save(), 'thornvine'), gateOpens(save({ swordLevel: 2 }), 'thornvine'), gateOpens(save({ swordLevel: 2 }), 'thornglass')]).toEqual([false, true, false]);
    expect([gateOpens(save({ abilities: { hook: true } }), 'hookbloom'), gateOpens(save(), 'nope')]).toEqual([true, false]);
    expect([thornCut(save({ flags: { 'gate:home:thorn-woods': true } }), 'home:thorn-woods'), thornCut(save(), 'home:thorn-woods')]).toEqual([true, false]);
  });
});

describe('thornvine migration: home\'s four rings are W.gates records', () => {
  test('W.gates holds one thornvine record per ring, at the ring, with its shipped flag', () => {
    const W = worldAll(7151);
    expect(W.thorns.map((r) => r.id)).toEqual(THORNS.map((T) => T.id));
    expect(W.gates).toEqual(W.thorns.map((r) => ({ id: r.id, type: 'thornvine', x: r.x, z: r.z, rot: 0, flag: 'gate:' + r.id })));
    expect(thornGates(W.thorns)).toEqual(W.gates);
    expect(W.gates.map((g) => gateKey(g, 'home'))).toEqual(['gate:home:thorn-woods', 'gate:home:thorn-peaks', 'gate:home:thorn-shores', 'gate:home:thorn-meadow']);
  }, 30_000);
});
