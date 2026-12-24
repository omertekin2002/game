// The dungeon map test (S-049; docs/roadmap/bible/dungeons.md §8.1, decision 28): every data module in
// js/realms/dungeons/, js/realms/hollows/ and js/realms/interiors/ (S-054) compiles and solves, and each level whose dungeon has a ```map <id>
// <level>``` block in the bible is that block line for line (a level may opt out with `mapFromBible: false` and a
// `reason`; one a later step builds is named in `levelsToCome` with that step). Test and interior realms (sandbox_*, nook) have no block and are only compiled and solved. A missing
// directory is zero files. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile, solve } from '../js/realms/dungeon-compile.js';
import { mapBlocks } from './lib/bible-maps.js';

const ROOT = join(import.meta.dir, '..'), BIBLE = join(ROOT, 'docs/roadmap/bible/dungeons.md');
const DIRS = ['js/realms/dungeons', 'js/realms/hollows', 'js/realms/interiors'];
const FILES = DIRS.flatMap((d) => (existsSync(join(ROOT, d)) ? readdirSync(join(ROOT, d)).filter((f) => f.endsWith('.js')).sort().map((f) => `${d}/${f}`) : []));
const BLOCKS = existsSync(BIBLE) ? mapBlocks(readFileSync(BIBLE, 'utf8')) : [];

describe('the bible\'s map blocks', () => {
  test('parse: every block has an id, a level and rows; under_roots L1 is d1\'s composite', () => {
    if (!existsSync(BIBLE)) return;
    expect(BLOCKS.length).toBeGreaterThan(0);
    for (const b of BLOCKS) {
      expect(b.id).toMatch(/^[a-z0-9_]+$/);
      expect(b.level).toMatch(/^[A-Z][0-9A-Z]*$/);   // L1, LA, F16 ...
      expect(b.lines.length).toBeGreaterThan(0);
    }
    const d1 = BLOCKS.find((b) => b.id === 'under_roots' && b.level === 'L1');
    expect(d1.lines[0]).toBe('          #####X#####');
    expect(d1.lines[8]).toBe('###############O###############');
    expect(d1.lines.at(-1)).toBe('#####################');
    expect(d1.lines).toHaveLength(41);
  });
  test('the parser keeps rows as written and ignores other fences', () => {
    const md = 'x\n```js\nnope\n```\n```map d_x L2\n#.#\n ## \n```\n```map d_x L3  \n@\n```\n';
    expect(mapBlocks(md)).toEqual([{ id: 'd_x', level: 'L2', lines: ['#.#', ' ## '] }, { id: 'd_x', level: 'L3', lines: ['@'] }]);
  });
});

describe('dungeon and Hollow data files', () => {
  test(`found ${FILES.length} data file(s)`, () => {
    expect(Array.isArray(FILES)).toBe(true);   // zero is fine until the first dungeon step ships one
  });
  for (const file of FILES) {
    test(`${file} compiles, solves and matches the bible`, async () => {
      const data = (await import(join(ROOT, file))).default;
      const r = solve(compile(data));
      expect(r.errors).toEqual([]);
      for (const [name, L] of Object.entries(data.levels)) {
        if (L.mapFromBible === false) { expect(typeof L.reason).toBe('string'); expect(L.reason.length).toBeGreaterThan(0); }
      }
      // every bible level of this id is in the data, line for line, unless that level opts out
      for (const block of BLOCKS.filter((b) => b.id === data.id)) {
        const L = data.levels[block.level], later = (data.levelsToCome || {})[block.level];
        if (!L && later) { expect(typeof later).toBe('string'); expect(later.length).toBeGreaterThan(0); continue; }
        expect(L ? block.level : `${block.level} missing`).toBe(block.level);
        if (L.mapFromBible !== false) expect(L.map).toEqual(block.lines);
      }
    }, 30000);   // (two stones in one room are thousands of states)
    test(`${file}: nothing stands where a hop comes down`, async () => {
      expect(compile((await import(join(ROOT, file))).default).warnings.filter((w) => /comes down/.test(w))).toEqual([]);
    });
    test(`${file}: nor does a player who leaves things undone on his way lose them`, async () => {
      expect(solve(compile((await import(join(ROOT, file))).default), { idle: true }).errors).toEqual([]);
    }, 60000);
  }
});
