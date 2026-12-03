// Art assets (S-037b; docs/roadmap/bible/art-audio.md#pack-atlas): (a) tools/pack_atlas.py packs images into equal cells
// and writes the shipped atlas JSON, and --append keeps old cells in place; (b) every manifest `ui` entry with an
// `atlas` has a JSON whose cells fit its image; (c) size limits for the generated keys (later art steps add theirs).
// The Python tools run as `python3 -I` (isolated mode), with Pillow.
import { describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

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
  for (const [k, max] of Object.entries(LIMITS)) {
    test(`${k} ≤ ${max / 1024} KB`, () => {
      const e = M.ui[k];
      expect(e && e.src).toBeTruthy();
      expect(statSync(join(ROOT, e.src)).size).toBeLessThanOrEqual(max);
    });
  }
});
