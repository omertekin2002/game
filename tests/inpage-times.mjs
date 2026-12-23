#!/usr/bin/env node
// Writes tests/inpage-times.json, the measured seconds that balance the in-page shards (tests/lib/shards.mjs), from the
// logs of CI's in-page jobs. Only the suites CI shards need times. A test seen in several logs gets its median.
// Usage, after a green run (any time; a stale file only costs balance):
//   gh run view <run id> --log --allow-escape-sequences > run.log && node tests/inpage-times.mjs run.log [more.log …]
import { readFile, writeFile } from 'node:fs/promises';

const out = new URL('./inpage-times.json', import.meta.url);
const ci = await readFile(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
const sharded = new Set([...ci.matchAll(/([\w-]+):\d+\/\d+/g)].map((m) => m[1]));
const seen = {};
for (const f of process.argv.slice(2)) {
  for (const l of (await readFile(f, 'utf8')).split('\n')) {
    const m = /\s\spass\s\s([\w-]+) › (.+?)\s\s([\d.]+) ms\s*$/.exec(l);
    if (m && sharded.has(m[1])) ((seen[m[1]] ||= {})[m[2]] ||= []).push(Number(m[3]) / 1000);
  }
}
if (!Object.keys(seen).length) throw new Error(`no passing test of ${[...sharded].join(', ')} in ${process.argv.slice(2).join(', ') || 'no log'}`);
const median = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
const times = {};
for (const s of Object.keys(seen).sort()) times[s] = Object.fromEntries(Object.entries(seen[s]).map(([n, a]) => [n, +median(a).toFixed(1)]));
await writeFile(out, JSON.stringify(times, null, 1) + '\n');
for (const s in times) console.log(`${s}: ${Object.keys(times[s]).length} tests, ${Object.values(times[s]).reduce((a, b) => a + b, 0).toFixed(0)} s`);
