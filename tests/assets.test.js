// Art assets (S-037b; docs/roadmap/bible/art-audio.md#bundles and #pack-atlas): (a) every manifest `ui` entry with an
// `atlas` has a JSON whose cells fit its image; (b) size limits for the generated keys (later art steps add theirs);
// (c) S-029b (art-audio.md #bundles §4.1), the manifest audit: every manifest key's files exist and every file under
// assets/ is referenced, realm tags match the files' folders, the per-asset limits hold (image headers read here, no
// dependencies), and every key has a fallback in js/realms/fallbacks.js. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { FALLBACKS, fallbackKind, CELL_GLYPH } from '../js/realms/fallbacks.js';
import { PALETTES, REALMS, generateRealm } from '../js/realms/index.js';

const ROOT = join(import.meta.dir, '..');
/** the KTX2 file identifier («KTX 20»\r\n\x1A\n) */
const KTX2_MAGIC = Buffer.from([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a]);
/** a KTX2 file's header fields (KTX 2.0 §3), or null when it is not one */
function ktx2Header(b) {
  if (b.length < 80 || !b.subarray(0, 12).equals(KTX2_MAGIC)) return null;
  const dfd = b.readUInt32LE(48);
  return {
    vkFormat: b.readUInt32LE(12), width: b.readUInt32LE(20), height: b.readUInt32LE(24), depth: b.readUInt32LE(28),
    layers: b.readUInt32LE(32), faces: b.readUInt32LE(36), levels: b.readUInt32LE(40), supercompression: b.readUInt32LE(44),
    // the basic data format descriptor block: colour model (166 = UASTC) and transfer function (2 = sRGB)
    colorModel: b[dfd + 12], transfer: b[dfd + 14],
  };
}
/** [width, height] from a PNG, JPEG, WebP or KTX2 file's header, or null when it is none of those (no dependencies) */
function imageSize(file) {
  const b = readFileSync(file);
  const k = ktx2Header(b);
  if (k) return [k.width, k.height];
  if (b.length >= 24 && b.readUInt32BE(0) === 0x89504e47 && b.toString('latin1', 12, 16) === 'IHDR') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }                                 // fill byte
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }   // markers without a length
      // SOF0-SOF15 carry the frame size; C4 (DHT), C8 (JPG) and CC (DAC) share the range but are not frames
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + b.readUInt16BE(i + 2);
    }
    return null;
  }
  if (b.length >= 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const chunk = b.toString('latin1', 12, 16);
    if (chunk === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (chunk === 'VP8L') {
      const [b0, b1, b2, b3] = [b[21], b[22], b[23], b[24]];
      return [1 + (b0 | ((b1 & 0x3f) << 8)), 1 + ((b1 >> 6) | (b2 << 2) | ((b3 & 0x0f) << 10))];
    }
    if (chunk === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  }
  return null;
}
/** window.ASSET_MANIFEST as assets/manifest.js sets it */
function manifest() {
  const win = {};
  new Function('window', readFileSync(join(ROOT, 'assets', 'manifest.js'), 'utf8'))(win);
  return win.ASSET_MANIFEST;
}

describe('the manifest\'s ui atlases', () => {
  const M = manifest();
  const atlases = Object.entries(M.ui).filter(([, e]) => e && typeof e === 'object' && e.atlas);
  test('every ui entry with an atlas has a JSON whose cells fit its image', () => {
    expect(atlases.map(([k]) => k)).toContain('icons_journal');
    for (const [k, e] of atlases) {
      const j = JSON.parse(readFileSync(join(ROOT, e.atlas), 'utf8'));
      const [W, H] = imageSize(join(ROOT, e.src));
      expect([k, j.size]).toEqual([k, [W, H]]);
      for (const [name, c] of Object.entries(j.cells)) {
        const ok = [c.x, c.y, c.w, c.h].every(Number.isInteger) && c.x >= 0 && c.y >= 0 && c.w > 0 && c.h > 0 && c.x + c.w <= W && c.y + c.h <= H;
        expect(`${k}:${name} ${ok ? 'fits' : JSON.stringify(c)}`).toBe(`${k}:${name} fits`);
      }
    }
  });
  test('icons_journal holds the twelve journal cells of 128² in a 768 × 256 sheet', () => {
    const j = JSON.parse(readFileSync(join(ROOT, M.ui.icons_journal.atlas), 'utf8'));
    expect(Object.keys(j.cells)).toEqual(['tab_quests', 'tab_items', 'tab_bestiary', 'tab_lore', 'tab_map', 'tab_completion', 'ask_tree', 'nudge', 'answer', 'letters', 'memories', 'replay']);
    expect(j.size).toEqual([768, 256]);
    expect(Object.values(j.cells).every((c) => c.w === 128 && c.h === 128)).toBe(true);
    expect(imageSize(join(ROOT, M.ui.ui_journal_cover.src))).toEqual([1536, 1024]);
  });
  test('S-080: icons_lands has a roundel per land, every node of the chart among them; icons_hud its sixteen markers', async () => {
    const { CHART_NODES } = await import('../js/chart.js');
    const cells = (k) => { const j = JSON.parse(readFileSync(join(ROOT, M.ui[k].atlas), 'utf8')); expect([k, M.ui[k].realm, j.size]).toEqual([k, undefined, [1024, 256]]); return Object.keys(j.cells); };
    expect(cells('icons_lands')).toEqual(['home', 'duskwick', 'pinewhistle', 'archwater', 'threemills', 'rootdeep', 'glassway', 'kettle', 'saltglass', 'driftholm', 'starmeadow', 'crown', 'remembered', 'moonmere', 'night', 'margins']);
    expect(CHART_NODES.map((n) => n.id).filter((id) => !cells('icons_lands').includes(id))).toEqual([]);
    expect(cells('icons_hud')).toEqual(['chime', 'zpuff', 'marker_bench', 'marker_rootgate', 'marker_beacon', 'marker_stone', 'marker_dungeon', 'marker_jetty', 'marker_hollow', 'marker_memory', 'marker_star_door', 'marker_quest', 'boat', 'tool_ring', 'lock', 'fog']);
    expect(imageSize(join(ROOT, M.ui.ui_chart_world.src))).toEqual([1600, 1000]);
  });
  test('icons_items: row 4 (S-052b, the eight keys-and-dungeon cells), then row 1 (S-057, the eight tools), row 2 (S-091, the last tools, the swords, the rod and the charts) and the first three of row 5 (S-092, Kinako\'s upgrades), cells of 128² in a 1024 × 512 sheet, ≤ 6 KB a cell, core', () => {
    // art-audio.md #ui 7.2: rows of 8 are appended with pack_atlas.py --append, so these cells keep their place
    const e = M.ui.icons_items, j = JSON.parse(readFileSync(join(ROOT, e.atlas), 'utf8'));
    expect(e.realm).toBe(undefined);
    expect(Object.keys(j.cells)).toEqual(['key_small', 'key_boss', 'map_dungeon', 'compass', 'ships_bell', 'hanky_miso', 'hanky_shellby', 'bun',
      'lantern', 'glider', 'tide_bell', 'hook', 'sunglass', 'mitts', 'starsong', 'sling',
      'gloves', 'cloudstep', 'sword_wood', 'sword_shiny', 'sword_starsteel', 'rod', 'chart', 'chart_clover',
      'bright_wick', 'swift_fluff', 'quick_draw']);
    expect(j.size).toEqual([1024, 512]);
    // no cell of the first rows moved
    expect(Object.values(j.cells).every((c, i) => c.w === 128 && c.h === 128 && c.x === (i % 8) * 128 && c.y === Math.floor(i / 8) * 128)).toBe(true);
    expect(statSync(join(ROOT, e.src)).size).toBeLessThanOrEqual(Object.keys(j.cells).length * 6 * 1024);
    // the glyphs, in cell order, are the ones js/hud/icons.js CELL_GLYPH gives the item-get portraits
    const glyphs = FALLBACKS['ui.icons_items'].slice('F-glyph:'.length).trim().split(/\s+/);
    expect(glyphs).toEqual(Object.keys(j.cells).map((k) => CELL_GLYPH['icons_items:' + k]));
  });
  test('icons_collect (S-074): the sixteen cells of 128² in a 1024 × 256 sheet, core, ≤ 90 KB, each with its glyph', () => {
    const e = M.ui.icons_collect, j = JSON.parse(readFileSync(join(ROOT, e.atlas), 'utf8')), cells = Object.keys(j.cells);
    expect(e.realm).toBe(undefined);
    expect(cells).toEqual(['acorn', 'keepsake', 'bottle', 'lamp_log', 'petal', 'vista', 'fish', 'plushie_shelf', 'hollow', 'region', 'bench', 'chest', 'gem_bag', 'crown_lantern', 'beacon', 'dream']);
    expect(j.size).toEqual([1024, 256]);
    expect(Object.values(j.cells).every((c, i) => c.w === 128 && c.h === 128 && c.x === (i % 8) * 128 && c.y === Math.floor(i / 8) * 128)).toBe(true);
    expect(FALLBACKS['ui.icons_collect']).toBe('F-glyph:' + cells.map((k) => CELL_GLYPH['icons_collect:' + k]).join(' '));
    expect(FALLBACKS['ui.icons_collect']).toBe('F-glyph:▣ ❖ ✉ ✎ ♥ ✐ ◓ ♡ ◎ ⚑ ⌂ ▣ ◈ ✺ ☼ ◡');
  });
});

describe('size limits (art-audio.md: the generated keys of each art step)', () => {
  // S-037b: the journal's sheet and cover; S-046: the nine Bestiary cards, 384² webp, ≤ 40 KB each
  const CARDS = ['card_slime', 'card_mushroom', 'card_bat', 'card_bee', 'card_crab', 'card_snowpuff', 'card_boss_shroom', 'card_boss_crab', 'card_boss_frost',
    'card_dimling', 'card_sizzle_beetle', 'card_coco_clonk', 'card_mote',   // S-058, S-089, S-090
    'card_boss_rollo'];   // S-062
  const LIMITS = { icons_journal: 70 * 1024, icons_collect: 90 * 1024, ui_journal_cover: 160 * 1024, ui_letter_paper: 90 * 1024, ui_logpage: 90 * 1024, ui_frame_wenna_corner: 12 * 1024, ui_wenna_glow: 40 * 1024, ui_chart_world: 200 * 1024, icons_lands: 80 * 1024, icons_hud: 70 * 1024, ...Object.fromEntries(CARDS.map((k) => [k, 40 * 1024])) };
  test('every generated key is in the manifest and within its byte limit', () => {
    const M = manifest();
    const over = Object.entries(LIMITS).flatMap(([k, max]) => {
      const e = M.ui[k];
      if (!e || !e.src) return [`${k}: no src`];
      const bytes = statSync(join(ROOT, e.src)).size;
      return bytes <= max ? [] : [`${k}: ${bytes} bytes > ${max}`];
    });
    expect(over).toEqual([]);
  });
});

test('S-066 what I.6 draws: the Dandelion 256² ≤ 16 KB, the streak 64 × 512 ≤ 20 KB, core files with a drawn stand-in each', () => {
  const M = manifest();
  for (const [k, size, max] of [['boat_far', [256, 256], 16], ['fx_streak', [64, 512], 20]]) {
    const e = M.billboards[k];
    expect([k, !!e, e && e.realm, FALLBACKS['billboards.' + k].slice(0, 8)]).toEqual([k, true, undefined, 'F-canvas']);
    expect([k, imageSize(join(ROOT, e.src))]).toEqual([k, size]);
    expect(statSync(join(ROOT, e.src)).size).toBeLessThanOrEqual(max * 1024);
  }
});

test('S-068a: Nell\'s portrait: core, 512², ≤ 60 KB, a drawn disc in its place, its prompt logged; her model slot waits, commented, at 1.35 m', () => {
  const M = manifest(), e = M.ui.portrait_nell;
  expect([!!e, e && e.realm, e && imageSize(join(ROOT, e.src)), FALLBACKS['ui.portrait_nell'].slice(0, 8), FALLBACKS['models.npc_nell']]).toEqual([true, undefined, [512, 512], 'F-canvas', FALLBACKS['models.npc_cat']]);
  expect(statSync(join(ROOT, e.src)).size).toBeLessThanOrEqual(60 * 1024);
  expect(readFileSync(join(ROOT, 'docs', 'art', 'prompts.md'), 'utf8')).toContain('<a id="portrait_nell"></a>');
  expect(readFileSync(join(ROOT, 'assets', 'manifest.js'), 'utf8')).toMatch(/^ {4}\/\/ npc_nell: \{ src: 'assets\/models\/npc_nell\.glb', height: 1\.35 \},/m);
  expect(M.models.npc_nell).toBeUndefined();
});

test('S-088: Granny Wick\'s portrait is core and Flick\'s in Duskwick\'s bundle, 512², ≤ 60 KB each, a drawn disc in their place, their prompts logged; three model slots wait, commented', () => {
  const M = manifest(), src = readFileSync(join(ROOT, 'assets', 'manifest.js'), 'utf8'), prompts = readFileSync(join(ROOT, 'docs', 'art', 'prompts.md'), 'utf8');
  for (const [k, realm] of [['portrait_wick', undefined], ['portrait_flick', 'duskwick']]) {
    const e = M.ui[k];
    expect([k, e.realm, imageSize(join(ROOT, e.src)), FALLBACKS['ui.' + k].slice(0, 8), prompts.includes(`<a id="${k}"></a>`)]).toEqual([k, realm, [512, 512], 'F-canvas', true]);
    expect(statSync(join(ROOT, e.src)).size).toBeLessThanOrEqual(60 * 1024);
  }
  for (const [k, h] of [['npc_wick', '1.1'], ['npc_flick', '0.55'], ['npc_wickling', '0.75']]) {
    expect(src).toContain(`    // ${k}: { src: 'assets/models/${k}.glb', height: ${h} },`);
    expect([M.models[k], FALLBACKS['models.' + k]]).toEqual([undefined, FALLBACKS['models.npc_cat']]);
  }
});

test('S-092: Kinako\'s portrait is core, 512², ≤ 60 KB, a drawn disc in its place, his prompt and his icons\' logged; his slot and his boat\'s wait, commented', () => {
  const M = manifest(), src = readFileSync(join(ROOT, 'assets', 'manifest.js'), 'utf8'), prompts = readFileSync(join(ROOT, 'docs', 'art', 'prompts.md'), 'utf8'), e = M.ui.portrait_kinako;
  expect([e.realm, imageSize(join(ROOT, e.src)), FALLBACKS['ui.portrait_kinako'].slice(0, 8), prompts.includes('<a id="portrait_kinako"></a>'), prompts.includes('<a id="icons_items-row5"></a>')]).toEqual([undefined, [512, 512], 'F-canvas', true, true]);
  expect(statSync(join(ROOT, e.src)).size).toBeLessThanOrEqual(60 * 1024);
  expect(src).toContain(`    // npc_kinako: { src: 'assets/models/npc_kinako.glb', height: 1.1 },`);
  expect(src).toContain(`    // prop_duskwick_bazaar_boat: { src: 'assets/realms/duskwick/prop_duskwick_bazaar_boat.glb', height: 7, realm: 'duskwick' },`);
  for (const k of ['npc_kinako', 'prop_duskwick_bazaar_boat']) expect([k, M.models[k], FALLBACKS['models.' + k]]).toEqual([k, undefined, FALLBACKS['models.npc_cat']]);
});

test('S-075a: the letter card\'s two papers are core, 768 × 1024 each', () => {
  const M = manifest();
  for (const k of ['ui_letter_paper', 'ui_logpage']) expect([k, M.ui[k].realm, imageSize(join(ROOT, M.ui[k].src))]).toEqual([k, undefined, [768, 1024]]);
});

describe('S-051 the interior kit\'s art (art-audio.md #dungeon-kit)', () => {
  const M = manifest(), KB1 = 1024;
  const SETS = ['wall_stone_hd', 'wall_brick_hd', 'wall_moss_hd'];
  test('the three wall sets: 1024² ≤ 110 KB and a 512² lo ≤ 40 KB, core files (no realm tag)', () => {
    for (const k of SETS) {
      const e = M.textures[k];
      expect([k, !!e, e && e.realm]).toEqual([k, true, undefined]);
      expect([k, imageSize(join(ROOT, e.src)), imageSize(join(ROOT, e.lo))]).toEqual([k, [1024, 1024], [512, 512]]);
      expect(statSync(join(ROOT, e.src)).size).toBeLessThanOrEqual(110 * KB1);
      expect(statSync(join(ROOT, e.lo)).size).toBeLessThanOrEqual(40 * KB1);
    }
  });
  test('the flame strip: six 128 × 256 frames at 10 fps, ≤ 40 KB; the plate decal 256², ≤ 20 KB', () => {
    const f = M.billboards.card_fx_torchflame, d = M.billboards.decal_plate;
    expect([f.frames, f.fps]).toEqual([6, 10]);
    expect(imageSize(join(ROOT, f.src))).toEqual([6 * 128, 256]);
    expect(statSync(join(ROOT, f.src)).size).toBeLessThanOrEqual(40 * KB1);
    expect(imageSize(join(ROOT, d.src))).toEqual([256, 256]);
    expect(statSync(join(ROOT, d.src)).size).toBeLessThanOrEqual(20 * KB1);
  });
  test('the step grows core by ≤ 545 KB: its new files (the art and the kit module) ≤ 525 KB, 20 KB left for its edits', () => {
    // core growth is the whole precache delta (decimal KB, as build-pages prints sizes). The step's new runtime files are
    // counted here; its edits to files that already shipped (the manifest, the fallbacks, the dungeon modules, the
    // in-page tests) measured 12 KB against its base and get the other 20 KB
    // (500 KB until the art redraw: the module also takes the painted meshes of js/props.js' kits and skips what no one can see, 25 KB for that)
    const files = [...SETS.flatMap((k) => [M.textures[k].src, M.textures[k].lo]), M.billboards.card_fx_torchflame.src, M.billboards.decal_plate.src, 'js/props-interior.js'];
    const bytes = files.reduce((s, f) => s + statSync(join(ROOT, f)).size, 0);
    console.log('[assets] S-051 new core files', (bytes / 1000).toFixed(1), 'KB');
    expect(bytes).toBeLessThanOrEqual(525 * 1000);
  });
});

test('S-056b, S-087: the Nook\'s window paintings: in the bundle the Nook loads, 512², ≤ 50 KB by day and ≤ 40 KB by night', () => {
  const M = manifest();
  for (const [k, max] of [['nook_window', 50], ['nook_window_night', 40]]) {
    const e = M.billboards[k];
    expect([k, !!e, e && e.realm, e && imageSize(join(ROOT, e.src))]).toEqual([k, true, REALMS.nook.bundle, [512, 512]]);
    expect(statSync(join(ROOT, e.src)).size).toBeLessThanOrEqual(max * 1000);
  }
});

test('S-087: what the first download leaves out (precache: false): spares of art that ships, and Mote\'s three later faces, which no code shows yet', () => {
  const M = manifest(), out = entries(M).filter(([, , e]) => e.precache !== undefined).map(([sec, k, e]) => [`${sec}.${k}`, e.precache, e.realm]);
  const TILES = ['grass', 'forest', 'meadow', 'sand', 'snow', 'dirt', 'water', 'rock'], FACES = ['portrait_mote', 'portrait_mote_cross', 'portrait_mote_bright'];
  expect(out).toEqual([...TILES.map((k) => 'textures.' + k), 'ui.title', 'ui.title_fp', ...FACES.map((k) => 'ui.' + k)].map((k) => [k, false, undefined]));
  // a first tile loads only when its _hd key's lo fails, a title only when title_fp_v2 does
  for (const k of TILES) expect([k, M.textures[k + '_hd'].precache, typeof M.textures[k + '_hd'].lo]).toEqual([k, undefined, 'string']);
  const boot = readFileSync(join(ROOT, 'js/assets.js'), 'utf8').match(/const BOOT_LO = \[([^\]]*)\]/)[1];
  expect([...boot.matchAll(/'(\w+)'/g)].map((m) => m[1]).sort()).toEqual([...TILES].sort());
  expect(readFileSync(join(ROOT, 'js/ui.js'), 'utf8')).toContain("const keys = ['title_fp_v2', 'title_fp', 'title'];");
  // the first step that shows one of the three faces (S-128) takes its tag off: this fails until it does
  const code = readdirSync(join(ROOT, 'js'), { recursive: true }).filter((f) => /\.js$/.test(f) && !/^debug\b|realms\/fallbacks\.js$/.test(f)).map((f) => readFileSync(join(ROOT, 'js', f), 'utf8')).join('\n');
  expect(code).toMatch(/'portrait_mote_cloaked'/);
  expect(FACES.filter((k) => new RegExp(`['"\`]${k}['"\`]`).test(code))).toEqual([]);
});

describe('S-062 Under the Roots and Sir Rollo (art-audio.md #under-roots)', () => {
  const M = manifest(), KB1 = 1024, size = (f) => statSync(join(ROOT, f)).size, dims = (f) => imageSize(join(ROOT, f));
  test('the bundle: two wall sets (1024² ≤ 110 KB, 512² ≤ 40 KB), the bud door ≤ 512² and 40 KB, the drip\'s 8 frames of 64², the loading card and its lo', () => {
    for (const k of ['wall_rootwood_hd', 'wall_glowroot_hd']) {
      const e = M.textures[k];
      expect([k, e.realm, dims(e.src), dims(e.lo), size(e.src) <= 110 * KB1, size(e.lo) <= 40 * KB1]).toEqual([k, 'under_roots', [1024, 1024], [512, 512], true, true]);
    }
    const d = M.billboards.decal_glowbud_door, f = M.billboards.fx_drip, l = M.ui.load_under_roots;
    expect([d.realm, Math.max(...dims(d.src)) <= 512 && Math.min(...dims(d.src)) > 480, size(d.src) <= 40 * KB1]).toEqual(['under_roots', true, true]);
    expect([f.realm, f.frames, f.fps, dims(f.src)]).toEqual(['under_roots', 8, 12, [8 * 64, 64]]);
    expect([l.realm, dims(l.src), dims(l.lo), size(l.src) <= 200 * KB1, size(l.lo) <= 70 * KB1]).toEqual(['under_roots', [1600, 900], [960, 540], true, true]);
    const files = new Set(SECTIONS.flatMap((s) => Object.values(M[s]).filter((e) => e && e.realm === 'under_roots').flatMap((e) => [e.src, e.lo].filter(Boolean))));
    const total = [...files].reduce((s, x) => s + size(x), 0);
    console.log('[assets] S-062 the under_roots bundle', (total / 1000).toFixed(1), 'KB in', files.size, 'files');
    expect(files.size).toBe(10);   // (S-087: the Nook's two window paintings came in from core)
    expect(total).toBeLessThanOrEqual(800 * 1000);
  });
  test('core: Sir Rollo\'s portrait (512² ≤ 60 KB) and card (384²); the step\'s new core files ≤ 110 KB together; his turnaround sheet stays in the docs', () => {
    const p = M.ui.portrait_rollo, c = M.ui.card_boss_rollo;
    expect([p.realm, dims(p.src), size(p.src) <= 60 * KB1, c.realm, dims(c.src)]).toEqual([undefined, [512, 512], true, undefined, [384, 384]]);
    expect([p.src, c.src, 'js/dungeon-drips.js', 'js/hud/portraits.js'].reduce((s, f) => s + size(f), 0)).toBeLessThanOrEqual(110 * 1000);
    expect(dims('docs/art/ref/boss_rollo.webp')).toEqual([1600, 800]);
  });
  test('every painted image of the step is in the prompt log: the preamble, its prompt and how it was processed', () => {
    const log = readFileSync(join(ROOT, 'docs/art/prompts.md'), 'utf8').split('\n').filter((l) => l.startsWith('| <a id='));
    for (const k of ['wall_rootwood_hd', 'wall_glowroot_hd', 'decal_glowbud_door', 'portrait_rollo', 'docs/art/ref/boss_rollo.webp', 'card_boss_rollo', 'load_under_roots', 'fx_drip']) {
      const row = log.find((l) => l.split(' | ')[0].includes('</a>`' + k + '`'));
      expect([k, !!row, /S-062/.test(row) && / \| Preamble<br><br>.{200,} \| .*webp/.test(row)]).toEqual([k, true, true]);
    }
  });
});

test('S-081: the sailing card and its lo are core, at their sizes, at most 270 KB together, and in the prompt log', () => {
  const e = manifest().ui.load_sailing, f = [e.src, e.lo], size = f.map((x) => statSync(join(ROOT, x)).size);
  expect([e.realm, ...f.map((x) => imageSize(join(ROOT, x)))]).toEqual([undefined, [1600, 900], [960, 540]]);
  expect([size[0] <= 200 * 1024, size[1] <= 70 * 1024]).toEqual([true, true]);
  const row = readFileSync(join(ROOT, 'docs/art/prompts.md'), 'utf8').split('\n').find((l) => l.startsWith('| <a id="load_sailing"></a>`load_sailing`'));
  expect(!!row && /S-081/.test(row) && row.includes('A little sailing boat with a dandelion-yellow sail and a pelican at the tiller') && /webp/.test(row)).toBe(true);
});
test('the sailing card for an upright screen (the playtest of M12) is the same painting: the boat, Nell, Pip and the sail in the places js/debug/tests/travel-sail.js looks for them', async () => {
  const e = manifest().ui.load_sailing, f = join(ROOT, e.tall), wide = sharp(join(ROOT, e.src)).removeAlpha(), up = sharp(f).removeAlpha();
  expect([e.realm, imageSize(f), statSync(f).size <= 130 * 1024]).toEqual([undefined, [828, 1840], true]);
  expect(readFileSync(join(ROOT, 'docs/art/prompts.md'), 'utf8')).toContain('<a id="load-sailing-tall-command"></a>');
  const mean = async (im, x, y, r) => { const { data, info } = await im.clone().extract({ left: Math.round(x - r), top: Math.round(y - r), width: Math.round(2 * r), height: Math.round(2 * r) }).raw().toBuffer({ resolveWithObject: true }); const s = [0, 0, 0]; for (let i = 0; i < data.length; i++) s[i % 3] += data[i]; return s.map((v) => v / (info.width * info.height)); };
  for (const [what, x, y] of [['Nell\'s hat', 173, 375], ['her scarf', 250, 425], ['the sail', 640, 170], ['Pip\'s hood', 690, 420], ['his face', 742, 413], ['the hull', 480, 660]]) {
    const a = await mean(wide, x, y, 8), b = await mean(up, ((x - 46) / 890) * 828, ((y + 520) / 1978) * 1840, 8 * 0.93);
    expect([what, Math.max(...a.map((v, i) => Math.abs(v - b[i]))) < 12]).toEqual([what, true]);
  }
});

// ------------------------------------------------------------------ S-085: Duskwick's paintings (art-audio.md #duskwick)
describe('S-085 Duskwick', () => {
  const M = manifest(), GROUND = ['palmgrass', 'jungle', 'blossom', 'goldsand', 'coral', 'redearth', 'basalt', 'cliff'];
  const px = async (file) => { const { data, info } = await sharp(join(ROOT, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, w: info.width, h: info.height, at: (x, y) => [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)] }; };
  test('every key is there, in its section, tagged with the land, at its size', () => {
    const want = {
      ...Object.fromEntries(GROUND.map((k) => [`textures.duskwick_${k}_hd`, [[1024, 1024], [512, 512]]])),
      'billboards.duskwick_card_palmfrond': [[1024, 512]], 'billboards.duskwick_card_lagoonglow': [[512, 512]], 'billboards.duskwick_card_moth': [[1024, 256]],
      'billboards.duskwick_card_steam': [[512, 512]], 'billboards.duskwick_card_lantern_string': [[1024, 256]], 'billboards.duskwick_fan_card': [[1024, 1024]],
      'ui.load_duskwick': [[1600, 900], [960, 540]], 'ui.map_duskwick': [[1024, 1024]],
    };
    for (const [id, dims] of Object.entries(want)) {
      const [sec, k] = id.split('.'), e = M[sec][k];
      expect([id, e && e.realm, e && [e.src, e.lo].filter(Boolean).map((f) => imageSize(join(ROOT, f)))]).toEqual([id, 'duskwick', dims]);
    }
    expect(PALETTES.duskwick.layers.concat(PALETTES.duskwick.cliff)).toEqual(GROUND.map((k) => 'duskwick_' + k));
    expect([M.billboards.duskwick_card_moth.frames, M.billboards.duskwick_card_moth.fps]).toEqual([4, 8]);
    expect(statSync(join(ROOT, M.ui.load_duskwick.lo)).size).toBeLessThanOrEqual(70 * 1024);
    const A = JSON.parse(readFileSync(join(ROOT, M.billboards.duskwick_card_palmfrond.atlas), 'utf8'));
    expect([Object.keys(A.cells), A.size]).toEqual([['sprout', 'frond', 'beachgrass', 'coralflower'], [1024, 512]]);
  });
  test('this step\'s share of the bundle is at most 2,100 KB, and nothing of it is core', () => {
    const dir = 'assets/realms/duskwick', mine = readdirSync(join(ROOT, dir)).filter((f) => /^(?:duskwick_|load_|map_)/.test(f)), bytes = mine.reduce((s, f) => s + statSync(join(ROOT, dir, f)).size, 0);
    console.log('[assets] S-085 bundle', (bytes / 1000).toFixed(0), 'KB in', mine.length, 'files');
    expect(mine.length).toBe(26);
    expect(bytes).toBeLessThanOrEqual(2100 * 1000);
  });
  test('the palette\'s tint is the mean colour of each tile: the near grass, the minimap and the ground without its paintings follow it', async () => {
    const lin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }, srgb = (c) => 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
    const slots = ['grass', 'forest', 'meadow', 'sand', 'snow', 'dirt', 'rock', 'cliff'];
    for (const [i, k] of GROUND.entries()) for (const f of ['src', 'lo']) {
      const T = await px(M.textures[`duskwick_${k}_hd`][f]), s = [0, 0, 0], n = T.w * T.h;
      for (let q = 0; q < T.data.length; q += 4) for (let c = 0; c < 3; c++) s[c] += lin(T.data[q + c]) / n;
      const h = parseInt(PALETTES.duskwick.tint[slots[i]].slice(1), 16), off = s.map((v, c) => Math.abs(srgb(v) - ((h >> (16 - 8 * c)) & 255)));
      expect([k, f, Math.max(...off) < 3]).toEqual([k, f, true]);
    }
  });
  test('every ground tile goes on over its edges, and none has a broad blotch that would show again every 7 m', async () => {
    for (const k of GROUND) for (const f of ['src', 'lo']) {
      const e = M.textures[`duskwick_${k}_hd`], T = await px(e[f]), n = T.w, L = new Float32Array(n * n);
      for (let i = 0; i < n * n; i++) L[i] = 0.3 * T.data[i * 4] + 0.59 * T.data[i * 4 + 1] + 0.11 * T.data[i * 4 + 2];
      const step = (a, b, down) => { let s = 0; for (let i = 0; i < n; i++) s += Math.abs(down ? L[a * n + i] - L[b * n + i] : L[i * n + a] - L[i * n + b]); return s / n; };
      for (const down of [true, false]) {
        // the step from its last row to its first, against the usual step between two of webp's 16 px blocks
        const inner = []; for (let q = 15; q + 1 < n; q += 16) inner.push(step(q, q + 1, down));
        inner.sort((a, b) => a - b);
        expect([k, f, down, step(n - 1, 0, down) < inner[inner.length >> 1] * 1.8 + 1.5]).toEqual([k, f, down, true]);
      }
      // sixteen squares of it are nearly as light as each other
      const box = Array(16).fill(0); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) box[Math.floor((y * 4) / n) * 4 + Math.floor((x * 4) / n)] += L[y * n + x] / (n * n / 16);
      const mean = box.reduce((a, b) => a + b) / 16;
      expect([k, f, Math.max(...box.map((v) => Math.abs(v - mean))) < 4]).toEqual([k, f, true]);
    }
  });
  test('the cards are cut clean: clear corners, no white left round the paint', async () => {
    const CARDS = [...['card_palmfrond', 'card_moth', 'card_lantern_string', 'fan_card', 'card_steam', 'card_lagoonglow'].map((k) => 'duskwick_' + k), 'card_fx_zpuff'];   // (the acorns' z: S-086b)
    for (const k of CARDS) {
      const T = await px(M.billboards[k].src);
      for (const [x, y] of [[0, 0], [T.w - 1, 0], [0, T.h - 1], [T.w - 1, T.h - 1]]) expect([k, T.at(x, y)[3]]).toEqual([k, 0]);
      let solid = 0, white = 0;
      for (let i = 0; i < T.data.length; i += 4) { const a = T.data[i + 3]; if (a > 128) solid++; if (a > 20 && T.data[i] > 247 && T.data[i + 1] > 247 && T.data[i + 2] > 247) white++; }
      expect([k, solid > T.w * T.h * 0.004]).toEqual([k, true]);
      if (!/steam|glow/.test(k)) expect([k, white / solid < 0.01]).toEqual([k, true]);
    }
    // seen small, an edge keeps its paint's colour: what the first three mip levels average into it from the clear pixels round it is paint
    // too, not black (which inked a dotted black edge round every plant). Each edge texel's colour against the mean of the paint alone in it
    for (const k of CARDS) {
      const T = await px(M.billboards[k].src), light = (q, i) => 0.3 * q[i] + 0.59 * q[i + 1] + 0.11 * q[i + 2];
      const half = (q, w, h) => { const o = new Float64Array(w * h); for (let y = 0; y < h / 2; y++) for (let x = 0; x < w / 2; x++) for (let c = 0; c < 4; c++) { const i = (2 * y * w + 2 * x) * 4 + c; o[((y * w) / 2 + x) * 4 + c] = (q[i] + q[i + 4] + q[i + w * 4] + q[i + w * 4 + 4]) / 4; } return o; };
      let gpu = Float64Array.from(T.data), paint = gpu.map((v, i) => (i % 4 === 3 ? v : (v * gpu[i | 3]) / 255));
      for (let l = 1, w = T.w, h = T.h; l <= 3; l++, w /= 2, h /= 2) {
        gpu = half(gpu, w, h); paint = half(paint, w, h);
        let got = 0, want = 0;
        for (let i = 0; i < gpu.length; i += 4) if (gpu[i + 3] > 40 && gpu[i + 3] < 215) { got += light(gpu, i); want += (light(paint, i) * 255) / gpu[i + 3]; }
        expect([k, l, want > 0 && got / want > 0.94]).toEqual([k, l, true]);
      }
    }
    // the moth's body keeps still while its wings beat: the middle of its darkest dots, its eyes, in each frame
    const T = await px(M.billboards.duskwick_card_moth.src), eyes = [0, 1, 2, 3].map((f) => {
      let sx = 0, n = 0;
      for (let y = 40; y < 200; y++) for (let x = 100; x < 156; x++) { const c = T.at(f * 256 + x, y); if (c[3] > 200 && c[0] + c[1] + c[2] < 260) { sx += x; n++; } }
      return sx / n;
    });
    for (const x of eyes) expect(Math.abs(x - 128)).toBeLessThan(5);
  });
  test('S-086b: the acorn\'s z is core, 128² and ≤ 8 KB; Duskwick\'s two sketches are its bundle\'s, 512 × 288 and ≤ 45 KB', async () => {
    const Z = M.billboards.card_fx_zpuff, T = await px(Z.src);
    expect([Z.realm, T.w, T.h, statSync(join(ROOT, Z.src)).size <= 8 * 1024]).toEqual([undefined, 128, 128, true]);
    for (const k of ['sketch_duskwick_1', 'sketch_duskwick_2']) { const e = M.ui[k], q = await px(e.src); expect([k, e.realm, q.w, q.h, statSync(join(ROOT, e.src)).size <= 45 * 1024]).toEqual([k, 'duskwick', 512, 288, true]); }
  });
  test('the painted map lies on the land: water where there is water, planks where there are decks, sand and paths where they run', async () => {
    const W = generateRealm('duskwick'), T = await px(M.ui.map_duskwick.src), k = T.w / W.size;
    const at = (x, z) => { let s = [0, 0, 0]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) T.at(Math.round((x + W.half) * k) + i, Math.round((z + W.half) * k) + j).slice(0, 3).forEach((v, c) => { s[c] += v / 9; }); return s; };
    const teal = ([r, , b]) => b > r + 15, paper = ([r, g, b]) => r > 225 && g > 185 && b > 120 && b < 185, plank = ([r, g, b]) => r > g + 35 && g > b + 30 && r < 215;
    for (const [x, z] of [[-30, 70], [20, 120], [-8, 148], [40, 95], [-60, 95], [-8, 160]]) expect([x, z, teal(at(x, z))]).toEqual([x, z, true]);
    for (const [x, z] of [[-210, -200], [0, -200], [205, 60], [-200, 40], [100, 190]]) expect([x, z, paper(at(x, z))]).toEqual([x, z, true]);
    for (const [x, z] of [[-8, 88], [-8, 45], [-50, 90.9], [30, 89.2], [-8, 125]]) expect([x, z, plank(at(x, z))]).toEqual([x, z, true]);
    // coming in from the sea, the coast's ink line is where the ground rises out of the water
    const off = [];
    for (let a = 0; a < 360; a += 4) {
      if ((a > 165 && a < 205) || (a > 20 && a < 65)) continue;   // (the lagoon's mouth; the headland's cliffs, stacks and the Vault Stair)
      const s = Math.sin((a * Math.PI) / 180), c = -Math.cos((a * Math.PI) / 180), first = (f) => { for (let r = W.shoreAt(a) + 14; r > 100; r -= 0.25) if (f(s * r, c * r)) return r; return 0; };
      off.push(Math.abs(first((x, z) => at(x, z).reduce((p, q) => p + q) < 520) - first((x, z) => W.hAt(x, z) > 0.02)));
    }
    expect(off.length).toBeGreaterThan(60);
    off.sort((p, q) => p - q);
    expect([off[off.length >> 1] < 1.5, off[Math.floor(off.length * 0.95)] < 3]).toEqual([true, true]);
    // the paths show pale: lighter than the ground 7 m to either side, nearly everywhere
    const L = (q) => q[0] + q[1] + q[2];
    for (const id of ['P1', 'P2']) {
      const P = W.paths[id].slice(12, -14); let ok = 0;
      for (let i = 1; i < P.length; i++) { const dx = P[i].x - P[i - 1].x, dz = P[i].z - P[i - 1].z, l = Math.hypot(dx, dz) || 1, m = L(at(P[i].x, P[i].z)); if (m > L(at(P[i].x - (dz / l) * 7, P[i].z + (dx / l) * 7)) && m > L(at(P[i].x + (dz / l) * 7, P[i].z - (dx / l) * 7))) ok++; }
      expect([id, ok / P.length > 0.85]).toEqual([id, true]);
    }
  });
});

// ------------------------------------------------------------------ S-029b: the manifest audit
const KB = 1024;   // the limits below are in KiB (× 1024 bytes), like LIMITS above
const SECTIONS = ['sprites', 'textures', 'billboards', 'models', 'ui'];
/** the files an entry points at: src, lo, tall, atlas, loAtlas */
const FILE_FIELDS = ['src', 'lo', 'tall', 'atlas', 'loAtlas'];
const entryOf = (v) => (v ? (typeof v === 'string' ? { src: v } : v) : null);
/** every manifest entry as [section, key, entry] */
function entries(M) {
  const out = [];
  for (const sec of SECTIONS) for (const [k, v] of Object.entries(M[sec] || {})) { const e = entryOf(v); if (e) out.push([sec, k, e]); }
  return out;
}
/** the commented manifest slots, as 'section.key': a `// <key>: {` line inside a section's block (the models waiting for
 *  a GLB from an ART BRIEF) */
function commentedSlots() {
  const out = [];
  let sec = null;
  for (const line of readFileSync(join(ROOT, 'assets', 'manifest.js'), 'utf8').split('\n')) {
    const open = line.match(/^ {2}(\w+): \{/);
    if (open) { sec = open[1]; continue; }
    if (/^ {2}\},?\s*$/.test(line)) { sec = null; continue; }
    const c = line.match(/^\s*\/\/ (\w+): \{/);
    if (c && sec) out.push(sec + '.' + c[1]);
  }
  return out;
}

/** files that no manifest entry references, each with the reason it ships */
const UNREFERENCED_OK = {
  'assets/manifest.js': 'the manifest itself',
  'assets/fonts/Fredoka.ttf': 'the UI font (styles.css @font-face)',
  'assets/fonts/OFL.txt': 'the font\'s licence, shipped beside it',
  'assets/ui/app-icon-192.png': 'PWA icon (manifest.webmanifest) and apple-touch-icon (index.html)',
  'assets/ui/app-icon-512.png': 'PWA icon (manifest.webmanifest)',
  'assets/ui/app-icon-maskable-512.png': 'PWA maskable icon (manifest.webmanifest)',
};
/** files under assets/ that are not game assets: READMEs and docs-only notes */
const notAsset = (rel) => /^assets\/(?:.*\/)?README[^/]*$/i.test(rel);

/** entries the 1024² rule does not cover beyond the name exemptions, each with the reason */
const SIDE_OK = {
  'ui.loading_bg': 'the boot loading card (and every realm\'s card without its own load_<id>): loading cards are exempt',
  'ui.ui_journal_cover': '1536×1024, the key-art exception its row names (art-audio.md #ui)',
  'ui.ui_chart_world': '1600×1000, the sea chart (steps/M09-M12.md S-080, R20)',
  'textures.surf_detail': 'a vertical strip of six 512² detail layers (each tiles alone): no layer is over 1024²',
};
/** the per-asset limits (art-audio.md #bundles §4.1) that apply to one file of one entry: [{ rule, bytes? , side? }] */
function limitsOf(sec, key, field, file) {
  const out = [];
  const image = /\.(?:png|jpe?g|webp|ktx2)$/i.test(file), ktx2 = /\.ktx2$/i.test(file);
  // one texture ≤ 1024² (each side), in every image section; key art and loading cards are exempt by name or in SIDE_OK
  if (image && !/^(?:title|ending_art$|load_|actcard_)/.test(key) && !Object.hasOwn(SIDE_OK, sec + '.' + key)) out.push({ rule: 'image ≤ 1024²', side: 1024 });
  // a GPU-ready .ktx2 (UASTC 4×4 ≈ 8 bpp with its mip chain, Zstandard over a mild RDO: tools/encode-ktx2.mjs) holds
  // ≈ 10× the bytes of a .webp of the same art and replaces its upload-time decode and mip generation
  if (field === 'src' && /_hd$/.test(key)) out.push(ktx2 ? { rule: '*_hd .ktx2 ≤ 1280 KB', bytes: 1280 * KB } : { rule: '*_hd ≤ 110 KB', bytes: 110 * KB });
  if (field === 'lo' && /_hd$/.test(key)) out.push(ktx2 ? { rule: '*_hd lo .ktx2 ≤ 384 KB', bytes: 384 * KB } : { rule: '*_hd lo ≤ 40 KB', bytes: 40 * KB });
  if (field === 'src' && /^portrait_/.test(key)) out.push({ rule: 'portrait_* ≤ 60 KB', bytes: 60 * KB });
  if (field === 'src' && (/^card_/.test(key) || (sec === 'billboards' && /\.webp$/i.test(file)))) out.push({ rule: 'card_* / painted billboard webp ≤ 150 KB', bytes: 150 * KB });
  if ((field === 'src' || field === 'lo') && /^(?:load|map)_/.test(key)) out.push({ rule: 'load_* / map_* ≤ 200 KB', bytes: 200 * KB });
  if (/\.glb$/i.test(file)) out.push({ rule: '.glb ≤ 700 KB', bytes: 700 * KB });
  return out;
}
/** shipped files over a limit, at their size when this list was made: { bytes } grandfathers a byte limit and { dims:
 *  [w, h] } the 1024² rule, each only up to the recorded value (they may not grow); a row covers only what it records.
 *  S-309 re-encodes them and empties the list; a row whose file is back within every limit must go. */
const LEGACY = {
  // the WP8 water and planks: jpgs (the bible's limits assume webp, art-audio.md #bundles §4.1); the splat layers, the
  // cliff and the cobble are .ktx2 now (their own limits above)
  'assets/textures/water_hd.jpg': { bytes: 170909 },
  'assets/textures/water_hd_lo.jpg': { bytes: 57700 },
  'assets/textures/planks_hd.jpg': { bytes: 182042 },
  'assets/textures/planks_hd_lo.jpg': { bytes: 53167 },
};

/** every limit check over the manifest → { over: ['file: rule (have)'], grew: [...], stale: [...] } */
function auditLimits(M) {
  const over = [], grew = [], hit = new Set();
  for (const [sec, key, e] of entries(M)) {
    for (const field of ['src', 'lo']) {
      const file = e[field];
      if (typeof file !== 'string') continue;
      let bytes, dims = null;
      try { bytes = statSync(join(ROOT, file)).size; } catch (err) { continue; }   // a missing file is its own check
      for (const L of limitsOf(sec, key, field, file)) {
        if (L.side) {
          dims = dims || imageSize(join(ROOT, file));
          if (!dims) { over.push(`${file}: unreadable image header`); continue; }
          if (dims[0] <= L.side && dims[1] <= L.side) continue;
        } else if (bytes <= L.bytes) continue;
        const have = L.side ? `${dims[0]}×${dims[1]}` : `${(bytes / KB).toFixed(1)} KB`;
        const leg = LEGACY[file], cap = leg && (L.side ? leg.dims : leg.bytes);
        if (cap == null) { over.push(`${sec}.${key} ${file}: ${L.rule} (${have})`); continue; }
        hit.add(file);
        if (L.side) { if (dims[0] > cap[0] || dims[1] > cap[1]) grew.push(`${file}: ${dims.join('×')} > its LEGACY ${cap.join('×')}`); }
        else if (bytes > cap) grew.push(`${file}: ${bytes} bytes > its LEGACY ${cap}`);
      }
    }
  }
  const stale = Object.keys(LEGACY).filter((f) => !hit.has(f));
  return { over, grew, stale };
}

describe('the KTX2 terrain textures (tools/encode-ktx2.mjs)', () => {
  const M = manifest(), SLOTS = ['grass', 'forest', 'meadow', 'sand', 'snow', 'dirt', 'rock'];
  const ktx = entries(M).filter(([, , e]) => /\.ktx2$/i.test(e.src));
  test('the 7 splat layers, the cliff and the cobble (src 1024², lo 512²) and the sandbox ground (1024²) are .ktx2', () => {
    expect(ktx.map(([sec, k]) => sec + '.' + k).sort()).toEqual([...SLOTS, 'cliff', 'cobble'].map((k) => `textures.${k}_hd`).concat('textures.sandbox_lilac_hd').sort());
    for (const [, k, e] of ktx) {
      expect([k, imageSize(join(ROOT, e.src))]).toEqual([k, [1024, 1024]]);
      if (k !== 'sandbox_lilac_hd') expect([k, imageSize(join(ROOT, e.lo))]).toEqual([k, [512, 512]]);
    }
  });
  test('each file: UASTC (Basis), Zstandard, sRGB, a 2D texture with its full mip chain', () => {
    const bad = [];
    for (const [, k, e] of ktx) {
      for (const f of [e.src, e.lo].filter(Boolean)) {
        const h = ktx2Header(readFileSync(join(ROOT, f)));
        const want = { vkFormat: 0, supercompression: 2, colorModel: 166, transfer: 2, depth: 0, faces: 1, levels: Math.log2(h ? h.width : 1) + 1 };
        const have = h && Object.fromEntries(Object.keys(want).map((n) => [n, h[n]]));
        if (!h || JSON.stringify(have) !== JSON.stringify(want) || !(h.layers <= 1)) bad.push(`${k} ${f}: ${JSON.stringify(h)}`);
      }
    }
    expect(bad).toEqual([]);
  });
  test('each entry carries avg: its linear RGB mean (js/perf/grass.js reads it, a compressed texture has no <img>)', () => {
    for (const [, k, e] of ktx) {
      expect([k, Array.isArray(e.avg) && e.avg.length === 3 && e.avg.every((v) => typeof v === 'number' && v >= 0 && v <= 1)]).toEqual([k, true]);
    }
  });
});

describe('the manifest audit (S-029b, art-audio.md #bundles)', () => {
  const M = manifest();
  const all = entries(M);
  const files = [];
  (function walk(dir) {
    for (const d of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
      const rel = dir + '/' + d.name;
      if (d.isDirectory()) walk(rel); else files.push(rel);
    }
  })('assets');

  test('every uncommented entry\'s files exist (src, lo, tall, atlas, loAtlas)', () => {
    const missing = [];
    for (const [sec, k, e] of all) {
      if (typeof e.src !== 'string' || !e.src) missing.push(`${sec}.${k}: no src`);
      for (const f of FILE_FIELDS) {
        if (e[f] == null) continue;
        let ok = false;
        try { ok = statSync(join(ROOT, e[f])).isFile(); } catch (err) { /* missing */ }
        if (!ok) missing.push(`${sec}.${k}.${f}: ${e[f]}`);
      }
    }
    expect(missing).toEqual([]);
  });

  test('every file under assets/ is referenced by an entry or listed in UNREFERENCED_OK with a reason', () => {
    const ref = new Set();
    for (const [, , e] of all) for (const f of FILE_FIELDS) if (typeof e[f] === 'string') ref.add(e[f].replace(/^\.\//, ''));
    const loose = files.filter((f) => !ref.has(f) && !Object.hasOwn(UNREFERENCED_OK, f) && !notAsset(f));
    expect(loose).toEqual([]);
    // each UNREFERENCED_OK row names a file that exists and is still unreferenced
    expect(Object.keys(UNREFERENCED_OK).filter((f) => !files.includes(f) || ref.has(f))).toEqual([]);
  });

  test('realm tags: a file under assets/realms/<id>/ belongs to an entry tagged realm: <id>, and the reverse', () => {
    const bad = [];
    for (const [sec, k, e] of all) {
      const tag = e.realm == null ? null : e.realm;
      if (tag != null && !(typeof tag === 'string' && /^[a-z0-9_]+$/.test(tag))) { bad.push(`${sec}.${k}: realm tag ${JSON.stringify(tag)}`); continue; }
      for (const f of FILE_FIELDS) {
        if (typeof e[f] !== 'string') continue;
        const m = e[f].replace(/^\.\//, '').match(/^assets\/realms\/([^/]+)\//);
        const dir = m ? m[1] : null;
        if (dir !== tag) bad.push(`${sec}.${k}.${f}: ${e[f]} ${dir ? `is in realm ${dir}'s folder` : 'is a core file'} but the entry ${tag ? `is tagged realm: '${tag}'` : 'has no realm tag'}`);
      }
    }
    expect(bad).toEqual([]);
  });

  test('per-asset limits: 1024² images (key art and loading cards exempt), *_hd 110 / lo 40 KB (.ktx2: 1280 / 384 KB), portraits 60, cards 150, loading cards and maps 200, GLBs 700', () => {
    const { over, grew } = auditLimits(M);
    expect(over).toEqual([]);
    expect(grew).toEqual([]);
  });

  test('every LEGACY row is still over a limit (S-309 removes the rows it fixes); every SIDE_OK row is a manifest key', () => {
    expect(auditLimits(M).stale).toEqual([]);
    const keys = new Set(all.map(([sec, k]) => sec + '.' + k));
    expect(Object.keys(SIDE_OK).filter((k) => !keys.has(k))).toEqual([]);
  });

  test('every manifest key (commented models slots too) has a valid FALLBACKS row, and every row names a manifest key', () => {
    const keys = [...all.map(([sec, k]) => sec + '.' + k), ...commentedSlots()];
    expect(commentedSlots().length).toBeGreaterThan(0);
    expect(keys.filter((k) => !Object.hasOwn(FALLBACKS, k))).toEqual([]);
    expect(Object.keys(FALLBACKS).filter((k) => !keys.includes(k))).toEqual([]);
    expect(Object.entries(FALLBACKS).filter(([, c]) => !fallbackKind(c)).map(([k, c]) => `${k}: ${c}`)).toEqual([]);
    // F-home:<key> names a key that exists in the manifest (any section)
    const flat = new Set(all.map(([, k]) => k));
    expect(Object.entries(FALLBACKS).filter(([, c]) => fallbackKind(c) === 'home' && !flat.has(c.slice(7))).map(([k, c]) => `${k}: ${c}`)).toEqual([]);
  });
});
