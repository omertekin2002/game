// Records every home post-pass's output for seeds 1-150 (S-016): tests/fixtures/postpass-prints.json is
// { seed: { shells, lanterns, secrets, reasons, thorns, courses, spots, vistas, hollowDoors, waystones, rootDoor, hootsBoard, jetty, beacons } }, each the FNV-1a hash of JSON.stringify of that pass's list.
// A pass is listed only if the world has it. tests/world.test.js checks the lists against this fixture, so a refactor of
// the passes (or a later pass) can never move an earlier pass's items. A new pass adds its key in the PR that adds it;
// an earlier pass's hash never changes.
//   bun tools/postpass-print.mjs            write the fixture
//   bun tools/postpass-print.mjs --check    compare with it instead (exit 1 on any difference)
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { generateWorld } from '../js/world.js';
import { postpassPrint } from '../tests/lib/world-print.js';

const OUT = fileURLToPath(new URL('../tests/fixtures/postpass-prints.json', import.meta.url));
const check = process.argv.includes('--check');
const out = {};
for (let seed = 1; seed <= 150; seed++) out[seed] = postpassPrint(generateWorld(seed));   // generate, hash, drop

if (check) {
  const want = JSON.parse(readFileSync(OUT, 'utf8')), bad = [];
  for (const seed in out) if (JSON.stringify(out[seed]) !== JSON.stringify(want[seed])) bad.push(seed);
  console.log(bad.length ? `postpass prints differ on seeds ${bad.join(', ')}` : 'postpass prints unchanged on seeds 1-150');
  process.exit(bad.length ? 1 : 0);
}
writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log(`wrote ${OUT} (${Object.keys(out).length} seeds)`);
