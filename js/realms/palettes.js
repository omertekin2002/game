// Realm palettes (S-027, docs/roadmap/bible/art-audio.md#palettes): what makes each land look and sound like itself. Pure
// data plus skyFrom / cloudFrom, with no three and no DOM, so tests/palettes.test.js runs them under `bun test`. A realm
// names its palette (REALMS[id].palette) and its World carries it as W.palette (js/realms/index.js decorateHome, RealmWorld);
// the consumers read the world's palette instead of globals: js/atmo.js (region fog), js/sky.js (sky rows, cloud tints,
// the far sea, skyFixed), js/terrain.js (the 7 splat layers, the cliff, the water colours).
//  - PALETTES.home is the shipped look, built from the shipped values themselves (TUNE.atmo.fog, sky-keys.js KEYS / CLOUD /
//    WATER, terrain's layer keys, REGIONS' ambient beds), so home renders exactly as before.
//  - Every other palette states its colours as the bible's table does: sky / cloud as { day, gold, dusk, night }
//    overrides (skyFrom / cloudFrom apply them to home's rows), hexes as '#rrggbb' strings or numbers (hexOf).
import { CLOUD, KEYS, WATER } from '../sky-keys.js';
import { atmo as TA } from '../tune.js';
import { REGIONS } from '../data.js';

/** the 7 splat slots in order (splatA: grass forest meadow sand, splatB: snow dirt rock): home's texture keys, which are
 *  also each slot's role and its fallback in every other palette (js/terrain.js TERRAIN_LAYERS is this list) */
export const HOME_LAYERS = ['grass', 'forest', 'meadow', 'sand', 'snow', 'dirt', 'rock'];

/** a palette colour → a number: 0xrrggbb as is, '#rrggbb' / 'rrggbb' parsed; anything else → null */
export function hexOf(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v)) return parseInt(v.replace('#', ''), 16);
  return null;
}

/** mix two hexes per channel (t 0 → a, 1 → b), rounded → a number */
export function mixHex(a, b, t) {
  const A = hexOf(a), B = hexOf(b);
  let out = 0;
  for (const sh of [16, 8, 0]) {
    const x = (A >> sh) & 255, y = (B >> sh) & 255;
    out |= Math.round(x + (y - x) * t) << sh;
  }
  return out;
}

// how far 19.5's night row leans toward dusk (home's own 19.5 row sits about a fifth of the way from night to dusk)
const NIGHT_DUSK = 0.2;

/** a realm's sky rows (art-audio.md#palettes 5.2): o null / undefined → a copy of `keys`; o an array → a copy of those rows
 *  (home's palette holds the shipped rows themselves); o { day: [top, hor], gold: hor, dusk: [top, hor], night: [top, hor] }
 *  → a copy of `keys` with only the colours replaced: day → rows 7.6 and 16.4, gold → row 16.9's horizon, dusk → rows 6.0
 *  and 18.0, night → rows 0.0, 4.8 and 24.0, and 19.5 the night pair mixed a little toward dusk. A key left out keeps
 *  home's colours. Sun colour, intensities and hemisphere colours stay home's. Rows hold numbers, as KEYS does */
export function skyFrom(keys = KEYS, o = null) {
  const rows = (Array.isArray(o) ? o : keys).map((r) => r.slice());
  if (!o || Array.isArray(o)) return rows;
  const at = (h) => rows.find((r) => r[0] === h);
  const set = (h, pair) => { const r = at(h); if (!r || !pair) return; const t = hexOf(pair[0]), z = hexOf(pair[1]); if (t != null) r[1] = t; if (z != null) r[2] = z; };
  if (o.day) { set(7.6, o.day); set(16.4, o.day); }
  if (o.gold != null && at(16.9) && hexOf(o.gold) != null) at(16.9)[2] = hexOf(o.gold);
  if (o.dusk) { set(6.0, o.dusk); set(18.0, o.dusk); }
  if (o.night) {
    for (const h of [0.0, 4.8, 24.0]) set(h, o.night);
    const dusk = o.dusk || [at(18.0)[1], at(18.0)[2]];
    set(19.5, [mixHex(o.night[0], dusk[0], NIGHT_DUSK), mixHex(o.night[1], dusk[1], NIGHT_DUSK)]);
  }
  return rows;
}

// the cloud rows by the same split as the sky (art-audio.md#palettes 5.2): night 0 / 4.8 / 19.8 / 24, dawn and dusk
// 5.6 / 6.8 / 17.6 / 18.6, day 7.6 / 16.4; 16.9 (home's first warm tint) a third of the way from day to dusk
const CLOUD_SPLIT = { night: [0, 4.8, 19.8, 24], dusk: [5.6, 6.8, 17.6, 18.6], day: [7.6, 16.4] };
const CLOUD_GOLD = [16.9, 0.35];

/** a realm's cloud tint rows: o null / undefined → a copy of `rows`; o an array → a copy of it; o { day, dusk, night }
 *  (one hex each) → a copy of `rows` with those rows' colours replaced (a key left out keeps home's). Rows hold numbers */
export function cloudFrom(rows = CLOUD, o = null) {
  const out = (Array.isArray(o) ? o : rows).map((r) => r.slice());
  if (!o || Array.isArray(o)) return out;
  for (const k in CLOUD_SPLIT) {
    const c = hexOf(o[k]);
    if (c == null) continue;
    for (const h of CLOUD_SPLIT[k]) { const r = out.find((q) => q[0] === h); if (r) r[1] = c; }
  }
  const g = out.find((q) => q[0] === CLOUD_GOLD[0]);
  if (g && (hexOf(o.day) != null || hexOf(o.dusk) != null)) g[1] = mixHex(hexOf(o.day) ?? 0xffffff, hexOf(o.dusk) ?? g[1], CLOUD_GOLD[1]);
  return out;
}

/** a palette's water colours as numbers ({ deep, shallow, foam }; a missing one is home's) */
export function waterOf(P) {
  const w = (P && P.water) || {};
  return { deep: hexOf(w.deep) ?? WATER.deep, shallow: hexOf(w.shallow) ?? WATER.shallow, foam: hexOf(w.foam) ?? WATER.foam };
}

/** the fog row for region `id` in palette P ([near, far, tint, tintK]): the palette's own, else its `all` row (S-050: a
 *  dungeon's one row for every room), else TUNE.atmo.fog's for that id, else home's village */
export function fogOf(P, id) {
  const F = (P && P.fog) || {};
  return (Object.hasOwn(F, id) && F[id]) || (Object.hasOwn(F, 'all') && F.all) || TA.fog[id] || TA.fog.village;
}

export const PALETTES = {
  home: {
    id: 'home',
    swatch: null,                         // the shipped art (no swatch: prompts use §1's colour anchors)
    sky: KEYS,                            // the shipped rows themselves: skyFrom(KEYS, KEYS) deep-equals KEYS
    skyFixed: null,
    cloud: CLOUD,
    fog: TA.fog,                          // the same object: tuning TUNE.atmo.fog tunes home
    water: { ...WATER },
    layers: HOME_LAYERS.slice(),
    cliff: 'cliff',
    grade: null,
    music: 'village',
    ambience: Object.fromEntries(REGIONS.map((r) => [r.id, r.ambient])),
  },
  cloudbell: {
    id: 'cloudbell',
    swatch: ['#514075', '#ffe3bb', '#ebb0ca', '#4ad9d5'],
    sky: { day: ['#2f7cdd', '#ffefbf'], gold: '#ffe3b8', dusk: ['#6046aa', '#ffb0a2'], night: ['#180e47', '#9970b5'] },
    skyFixed: null,
    cloud: { day: '#fff7ed', dusk: '#ffcebc', night: '#9877c0' },
    fog: { cloudbell: [20, 186, 0xffdac4, 0.26], arena: [20, 120] },
    water: { deep: '#c99fda', shallow: '#fff5d8', foam: '#ffffff' },
    layers: HOME_LAYERS.slice(), cliff: 'cliff', grade: null, music: 'cloudbell', ambience: { cloudbell: 'fluff' },
  },
  // S-083: a warm palm isle at dusk (art-audio.md#palettes). `tint`: what colour each slot has on average while its own art is
  // missing: home's texture in that slot, coloured to it (js/layer-tint.js; the means of S-085's paintings); the map takes them too.
  // `cliffSnow: false`: no snow on the high cliffs. `seaDusk`: how much of its own teal the far sea keeps under a low sun (js/sky.js;
  // home's 0 let the orange light turn this one to brown, a desert to the eye). `capFade` (S-084b): the landmarks' fog caps hold to 289 m, not home's
  // 262: from the jetty the Tower is 286 m off, and it is what the land's first view points at. `aloft` (S-086b, js/atmo.js): up on the Tower's stair the fog opens as the eye goes from y[0]
  // to y[1] m (no ground of this land is over 20), to the row `fog` (× `night` by night) and a far plane of `far` m: from its ledge the town is 214 to 245 m off, the lagoon's near shore 190, and the sea ends 402 m off (js/terrain.js buildWater), which the fog has to hide
  duskwick: {
    id: 'duskwick',
    swatch: ['#2b2238', '#f2b45a', '#ff8f7a', '#3fa79a'],
    sky: { day: ['#6fb3e8', '#ffe6c2'], gold: '#ffc27a', dusk: ['#5a4a9a', '#ff9f7a'], night: ['#2b2238', '#4a3560'] },
    skyFixed: null,
    cloud: { day: '#fff4e6', dusk: '#ffc8b0', night: '#6a5a8a' },
    fog: {
      wickhaven: [30, 230, 0xf6e2c0, 0.12], towerhead: [36, 262, 0xf4e8d8, 0.12], coralsteps: [32, 245, 0xe9f2ee, 0.15],
      embersands: [34, 250, 0xf2d6b8, 0.18], arena: [26, 150],
    },
    water: { deep: '#1f8f95', shallow: '#3fa79a', foam: '#fff4e0' },
    seaDusk: 0.55, capFade: [289, 299],
    aloft: { y: [24, 32], fog: [160, 430], far: 460, night: 0.95 },
    layers: ['duskwick_palmgrass', 'duskwick_jungle', 'duskwick_blossom', 'duskwick_goldsand', 'duskwick_coral', 'duskwick_redearth', 'duskwick_basalt'],
    cliff: 'duskwick_cliff',
    tint: { grass: '#7d9d4b', forest: '#596040', meadow: '#8e9f51', sand: '#926450', snow: '#f8c3a6', dirt: '#c76940', rock: '#503d41', cliff: '#706059' },   // the mean colours of those eight paintings (tests/assets.test.js)
    cliffSnow: false,
    // S-085: how its own rock and cliff paintings are laid (js/terrain.js groundLook), and its grass and flower cards (js/perf/grass.js)
    ground: { rock: [0.9, 0], cliff: [0, 2.4] },
    props: 'duskwick',   // S-084a: the shipped palms, rocks, bushes and tufts in this land's colours (js/realms/props/duskwick.js SKINS)
    air: { steam: 'duskwick_card_steam', moth: 'duskwick_card_moth', glow: 'duskwick_card_lagoonglow' },   // js/realms/air-cards.js
    cards: {
      grass: { key: 'duskwick_card_palmfrond', rim: 1.4, cells: ['beachgrass', 'sprout', 'frond', 'beachgrass'], h: [[0.22, 0.34], [0.26, 0.42], [0.15, 0.22], [0.34, 0.45]] },
      flower: { key: 'duskwick_card_palmfrond', rim: 1.4, cells: ['coralflower', 'coralflower', 'coralflower', 'coralflower'], h: [[0.2, 0.28], [0.22, 0.3], [0.24, 0.34], [0.2, 0.3]] },
    },
    grade: null,
    music: 'duskwick',
    ambience: { wickhaven: 'duskwick_town', towerhead: 'duskwick_shore', coralsteps: 'duskwick_shore', embersands: 'duskwick_shore' },   // S-085: beds (js/realms/duskwick.js)
  },
  // the debug realm (S-018): chosen to be visibly different, so a test can tell a palette took
  sandbox: {
    id: 'sandbox',
    swatch: ['#3a2f4a', '#f4e6ff', '#b9a6e8', '#7ad0c8'],
    sky: { day: ['#b9a6e8', '#f4e6ff'], gold: '#ffd8e8', dusk: ['#6a5a9a', '#ffb8c8'], night: ['#1e1a33', '#3a3060'] },
    skyFixed: null,
    cloud: { day: '#ffffff', dusk: '#ffd0e0', night: '#6a6090' },
    fog: { sandbox: [20, 160, 0xe8d8f4, 0.30], arena: [20, 120] },
    water: { deep: '#5a4a9a', shallow: '#9a8ad8', foam: '#ffffff' },
    // slot 0's file comes in S-029a: until then it falls back to home's grass (js/terrain.js)
    layers: ['sandbox_lilac', 'forest', 'meadow', 'sand', 'snow', 'dirt', 'rock'],
    cliff: 'cliff',
    grade: null,
    music: 'sandbox',
    ambience: { sandbox: 'fluff' },
  },
};

/** the palette named `id` (a realm's REALMS[..].palette); an unknown name is home's */
export const paletteOf = (id) => (Object.hasOwn(PALETTES, id) ? PALETTES[id] : PALETTES.home);
