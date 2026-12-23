// Splits an in-page suite's tests into shards of about equal time (`suite:k/n` in tests/inpage.mjs). Each test's seconds
// come from tests/inpage-times.json (written from CI logs by tests/inpage-times.mjs); one it does not list counts as
// UNKNOWN. The slowest test goes first, each to the shard with the least time so far, so the split depends only on the
// names and the times: every shard works it out for itself, and together they run every test exactly once whatever the
// times say. A stale or missing time costs balance, never a test.

/** seconds assumed for a test with no time yet: above most, so a new one is not piled onto a full shard */
export const UNKNOWN = 15;

/** names (in the suite's order), times { name: seconds }, n shards → n lists of names, each in the suite's order */
export function shards(names, times, n) {
  if (!(Number.isInteger(n) && n >= 1)) throw new Error(`bad shard count ${n}`);
  if (new Set(names).size !== names.length) throw new Error(`two tests share a name: ${names.find((x, i) => names.indexOf(x) !== i)}`);
  const sec = (x) => (Object.hasOwn(times, x) && times[x] >= 0 ? times[x] : UNKNOWN);
  const out = Array.from({ length: n }, () => ({ t: 0, at: [] }));
  const order = names.map((x, i) => i).sort((a, b) => sec(names[b]) - sec(names[a]) || a - b);
  for (const i of order) {
    const s = out.reduce((best, x) => (x.t < best.t ? x : best));
    s.at.push(i); s.t += sec(names[i]);
  }
  return out.map((s) => s.at.sort((a, b) => a - b).map((i) => names[i]));
}
