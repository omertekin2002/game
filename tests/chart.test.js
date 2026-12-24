// The sea chart's rules (js/chart.js; S-068b's file, built with S-080): what is on it, where, and what is fog. Run with `bun test`.
import { afterEach, describe, expect, test } from 'bun:test';
import { REALMS } from '../js/realms/index.js';
import { freshState } from '../js/save.js';
import { t } from '../js/text/index.js';
import { CHART, CHART_NODES, chartHere, chartKnown, chartView, landFinds, landProgress, setLandProgress, darkBeacons, ISLES } from '../js/chart.js';

const S = (flags = {}, items = {}) => ({ ...freshState(7151), flags, items });
const ALL = { ch7: true, ch8: true, ch13: true, ch14: true, act2done: true, act3done: true, 'stone:bell': 1, 'stone:kettle': 2, 'stone:saltglass': 3 };
const ids = (v) => v.nodes.map((n) => n.id), states = (v) => Object.fromEntries(v.nodes.map((n) => [n.id, n.state]));
/** every land open, but those in `o` */
const lands = (o = {}) => Object.fromEntries(CHART_NODES.map((n) => [n.id, { id: n.id, kind: 'overworld', hidden: false, ...o[n.id] }]));

test('the node table: systems.md\'s places, all on the sheet, no two closer than 60 units but home and the root under it', () => {
  expect(CHART_NODES.map((n) => [n.id, n.x, n.y])).toEqual([['home', 800, 520], ['duskwick', 905, 820], ['pinewhistle', 690, 170], ['archwater', 1250, 640], ['threemills', 330, 650],
    ['glassway', 800, 900], ['kettle', 1350, 360], ['saltglass', 560, 930], ['rootdeep', 800, 600], ['driftholm', 1180, 120], ['starmeadow', 1260, 40]]);
  for (const n of CHART_NODES) {
    expect(n.x > 0 && n.x < CHART.w && n.y > 0 && n.y < CHART.h).toBe(true);
    if (n.line) expect(t(n.line)).not.toBe(n.line);
    for (const m of CHART_NODES) if (m !== n) expect(Math.hypot(m.x - n.x, m.y - n.y)).toBeGreaterThan(60);
  }
});
test('there is a chart to look at from Nell\'s Jetty on, or with the item', () => {
  expect(chartKnown(S())).toBe(false);
  expect(chartKnown(S({ wennaAwake: true, lanternGot: true }))).toBe(false);
  expect(chartKnown(S({ jettyOpen: true }))).toBe(true);
  expect(chartKnown(S({}, { chart: 1 }))).toBe(true);
});
describe('chartView', () => {
  test('without the item: a sketch of home and Duskwick, whatever else is known', () => {
    const v = chartView(S(ALL), REALMS);
    expect([v.mode, ids(v), t(v.title), t(v.caption)]).toEqual(['sketch', ['home', 'duskwick'], 'The Wide Blue', 'Nell knows the way to Duskwick.']);
    expect(states(v)).toEqual({ home: 'home', duskwick: 'open' });
    expect(states(chartView(S({ jettyOpen: true }), REALMS))).toEqual({ home: 'home', duskwick: 'fog' });   // (chapter 7 not done yet)
    expect(t(v.nodes[1].line)).toBe('Nell won\'t risk the fog yet.');
  });
  test('with it: the lands listed so far', () => {
    const at = (f) => ids(chartView(S(f, { chart: 1 }), REALMS));
    expect(at({})).toEqual(['home']);
    expect(at({ ch7: true })).toEqual(['home', 'duskwick']);
    expect(at({ ch7: true, ch8: true })).toEqual(['home', 'duskwick', 'pinewhistle', 'archwater', 'threemills']);
    expect(at({ 'stone:bell': 1, 'stone:kettle': 2 })).toEqual(['home']);
    expect(at(ALL)).toEqual(CHART_NODES.map((n) => n.id).filter((id) => id !== 'driftholm'));   // (its row below)
    expect(chartView(S({}, { chart: 1 }), REALMS).mode).toBe('chart');
  });
  test('a painted isle nobody has named yet lies under a bank of its own, and is not a node', () => {
    const banks = (f, items = { chart: 1 }) => chartView(S(f, items), REALMS).veiled.map((v) => v.id);
    expect(banks({})).toEqual(['duskwick', 'pinewhistle', 'archwater', 'threemills', 'glassway', 'kettle', 'saltglass']);
    expect(banks({ ch7: true, ch8: true })).toEqual(['glassway', 'kettle', 'saltglass']);
    expect(banks(ALL)).toEqual([]);
    expect(banks({ ch7: true, ch8: true }, {})).toEqual([]);   // (nothing is painted on the sketch)
    // even one that could be sailed to already: its name comes first
    expect(chartView(S({}, { chart: 1 }), lands()).veiled.map((v) => v.id)).toContain('kettle');
    for (const f of [{}, { ch7: true }, { ch7: true, ch8: true }, ALL]) {
      const v = chartView(S(f, { chart: 1 }), REALMS), known = new Set([...ids(v), ...v.veiled.map((q) => q.id)]);
      for (const n of CHART_NODES) if (n.isle) expect([n.id, known.has(n.id)]).toEqual([n.id, true]);
      for (const q of v.veiled) expect(ids(v)).not.toContain(q.id);
    }
    for (const { id, x, y, isle } of CHART_NODES) if (isle) {
      const [bx, by, w, h] = isle;
      expect([id, bx >= 0 && by >= 0 && bx + w <= CHART.w && by + h <= CHART.h]).toEqual([id, true]);
      expect([id, x > bx && x < bx + w && y > by && y < by + h]).toEqual([id, true]);   // the node stands on its isle
    }
  });
  test('Driftholm is painted there from the start: no fog, no name, nothing to pick, until Pip can climb to it', () => {
    for (const f of [{}, { ch7: true, ch8: true }, ALL]) {
      const v = chartView(S(f, { chart: 1 }), REALMS);
      expect(ids(v)).not.toContain('driftholm');
      expect(v.veiled.map((q) => q.id)).not.toContain('driftholm');
    }
    expect(states(chartView(S(ALL, { chart: 1 }), lands())).driftholm).toBe('open');
    expect(ids(chartView(S({}, { chart: 1 }), lands()))).toEqual(['home']);   // (not before the third Stair Stone)
  });
  test('Hidden until whole: every land of this build but home is fog', () => {
    for (const n of chartView(S(ALL, { chart: 1 }), REALMS).nodes) expect({ id: n.id, state: n.state }).toEqual({ id: n.id, state: n.id === 'home' ? 'home' : REALMS[n.id] && !REALMS[n.id].hidden ? 'open' : 'fog' });
  });
  test('a land opens when its realm is there, not hidden, and its `open` condition holds', () => {
    const v = (o, f = {}) => states(chartView(S({ ...ALL, ...f }, { chart: 1 }), o));
    expect(v(lands()).duskwick).toBe('open');
    expect(v(lands({ duskwick: { hidden: true } })).duskwick).toBe('fog');
    expect(v(lands({ duskwick: { open: 'flag:towerOpen' } })).duskwick).toBe('fog');
    expect(v(lands({ duskwick: { open: 'flag:towerOpen' } }), { towerOpen: true }).duskwick).toBe('open');
    expect(v(lands({ duskwick: { hidden: true, hiddenTill: 'flag:thiefSeen' } })).duskwick).toBe('fog');
    expect(v(lands({ duskwick: { hidden: true, hiddenTill: 'flag:thiefSeen' } }), { thiefSeen: true }).duskwick).toBe('open');
  });
  test('after the main ending it is Clover\'s', () => expect(t(chartView(S({ mainEnding: true }, { chart: 1 }), REALMS).title)).toBe('Clover\'s Chart'));
});
test('darkBeacons (S-091): the isles of chapters 9-11 that can be sailed to for a dark beacon; none yet is "to be continued"; null while the story asks for none', () => {
  const there = (...ids) => Object.fromEntries(ids.map((id) => [id, { id, hidden: false }])), f = (o) => S({ ch7: true, ...o });
  expect([darkBeacons(f({}), there(...ISLES)), darkBeacons(f({ ch8: true }), {}), darkBeacons(f({ ch8: true }), REALMS)]).toEqual([null, [], ISLES.filter((id) => REALMS[id] && !REALMS[id].hidden)]);
  expect(darkBeacons(f({ ch8: true }), there('archwater', 'threemills'))).toEqual(['archwater', 'threemills']);
  expect(darkBeacons(f({ ch8: true }), { archwater: { hidden: true } })).toEqual([]);
  expect(darkBeacons(f({ ch8: true, 'beacon:archwater': 1 }), there('archwater', 'threemills'))).toEqual(['threemills']);
  expect(darkBeacons(f({ ch8: true, 'beacon:archwater': 1 }), there('archwater'))).toEqual([]);
  expect(darkBeacons(f({ ch8: true, 'beacon:archwater': 1, 'beacon:threemills': 2, 'beacon:pinewhistle': 3 }), there(...ISLES))).toBeNull();
});
test('chartHere: the land Pip is in, or the one his dungeon or house belongs to', () => {
  expect(['home', 'under_roots', 'nook', 'sandbox_cottage'].map((r) => chartHere(r, REALMS))).toEqual(['home', 'home', 'home', 'home']);
  expect(chartHere('duskwick', REALMS)).toBe('duskwick');
  expect(chartHere('nowhere', REALMS)).toBeNull();
});
test('landFinds: a bench found in that land, its root-gate opened', () => {
  const at = (travel, id) => landFinds({ ...S(), travel }, id);
  expect(at({}, 'home')).toEqual({ bench: false, gate: false });
  expect(at({ 'bench:home:b3': true }, 'home')).toEqual({ bench: true, gate: false });
  expect(at({ 'bench:home:b3': true, 'gate:duskwick': true }, 'duskwick')).toEqual({ bench: false, gate: true });
  expect(landFinds({}, 'home')).toEqual({ bench: false, gate: false });
});
describe('landProgress', () => {
  afterEach(() => setLandProgress(null));
  test('none until somebody counts', () => {
    expect(landProgress(S(), 'home')).toBeNull();
    setLandProgress((s, id) => (id === 'home' ? 0.25 : null));
    expect([landProgress(S(), 'home'), landProgress(S(), 'duskwick')]).toEqual([0.25, null]);
  });
});
