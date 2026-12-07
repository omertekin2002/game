// Art assets (S-037b; docs/roadmap/bible/art-audio.md#pack-atlas): (a) tools/pack_atlas.py packs images into equal cells
// and writes the shipped atlas JSON, and --append keeps old cells in place; (b) every manifest `ui` entry with an
// `atlas` has a JSON whose cells fit its image; (c) size limits for the generated keys (later art steps add theirs).
// The Python tools run as `python3 -I` (isolated mode), with Pillow.
// (d) S-029b (art-audio.md #bundles §4.1): every manifest key's files exist and every file under assets/ is referenced,
// realm tags match the files' folders, the per-asset limits hold (image headers read here, no dependencies), and every
// key has a fallback in js/realms/fallbacks.js.
import { describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FALLBACKS, fallbackKind } from '../js/realms/fallbacks.js';

const ROOT = join(import.meta.dir, '..');
const py = (...args) => {
  const r = Bun.spawnSync(['python3', '-I', ...args], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString() };
};
/** an image's [width, height] (Pillow) */
const size = (p) => JSON.parse(py('-c', 'import sys,json;from PIL import Image;print(json.dumps(Image.open(sys.argv[1]).size))', p).out);
/** the RGBA of one pixel */
const pixel = (p, x, y) => JSON.parse(py('-c', 'import sys,json;from PIL import Image;print(json.dumps(Image.open(sys.argv[1]).convert("RGBA").getpixel((int(sys.argv[2]),int(sys.argv[3])))))', p, String(x), String(y)).out);
/** window.ASSET_MANIFEST as assets/manifest.js sets it */
function manifest() {
  const win = {};
  new Function('window', readFileSync(join(ROOT, 'assets', 'manifest.js'), 'utf8'))(win);
  return win.ASSET_MANIFEST;
}

test('Python 3 with Pillow runs in isolated mode (CI: actions/setup-python + pip install pillow, .github/workflows/ci.yml)', () => {
  const r = py('-c', 'import PIL;print(PIL.__version__)');
  expect(r.code === 0 ? 'ok' : `python3 -I cannot import PIL: ${r.err.trim().split('\n').pop()}`).toBe('ok');
});

describe('tools/pack_atlas.py', () => {
  test('three 8 px images land row by row in centred cells; the JSON is the shipped atlas format', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pack-atlas-'));
    try {
      const mk = py('-c', `import sys;from PIL import Image
for i,(n,c,w,h) in enumerate([('a',(255,0,0,255),8,8),('b',(0,255,0,255),8,8),('c',(0,0,255,255),8,4)]):
  Image.new('RGBA',(w,h),c).save(sys.argv[1]+'/'+n+'.png')
Image.new('RGBA',(40,20),(9,9,9,255)).save(sys.argv[1]+'/big.png')`, dir);
      expect(mk.code).toBe(0);
      const r = py('tools/pack_atlas.py', join(dir, 'out.webp'), join(dir, 'out.json'), '16', '12', '2', `a=${dir}/a.png`, `b=${dir}/b.png`, `c=${dir}/c.png`);
      expect(r.code).toBe(0);
      const j = JSON.parse(readFileSync(join(dir, 'out.json'), 'utf8'));
      expect(j).toEqual({ cells: { a: { x: 0, y: 0, w: 16, h: 12 }, b: { x: 16, y: 0, w: 16, h: 12 }, c: { x: 0, y: 12, w: 16, h: 12 } }, size: [32, 24] });
      expect(size(join(dir, 'out.webp'))).toEqual([32, 24]);
      // centred and never scaled up: a's 8 px square sits at x 4-11, y 2-9 of its cell; the cell's corner stays clear
      expect(pixel(join(dir, 'out.webp'), 7, 5)[3]).toBeGreaterThan(200);
      expect(pixel(join(dir, 'out.webp'), 1, 1)[3]).toBeLessThan(30);
      expect(pixel(join(dir, 'out.webp'), 7, 5)[0]).toBeGreaterThan(200);    // red, a
      expect(pixel(join(dir, 'out.webp'), 23, 5)[1]).toBeGreaterThan(200);   // green, b
      // --append keeps a, b and c where they are, repaints b in its own cell and adds d after c; a larger image shrinks
      const r2 = py('tools/pack_atlas.py', join(dir, 'out2.webp'), join(dir, 'out2.json'), '16', '12', '2', `d=${dir}/big.png`, `b=${dir}/c.png`, '--append', join(dir, 'out.json'));
      expect(r2.code).toBe(0);
      const j2 = JSON.parse(readFileSync(join(dir, 'out2.json'), 'utf8'));
      expect(Object.keys(j2.cells)).toEqual(['a', 'b', 'c', 'd']);
      expect(j2.cells.d).toEqual({ x: 16, y: 12, w: 16, h: 12 });
      expect([j2.cells.a, j2.cells.b, j2.cells.c]).toEqual([j.cells.a, j.cells.b, j.cells.c]);
      expect(j2.size).toEqual([32, 24]);
      expect(pixel(join(dir, 'out2.webp'), 7, 5)[0]).toBeGreaterThan(200);    // a's pixels came from out.webp
      expect(pixel(join(dir, 'out2.webp'), 23, 5)[2]).toBeGreaterThan(200);   // b is blue now
      expect(pixel(join(dir, 'out2.webp'), 23, 17)[3]).toBeGreaterThan(200);  // d, shrunk to fit its cell
      // bad input fails loudly
      expect(py('tools/pack_atlas.py', join(dir, 'x.webp'), join(dir, 'x.json'), '16', '12', '2', `a=${dir}/a.png`, `a=${dir}/b.png`).code).not.toBe(0);
      expect(py('tools/pack_atlas.py', join(dir, 'x.webp'), join(dir, 'x.json'), '16', 'twelve', '2', `a=${dir}/a.png`).code).not.toBe(0);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('the manifest\'s ui atlases', () => {
  const M = manifest();
  const atlases = Object.entries(M.ui).filter(([, e]) => e && typeof e === 'object' && e.atlas);
  test('every ui entry with an atlas has a JSON whose cells fit its image', () => {
    expect(atlases.map(([k]) => k)).toContain('icons_journal');
    for (const [k, e] of atlases) {
      const j = JSON.parse(readFileSync(join(ROOT, e.atlas), 'utf8'));
      const [W, H] = size(join(ROOT, e.src));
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
    expect(size(join(ROOT, M.ui.ui_journal_cover.src))).toEqual([1536, 1024]);
  });
});

describe('size limits (art-audio.md: the generated keys of each art step)', () => {
  const M = manifest();
  const LIMITS = { icons_journal: 70 * 1024, ui_journal_cover: 160 * 1024 };   // S-037b
  // S-046: the nine Bestiary cards, 384² webp, ≤ 40 KB each
  for (const k of ['card_slime', 'card_mushroom', 'card_bat', 'card_bee', 'card_crab', 'card_snowpuff', 'card_boss_shroom', 'card_boss_crab', 'card_boss_frost']) LIMITS[k] = 40 * 1024;
  for (const [k, max] of Object.entries(LIMITS)) {
    test(`${k} ≤ ${max / 1024} KB`, () => {
      const e = M.ui[k];
      expect(e && e.src).toBeTruthy();
      expect(statSync(join(ROOT, e.src)).size).toBeLessThanOrEqual(max);
    });
  }
});

// ------------------------------------------------------------------ S-029b: the manifest audit
const KB = 1024;   // the limits below are in KiB (× 1024 bytes), like LIMITS above
const SECTIONS = ['sprites', 'textures', 'billboards', 'models', 'ui'];
/** the files an entry points at: src, lo, atlas, loAtlas */
const FILE_FIELDS = ['src', 'lo', 'atlas', 'loAtlas'];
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

/** [width, height] from a PNG, JPEG or WebP file's header, or null when it is none of those (no dependencies) */
function imageSize(file) {
  const b = readFileSync(file);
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
  'textures.surf_detail': 'a vertical strip of six 512² detail layers (each tiles alone): no layer is over 1024²',
};
/** the per-asset limits (art-audio.md #bundles §4.1) that apply to one file of one entry: [{ rule, bytes? , side? }] */
function limitsOf(sec, key, field, file) {
  const out = [];
  const image = /\.(?:png|jpe?g|webp)$/i.test(file);
  // one texture ≤ 1024² (each side), in every image section; key art and loading cards are exempt by name or in SIDE_OK
  if (image && !/^(?:title|ending_art$|load_|actcard_)/.test(key) && !Object.hasOwn(SIDE_OK, sec + '.' + key)) out.push({ rule: 'image ≤ 1024²', side: 1024 });
  if (field === 'src' && /_hd$/.test(key)) out.push({ rule: '*_hd ≤ 110 KB', bytes: 110 * KB });
  if (field === 'lo' && /_hd$/.test(key)) out.push({ rule: '*_hd lo ≤ 40 KB', bytes: 40 * KB });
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
  // the WP8 terrain layers: jpgs (the bible's limits assume webp, art-audio.md #bundles §4.1)
  'assets/textures/grass_hd.jpg': { bytes: 162778 },
  'assets/textures/grass_hd_lo.jpg': { bytes: 52220 },
  'assets/textures/forest_hd.jpg': { bytes: 233539 },
  'assets/textures/forest_hd_lo.jpg': { bytes: 68238 },
  'assets/textures/meadow_hd.jpg': { bytes: 230607 },
  'assets/textures/meadow_hd_lo.jpg': { bytes: 76065 },
  'assets/textures/sand_hd.jpg': { bytes: 148746 },
  'assets/textures/dirt_hd.jpg': { bytes: 142277 },
  'assets/textures/rock_hd.jpg': { bytes: 124649 },
  'assets/textures/rock_hd_lo.jpg': { bytes: 43374 },
  'assets/textures/water_hd.jpg': { bytes: 170909 },
  'assets/textures/water_hd_lo.jpg': { bytes: 57700 },
  'assets/textures/cobble_hd.jpg': { bytes: 279162 },
  'assets/textures/cobble_hd_lo.jpg': { bytes: 92637 },
  'assets/textures/planks_hd.jpg': { bytes: 182042 },
  'assets/textures/planks_hd_lo.jpg': { bytes: 53167 },
  'assets/textures/cliff_hd.jpg': { bytes: 142475 },
  'assets/textures/cliff_hd_lo.jpg': { bytes: 49044 },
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

  test('the header reader agrees with Pillow on a PNG, a JPEG, lossy / lossless / extended WebPs', () => {
    const dir = mkdtempSync(join(tmpdir(), 'img-size-'));
    try {
      const mk = py('-c', `import sys;from PIL import Image
d=sys.argv[1]
Image.new('RGB',(37,21),(200,10,10)).save(d+'/a.png')
Image.new('RGB',(1500,9),(10,200,10)).save(d+'/b.jpg',quality=80,progressive=True)
Image.new('RGB',(301,77),(10,10,200)).save(d+'/c.webp',quality=80)
Image.new('RGBA',(2049,3),(10,10,200,128)).save(d+'/d.webp',lossless=True)
Image.new('RGBA',(65,129),(10,10,200,128)).save(d+'/e.webp',quality=80)`, dir);
      expect(mk.code).toBe(0);
      expect(['a.png', 'b.jpg', 'c.webp', 'd.webp', 'e.webp'].map((f) => imageSize(join(dir, f)))).toEqual([[37, 21], [1500, 9], [301, 77], [2049, 3], [65, 129]]);
      // and on a sample of the shipped files (one per format)
      for (const f of ['assets/sprites/heart.png', 'assets/textures/grass_hd.jpg', 'assets/ui/icons_journal.webp', 'assets/sprites/cloud_a.webp']) expect([f, imageSize(join(ROOT, f))]).toEqual([f, size(join(ROOT, f))]);
      expect(imageSize(join(ROOT, 'assets', 'manifest.js'))).toBeNull();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test('every uncommented entry\'s files exist (src, lo, atlas, loAtlas)', () => {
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

  test('per-asset limits: 1024² images (key art and loading cards exempt), *_hd 110 / lo 40 KB, portraits 60, cards 150, loading cards and maps 200, GLBs 700', () => {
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
