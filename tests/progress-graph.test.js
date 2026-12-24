// The progression solver (S-048; docs/roadmap/bible/systems.md#abilities): the four graph fixtures in
// tests/fixtures/graphs/ (one passes, three fail one rule each with the exact message) and the shipped game's graph
// (graphFromContent on the home world) passes. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { solve, graphFromContent, landOf } from '../js/progress-graph.js';
import { worldAll } from './lib/world-cache.js';
import PASS from './fixtures/graphs/pass.json';
import SOFTLOCK from './fixtures/graphs/softlock.json';
import SIBLING from './fixtures/graphs/sibling.json';
import UNREACHABLE from './fixtures/graphs/unreachable.json';

const SLOW = 30_000;

describe('solve: the fixtures', () => {
  test('pass.json passes: every main quest completes, every find is reached, in a fixed order', () => {
    const r = solve(PASS);
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.unreached).toEqual([]);
    // each pass opens edges, then takes items in list order: the glide edge opens on the pass after the Glider
    expect(r.order).toEqual(['chest:home:1', 'tool:glide', 'tool:hook', 'mq-isleB', 'chest:home:hook', 'chest:isleA:1', 'mq-isleA']);
    // rule 4 is reported, not failed: per ability, the finds it opens per land
    expect(r.opensByAbility).toEqual({ glide: { isleA: 1 }, hook: { home: 1 } });
  });
  test('softlock.json fails rule 1: the key lies behind the edge it opens', () => {
    const r = solve(SOFTLOCK);
    expect(r.ok).toBe(false);
    expect(r.errors).toEqual(['main quest mq-isleA never completes; stuck at flag:isleA.key']);
    expect(r.unreached).toEqual(['key:isleA', 'mq-isleA']);
  });
  test('sibling.json fails rule 2: isleA\'s critical path needs isleB\'s tool', () => {
    const r = solve(SIBLING);
    expect(r.ok).toBe(false);
    expect(r.errors).toEqual(['isleA: critical path mq-isleA needs sibling tool hook (from isleB)']);
    expect(r.unreached).toEqual([]);   // everything is reached: the dependency itself is the fault
  });
  test('rule 2 follows the acts: an Act III place may need an Act II tool, never another Act III place\'s', () => {
    const g = { nodes: ['home', 'isleA', 'reef', 'kettle'], lands: {
      home: { act: 1 }, isleA: { act: 2, tool: 'glide' }, reef: { act: 3, tool: 'dig' }, kettle: { act: 3, tool: 'sling' } },
      edges: [{ from: 'home', to: 'isleA' }, { from: 'home', to: 'reef' }, { from: 'home', to: 'kettle' }],
      items: [
        { id: 'tool:glide', at: 'isleA', effects: ['ability:glide'], tool: 'glide' },
        { id: 'tool:dig', at: 'reef', effects: ['ability:dig'], tool: 'dig' },
        { id: 'tool:sling', at: 'kettle', effects: ['ability:sling'], tool: 'sling' },
        { id: 'mq-reef', at: 'reef', needs: 'ability:glide', main: true },
        { id: 'mq-kettle', at: 'kettle', needs: 'ability:dig', main: true },
        { id: 'mq-isleA', at: 'isleA', needs: 'ability:dig', main: true }] };
    expect(solve(g).errors).toEqual([
      'kettle: critical path mq-kettle needs sibling tool dig (from reef)',
      'isleA: critical path mq-isleA needs sibling tool dig (from reef)']);
  });
  test('unreachable.json fails rule 3: a chest needs Cloudstep, which nothing gives', () => {
    const r = solve(UNREACHABLE);
    expect(r.ok).toBe(false);
    expect(r.errors).toEqual(['chest:isleA:sky unreachable; needs ability:cloudstep']);
    expect(r.unreached).toEqual(['chest:isleA:sky']);
  });
  test('a node no edge reaches: "no way to"; an any-of need is spelled out; a land is its node or the longest prefix', () => {
    const g = { nodes: ['home', 'cave'], edges: [], lands: { home: { act: 1 } },
      items: [{ id: 'm', at: 'cave', main: true }, { id: 'f', at: 'home', needs: { any: ['ability:hook', 'ability:dig'] }, find: true }] };
    expect(solve(g).errors).toEqual(['main quest m never completes; stuck at no way to cave', 'f unreachable; needs any of (ability:hook | ability:dig)']);
    expect([landOf(PASS, 'isleA_up'), landOf(PASS, 'isleB'), landOf(PASS, 'sea')]).toEqual(['isleA', 'isleB', 'sea']);
  });
  test('the scratch save starts fresh: no flags and no abilities, the starter sword', () => {
    const g = { nodes: ['home'], edges: [], lands: {}, items: [
      { id: 'a', at: 'home', needs: '!ability:glide', find: true }, { id: 'b', at: 'home', needs: '!ability:sword2', find: true },
      { id: 'c', at: 'home', needs: '!flag:anything', find: true }] };
    expect(solve(g)).toMatchObject({ ok: true, order: ['a', 'b', 'c'] });
  });
});

describe('graphFromContent: the shipped game (home, Act I)', () => {
  test('passes: mq-act1 completes, every home chest and thornvine pouch is reached', () => {
    const W = worldAll(7151), g = graphFromContent(W), r = solve(g);
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.unreached).toEqual([]);
    // the graph's shape: one node, mq-act1's four steps as main items in order, every chest and pouch a find
    expect(g.nodes).toEqual(['home']);
    expect(g.items.filter((it) => it.main).map((it) => it.id)).toEqual(['mq-act1:talk', 'mq-act1:seeds', 'mq-act1:bloom', 'mq-act1:dusk']);
    const finds = g.items.filter((it) => it.find).map((it) => it.id);
    expect(finds).toEqual([...W.chests.map((c) => 'chest:' + c.id), ...W.thorns.map((t) => 'pouch:' + t.id)]);
    expect(W.thorns).toHaveLength(4);
    // the thornvine gates come from W.gates with their shipped flags and the registry's need
    expect(g.items.filter((it) => it.id.startsWith('gate:')).map((it) => [it.id, it.needs])).toEqual(W.thorns.map((t) => ['gate:' + t.id, 'ability:sword2']));
    const at = (id) => r.order.indexOf(id);
    expect(at('mq-act1:talk')).toBeLessThan(at('mq-act1:seeds'));
    expect(at('mq-act1:seeds')).toBeLessThan(at('mq-act1:bloom'));
    expect(at('mq-act1:bloom')).toBeLessThan(at('mq-act1:dusk'));
    expect(at('shop:sword')).toBeLessThan(at('gate:home:thorn-woods'));
    expect(at('gate:home:thorn-woods')).toBeLessThan(at('pouch:home:thorn-woods'));
    // the Shiny Sword opens the four pouches
    expect(r.opensByAbility.sword2).toEqual({ home: 4 });
  }, SLOW);
  test('without the Shiny Sword the pouches are unreachable (rule 3 catches a gate nobody can open)', () => {
    const g = graphFromContent(worldAll(7151));
    g.items = g.items.filter((it) => it.id !== 'shop:sword');
    const r = solve(g);
    expect(r.ok).toBe(false);
    expect(r.errors).toEqual(['home:thorn-woods', 'home:thorn-peaks', 'home:thorn-shores', 'home:thorn-meadow'].map((id) => `pouch:${id} unreachable; needs flag:gate:${id}`));
  }, SLOW);
  test('a world is required', () => {
    expect(() => graphFromContent()).toThrow('graphFromContent: pass the home world');
  });
});
