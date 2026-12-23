// The sea chart (S-068b; docs/roadmap/bible/systems.md#chart; the card at a jetty, js/ui.js openChart, and the map card's World tab, S-080):
// which lands are on it, where, and which are still behind fog. Pure: tests/chart.test.js. js/hud/chart-card.js draws it.
//  CHART_NODES: x / y in chart units (the painting is 1600 × 1000), `listed` the condition it is on the chart from, `line` what
//    a fog bank says when it is picked, `dot` its colour while icons_lands has no roundel for it.
//  chartView(S, REALMS) → { mode, title, caption, nodes: [{ id, name, x, y, lane, dot, state: 'home' | 'open' | 'fog', line }] },
//    title / caption / line text ids. 'sketch' before item:chart: home and Duskwick; 'chart' with it: every listed land. A land
//    is fog while its realm is missing, hidden, or its `open` condition fails.
//  chartKnown(S): is there a chart to look at yet? From Nell's Jetty on (or with the item): before it nobody in the story has
//    spoken of the lands across the sea, and the map card has no World tab.
//  tbc(S, REALMS) (S-068b, until S-091): chapter 7 is done and every land but home is still fog, so the story waits: the objective line and
//    a greyed Chapter 8 in the journal say "To be continued ✿", and Nell that the fog is thick.
//  landProgress(S, id) → 0..1 or null: how much of a visited land is found (the ring round its node). S-074's completionV2
//    gives every land its share: setLandProgress(fn). Until then only home has one, while its World is loaded.
import { test as condTest } from './cond.js';

const NELL = 'ui.chart.fog', REEF = 'ui.chart.fog.reef';
export const CHART = { w: 1600, h: 1000 };
export const CHART_NODES = [
  { id: 'home', name: 'Starseed Isle', x: 800, y: 520, lane: null, listed: null, line: null, dot: '#9cc79a' },
  { id: 'duskwick', name: 'Duskwick', x: 905, y: 820, lane: 'sail', listed: 'flag:ch7', line: NELL, dot: '#f2a65a' },
  { id: 'pinewhistle', name: 'Pinewhistle', x: 690, y: 170, lane: 'sail', listed: 'flag:ch8', line: NELL, dot: '#5f9a6a' },
  { id: 'archwater', name: 'Archwater', x: 1250, y: 640, lane: 'sail', listed: 'flag:ch8', line: NELL, dot: '#3fa79a' },
  { id: 'threemills', name: 'Threemills', x: 330, y: 650, lane: 'sail', listed: 'flag:ch8', line: NELL, dot: '#e9c46a' },
  { id: 'glassway', name: 'The Glassway', x: 800, y: 900, lane: 'sail', listed: 'flag:ch13', line: REEF, dot: '#7fd3d0' },
  { id: 'kettle', name: 'Kettle Isle', x: 1350, y: 360, lane: 'sail', listed: 'flag:ch14', line: NELL, dot: '#e66f4f' },
  { id: 'saltglass', name: 'Saltglass Flats', x: 560, y: 930, lane: 'sail', listed: 'flag:ch14', line: NELL, dot: '#e6d2a8' },
  { id: 'rootdeep', name: 'The Rootdeep', x: 800, y: 600, lane: 'gate', listed: 'flag:act2done', line: null, dot: '#8a5a3c' },
  { id: 'driftholm', name: 'Driftholm', x: 1180, y: 120, lane: 'stair', listed: 'stones>=3', line: null, dot: '#b9c8f0' },
  { id: 'starmeadow', name: 'The Starmeadow', x: 1260, y: 40, lane: 'arch', listed: 'flag:act3done', line: null, dot: '#c9b6ec' },
];

const openTo = (S, R) => !!R && (!R.hidden || (R.hiddenTill != null && condTest(S, R.hiddenTill))) && condTest(S, R.open ?? null);

export const chartKnown = (S) => condTest(S, { any: ['flag:jettyOpen', 'item:chart'] });
export function chartView(S, realms) {
  const chart = condTest(S, 'item:chart'), mode = chart ? 'chart' : 'sketch';
  const nodes = CHART_NODES.filter((n) => (chart ? condTest(S, n.listed) : n.id === 'home' || n.id === 'duskwick')).map(({ listed, ...n }) => ({
    ...n, state: n.id === 'home' ? 'home' : openTo(S, Object.hasOwn(realms, n.id) ? realms[n.id] : null) ? 'open' : 'fog',
  }));
  return { mode, title: 'ui.chart.title.' + (chart && condTest(S, 'mainEnding') ? 'clover' : mode), caption: chart ? null : 'ui.chart.caption.sketch', nodes };
}

export const tbc = (S, realms) => condTest(S, 'flag:ch7') && !CHART_NODES.some((n) => n.id !== 'home' && openTo(S, Object.hasOwn(realms, n.id) ? realms[n.id] : null));

/** the chart node Pip is at: his realm's, else its parent's (a dungeon, a house), else none */
export function chartHere(realm, realms) {
  for (let id = realm, i = 0; id && i < 4; i++) {
    if (CHART_NODES.some((n) => n.id === id)) return id;
    id = Object.hasOwn(realms, id) ? realms[id].parent : null;
  }
  return null;
}

let progress = null;
export function setLandProgress(fn) { progress = fn; }
export function landProgress(S, id) { return progress ? progress(S, id) : null; }
