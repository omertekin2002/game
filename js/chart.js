// The sea chart (S-068b, S-080; docs/roadmap/bible/systems.md#chart; the card at a jetty, js/ui.js openChart, and the map card's World tab):
// which lands are on it, where, and which are still behind fog. Pure: tests/chart.test.js. js/hud/chart-card.js draws it.
//  CHART_NODES: x / y in chart units (the painting is 1600 × 1000), `listed` the condition it is on the chart from, `line` what
//    a fog bank says when it is picked, `dot` its colour while icons_lands has no roundel for it, `isle` the box [x, y, w, h] its
//    isle fills on the painting (none: nothing of its own is painted). `plain`: Driftholm's sky isle is painted there from the
//    start (atlas-far.md): no fog, no name and nothing to pick until Pip can go.
//  chartView(S, REALMS) → { mode, title, caption, nodes: [{ id, name, x, y, lane, dot, state: 'home' | 'open' | 'fog', line }],
//    veiled: [{ id, isle }] }, title / caption / line text ids. 'sketch' before item:chart: home and Duskwick; 'chart' with it:
//    every listed land. A land is fog while its realm is missing, hidden, or its `open` condition fails. veiled: the painted isles
//    nobody has named yet: a bank with no name lies right over each, and it cannot be picked (Hidden until whole).
//  chartKnown(S): is there a chart to look at yet? From Nell's Jetty on (or with the item): before it nobody in the story has
//    spoken of the lands across the sea, and the map card has no World tab.
//  darkBeacons(S, REALMS) (S-091) → the isles of chapters 9-11 the Dandelion goes to and whose beacon is still dark, or null while the story does not
//    ask for them: before chapter 8 is done, and once three burn. [] is "to be continued": the story waits for a land that is still fog. The
//    objective line says either (js/hud/nav.js, js/ui.js).
//  landProgress(S, id) → 0..1 or null: how much of a visited land is found (the ring round its node). js/ui.js hands in what
//    counts it, setLandProgress(fn): the land's group in completionV2 (S-074), as the Field Notes' Completion tab shows it.
//  Sailing (S-081, js/sail-mod.js): sailable(node, here): does the Dandelion take Pip to that land from land `here`? portOf(S, id, REALMS): the
//    spawn he lands at. forceOpen(id, on): a land open on the chart whatever its rule says (G.debug.chart, this page only); one the table
//    has no row for (the sandbox) gets a node of its own, as does such a land's own jetty (`at`).
//  landFinds(S, id) → { bench, gate }: has Pip found a bench there, has he opened its root-gate (S-182 writes gate:<realm>)?
import { test as condTest } from './cond.js';

const NELL = 'ui.chart.fog', REEF = 'ui.chart.fog.reef';
export const CHART = { w: 1600, h: 1000 };
export const CHART_NODES = [
  { id: 'home', name: 'Starseed Isle', x: 800, y: 520, lane: null, listed: null, line: null, dot: '#9cc79a' },
  { id: 'duskwick', name: 'Duskwick', x: 905, y: 820, lane: 'sail', listed: 'flag:ch7', line: NELL, dot: '#f2a65a', isle: [805, 690, 235, 175] },
  { id: 'pinewhistle', name: 'Pinewhistle', x: 690, y: 170, lane: 'sail', listed: 'flag:ch8', line: NELL, dot: '#5f9a6a', isle: [570, 88, 245, 165] },
  { id: 'archwater', name: 'Archwater', x: 1250, y: 640, lane: 'sail', listed: 'flag:ch8', line: NELL, dot: '#3fa79a', isle: [1070, 518, 345, 175] },
  { id: 'threemills', name: 'Threemills', x: 330, y: 650, lane: 'sail', listed: 'flag:ch8', line: NELL, dot: '#e9c46a', isle: [130, 478, 375, 240] },
  { id: 'glassway', name: 'The Glassway', x: 800, y: 900, lane: 'sail', listed: 'flag:ch13', line: REEF, dot: '#7fd3d0', isle: [620, 815, 315, 115] },
  { id: 'kettle', name: 'Kettle Isle', x: 1350, y: 360, lane: 'sail', listed: 'flag:ch14', line: NELL, dot: '#e66f4f', isle: [1195, 222, 300, 220] },
  { id: 'saltglass', name: 'Saltglass Flats', x: 560, y: 930, lane: 'sail', listed: 'flag:ch14', line: NELL, dot: '#e6d2a8', isle: [355, 810, 270, 145] },
  { id: 'rootdeep', name: 'The Rootdeep', x: 800, y: 600, lane: 'gate', listed: 'flag:act2done', line: null, dot: '#8a5a3c' },
  { id: 'driftholm', name: 'Driftholm', x: 1180, y: 120, lane: 'stair', listed: 'stones>=3', line: null, dot: '#b9c8f0', plain: true },
  { id: 'starmeadow', name: 'The Starmeadow', x: 1260, y: 40, lane: 'arch', listed: 'flag:act3done', line: null, dot: '#c9b6ec' },
];

const openTo = (S, R) => !!R && (!R.hidden || (R.hiddenTill != null && condTest(S, R.hiddenTill))) && condTest(S, R.open ?? null);

/** where a land the table does not know lies on the chart (debug realms only): open water north-east of home */
const STRAY = { x: 1060, y: 330, lane: 'sail', listed: null, line: null, dot: '#c9b6ec' };
const forced = new Set();
export function forceOpen(id, on = true) { if (on) forced.add(id); else if (id == null) forced.clear(); else forced.delete(id); return [...forced]; }
const known = (id) => CHART_NODES.some((n) => n.id === id);
/** the table's rows, then a STRAY one for each forced land, and for the jetty's own land `at`, that is not in it */
const rows = (realms, at) => CHART_NODES.concat([...new Set([...forced, at])].filter((id) => id && !known(id) && Object.hasOwn(realms, id)).map((id, i) => ({ ...STRAY, id, name: realms[id].name, y: STRAY.y - i * 90 })));

export const chartKnown = (S) => condTest(S, { any: ['flag:jettyOpen', 'item:chart'] });
export function chartView(S, realms, at = null) {
  const chart = condTest(S, 'item:chart'), mode = chart ? 'chart' : 'sketch';
  const open = (id) => forced.has(id) || openTo(S, Object.hasOwn(realms, id) ? realms[id] : null);
  const on = (n) => forced.has(n.id) || (chart ? condTest(S, n.listed) && (!n.plain || open(n.id)) : n.id === 'home' || n.id === 'duskwick' || n.id === at);
  const nodes = rows(realms, at).filter(on).map(({ listed, plain, isle, ...n }) => ({ ...n, state: n.id === 'home' ? 'home' : n.id === at || open(n.id) ? 'open' : 'fog' }));
  const veiled = chart ? CHART_NODES.filter((n) => n.isle && !on(n)).map(({ id, isle }) => ({ id, isle })) : [];
  return { mode, title: 'ui.chart.title.' + (chart && condTest(S, 'mainEnding') ? 'clover' : mode), caption: chart ? null : 'ui.chart.caption.sketch', nodes, veiled };
}

/** the three isles Granny Wick sends Pip to, in any order: three lights wake the old lamp of the Tower */
export const ISLES = ['pinewhistle', 'archwater', 'threemills'];
export function darkBeacons(S, realms) {
  const dark = ISLES.filter((id) => !condTest(S, 'flag:beacon:' + id));
  return condTest(S, 'flag:ch8') && dark.length ? dark.filter((id) => openTo(S, Object.hasOwn(realms, id) ? realms[id] : null)) : null;
}

/** the chart node Pip is at: his realm's, else its parent's (a dungeon, a house), else none */
export function chartHere(realm, realms) {
  for (let id = realm, i = 0; id && i < 4; i++) {
    if (known(id) || forced.has(id)) return id;
    id = Object.hasOwn(realms, id) ? realms[id].parent : null;
  }
  return null;
}

/** home always, from another land; any other land once it is open and there is a way by sea (not a root, a stair or an arch) */
export const sailable = (n, here) => n.id !== here && (n.id === 'home' || (n.state === 'open' && n.lane === 'sail'));
/** home: the end of Nell's Jetty (while there is none, a tester's case, the Great Tree); any other land: where one arrives in it */
export const portOf = (S, id, realms) => (id === 'home' ? (condTest(S, 'flag:jettyOpen') ? 'jetty_end' : 'tree') : realms[id].arrive);

let progress = null;
/** who counts it now → who did before */
export function setLandProgress(fn) { const was = progress; progress = fn; return was; }
export function landProgress(S, id) { return progress ? progress(S, id) : null; }

export function landFinds(S, id) {
  const T = (S && S.travel) || {}, b = `bench:${id}:`;
  return { bench: Object.keys(T).some((k) => k.startsWith(b) && T[k] === true), gate: T['gate:' + id] === true };
}
