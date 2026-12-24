// The roadmap's generated tables (S-078b): INDEX.md's overview says what docs/roadmap/hours.json says (docs/roadmap/tools/build-index.py wrote it from there),
// and README.md's copy of the overview is the same table. Run with `bun test`.
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../docs/roadmap/' + p, import.meta.url), 'utf8');
/** the overview's rows of file `md`, links of INDEX.md itself without the file name */
const overview = (md) => md.split('\n').filter((l) => /^\| (Milestone|\[M\d\d\]\()/.test(l) && l.includes('|')).map((l) => l.replace('](INDEX.md#', '](#'));

test('INDEX.md\'s play columns are hours.json\'s, to 0.1 h', () => {
  const H = JSON.parse(read('hours.json')), [head, ...rows] = overview(read('INDEX.md')), at = head.split('|').map((c) => c.trim()), col = (name) => at.findIndex((c) => c.startsWith(name));
  expect(rows).toHaveLength(35);
  expect(col('Budget')).toBeGreaterThan(0);
  let cum = H.base;
  const wrong = [];
  for (const r of rows) {
    const c = r.split('|').map((x) => x.trim()), id = /M\d\d/.exec(c[1])[0];
    cum += H.milestones[id];
    if (!(Math.abs(parseFloat(c[col('Play added')]) - H.milestones[id]) <= 0.1) || !(Math.abs(+c[col('Cumulative')] - cum) <= 0.1)) wrong.push(`${id}: ${c[col('Play added')]}, ${c[col('Cumulative')]}; the model ${H.milestones[id]}, ${cum.toFixed(1)}`);
  }
  expect(wrong).toEqual([]);
  expect(cum).toBeCloseTo(H.total, 1);
});

test('README.md\'s milestone table is INDEX.md\'s overview', () => {
  expect(overview(read('README.md'))).toEqual(overview(read('INDEX.md')));
});
