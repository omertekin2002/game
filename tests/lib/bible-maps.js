// The ```map <id> <level>``` blocks of docs/roadmap/bible/dungeons.md (§8.1, dungeons decision 28): every dungeon and
// Hollow composite, read line for line so tests/dungeon-maps.test.js can hold the data files to them.

/** markdown text → [{ id, level, lines }] in file order (lines exactly as written, trailing spaces kept) */
export function mapBlocks(md) {
  const out = [], rows = md.split('\n');
  for (let i = 0; i < rows.length; i++) {
    const m = /^```map (\S+) (\S+)\s*$/.exec(rows[i]);
    if (!m) continue;
    const lines = [];
    for (i++; i < rows.length && rows[i] !== '```'; i++) lines.push(rows[i]);
    out.push({ id: m[1], level: m[2], lines });
  }
  return out;
}
