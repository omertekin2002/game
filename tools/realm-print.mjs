// Freezes a realm's generation (S-018, the frozen-realm rule in docs/roadmap/bible/systems.md#realm-kinds):
// tests/fixtures/realm-prints/<id>.json is printOf(generateRealm(id)) (tests/lib/world-print.js): dungeonPrint for a
// compiled map (a dungeon or an interior), realmPrint for a debug realm, landPrint (with the walk and reach grids) for a land,
// as its recipe leaves it: the finds passes put on it afterwards (js/realms/isle-finds.js) are in no print. The PR that first
// generates a realm writes its file; tests/realms.test.js checks the realm against it, so later code can never move it.
//   bun tools/realm-print.mjs <id>            write the fixture
//   bun tools/realm-print.mjs <id> --check    compare with it instead (exit 1 on any difference)
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { generateRealm, REALMS } from '../js/realms/index.js';
import { printOf } from '../tests/lib/world-print.js';

const id = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!id || !Object.hasOwn(REALMS, id) || id === 'home') {
  console.error(`usage: bun tools/realm-print.mjs <id> [--check]   (id: ${Object.keys(REALMS).filter((k) => k !== 'home').join(', ')}; home is tests/fixtures/world-prints.json)`);
  process.exit(2);
}
const OUT = fileURLToPath(new URL(`../tests/fixtures/realm-prints/${id}.json`, import.meta.url));
const W = generateRealm(id, REALMS[id].debug || REALMS[id].data ? {} : { postPasses: false }), out = printOf(W);
if (process.argv.includes('--check')) {
  const same = JSON.stringify(out) === JSON.stringify(JSON.parse(readFileSync(OUT, 'utf8')));
  console.log(same ? `${id}: prints unchanged` : `${id}: prints differ from ${OUT}`);
  process.exit(same ? 0 : 1);
}
writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log(`wrote ${OUT}`);
