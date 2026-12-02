// The S-033 port (js/content/dialogue/home.js): all six villagers say, word for word, what their shipped js/data.js
// lines(S) said, with the one box S-008 / S-011b / S-012 put in front (Shellby's instalment, Hoot's star, else the
// villager's memory line), in every Act I state. S-033a ported Shellby, Ribbit and Miso; S-033b Clover, Hoot, Digby,
// the star box and the memory lines. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import { BOSSES, CFG, NPCS, SECRETS, SEED_ORDER, hootStar, memoryLine, shellbyInstalment } from '../js/data.js';
import { THORNS, gateFlag } from '../js/gates.js';
import { freshState, loadSave } from '../js/save.js';
import { mulberry32 } from '../js/util.js';
import { afterTalk, entriesFor, introLines, pick, talkLines } from '../js/dialogue.js';

const PORTED = ['shellby', 'ribbit', 'miso', 'clover', 'hoot', 'digby'];
const HEARTS = ['hc_meadow', 'hc_shores', 'hc_peaks', 'hc_woods'];
const def = (id) => NPCS.find((n) => n.id === id);
const clone = (S) => structuredClone(S);
/** the flags the old code wrote on a Talk: inst:N (S-008), seen:hoot.star (S-011b), mem:<npc>:1 (S-012) */
const boxFlags = (S) => Object.fromEntries(Object.entries(S.flags || {}).filter(([k]) => k.startsWith('inst:') || k.startsWith('mem:') || k === 'seen:hoot.star'));

/** the one box the old talkTo put before the lines: Shellby's instalment or Hoot's star, else the memory line */
function box(id, S, hour) {
  return (id === 'shellby' ? shellbyInstalment(S) : id === 'hoot' ? hootStar(S, hour) : null) || memoryLine(id, S);
}
/** what the player saw before the port: that box (when one applied), then lines(S) */
function before(id, S, hour) {
  const b = box(id, S, hour);
  return [...(b ? [b.text] : []), ...def(id).lines(S)];
}
/** the old code's flag write after that Talk (talkTo set S.flags[box.key]) */
function beforeFlags(id, S, hour) {
  const b = box(id, S, hour);
  if (b) S.flags[b.key] = true;
  return S;
}
const ctx = (hour) => ({ only: 'port', hour });
const after = (id, S, hour) => talkLines(id, S, ctx(hour));

// ---------------------------------------------------------------- the states
const FIXTURES = new URL('./fixtures/saves/', import.meta.url);
const fixtureStates = () => readdirSync(FIXTURES).filter((f) => f.endsWith('.json')).sort()
  .flatMap((f) => {
    const S = loadSave(JSON.parse(readFileSync(new URL(f, FIXTURES), 'utf8')), CFG.seed);
    return [12, 22].map((hour) => ({ name: `${f} @${hour}h`, S, hour }));   // by day and at night (Hoot's star)
  });

// the hours the draws pick from: both edges of Hoot's night window (19.8 h to 4.6 h) and either side of them
const HOURS = [0, 3, 4.5, 4.6, 7, 12, 17.5, 19.7, 19.8, 22, 23.9];

/** 2,000 Act I states from mulberry32(7151), each field drawn as the step's spec says */
function randomStates(n = 2000) {
  const rnd = mulberry32(7151), coin = () => rnd() < 0.5, of = (a) => a[Math.floor(rnd() * a.length)];
  const subset = (ids) => Object.fromEntries(ids.filter(() => coin()).map((k) => [k, true]));
  const out = [];
  for (let i = 0; i < n; i++) {
    const S = freshState(CFG.seed);
    S.seeds = Object.fromEntries(SEED_ORDER.map((k) => [k, of([0, 1, 2])]));
    const allPlaced = SEED_ORDER.every((k) => S.seeds[k] === 2);
    S.ending = allPlaced && coin();
    S.bosses = Object.fromEntries(SEED_ORDER.filter((k) => S.seeds[k] > 0 || coin()).map((k) => [k, true]));
    const beaten = Object.keys(S.bosses);
    S.errands = { clover: of([0, 1, 2]), ...(S.ending ? { ribbit: of([0, 1, 2]) } : {}) };
    S.shells = { ...subset([1, 2, 3, 4, 5].map((k) => 'shell' + k)), ...(S.errands.ribbit === 1 ? subset([1, 2, 3, 4].map((k) => 'lantern' + k)) : {}) };
    S.chests = subset(HEARTS);
    S.secrets = subset(SECRETS.map((s) => s.id));
    S.rematches = S.ending ? subset(beaten) : {};
    S.plushies = subset(beaten);
    S.shopHeart = coin();
    S.swordLevel = of([1, 2]);
    // calm:<id>: the order the beaten guardians were calmed in (a shuffle), as the handover numbers it
    const order = beaten.slice().sort(() => rnd() - 0.5), calm = Object.fromEntries(order.map((k, j) => ['calm:' + k, j + 1]));
    S.flags = {
      ...subset(['inst:1', 'inst:2', 'inst:3']), ...subset(THORNS.map((t) => gateFlag(t.id))),
      ...(rnd() < 0.8 ? calm : {}), ...subset(PORTED.map((id) => `mem:${id}:1`)), ...subset(['seen:hoot.star']),
      ...(rnd() < 0.1 ? { wennaAwake: true } : {}),
    };
    const hour = of(HOURS);
    S.tod = hour / 24;
    out.push({ name: 'random #' + i, S, hour });
  }
  return out;
}

/** hand-made edges the draws reach rarely: the parade at every lantern count, every instalment heard-set after the
 *  bloom, Clover's shells at every count, and each memory line's first fact on its own */
function edgeStates() {
  const out = [], all = Object.fromEntries(SEED_ORDER.map((k) => [k, true]));
  const bloomed = (p) => ({ ...freshState(CFG.seed), seeds: Object.fromEntries(SEED_ORDER.map((k) => [k, 2])), bosses: { ...all }, ending: true, ...p });
  for (const st of [0, 1, 2]) for (let n = 0; n <= 4; n++) {
    out.push({ name: `edge parade ${st}/${n}`, hour: 12, S: bloomed({ errands: { ribbit: st }, shells: Object.fromEntries([1, 2, 3, 4].slice(0, n).map((i) => ['lantern' + i, true])), flags: { 'inst:1': true, 'inst:2': true, 'inst:3': true } }) });
  }
  for (let m = 0; m < 8; m++) {
    const flags = Object.fromEntries([1, 2, 3].filter((k) => m & (1 << (k - 1))).map((k) => ['inst:' + k, true]));
    out.push({ name: `edge bloom inst ${m}`, hour: 12, S: bloomed({ flags, rematches: m & 1 ? { ...all } : {} }) });
  }
  for (const st of [0, 1, 2]) for (let n = 0; n <= 5; n++) {
    const S = { ...freshState(CFG.seed), seeds: { woods: 0, peaks: 0, shores: 1 }, bosses: { shores: true }, errands: { clover: st },
      shells: Object.fromEntries([1, 2, 3, 4, 5].slice(0, n).map((i) => ['shell' + i, true])), flags: { 'calm:shores': 1 } };
    out.push({ name: `edge shells ${st}/${n}`, hour: 12, S });
  }
  for (const id of SEED_ORDER) {
    const S = { ...freshState(CFG.seed), seeds: { woods: 0, peaks: 0, shores: 0, [id]: 2 }, bosses: { [id]: true }, flags: { ['calm:' + id]: 1 } };
    out.push({ name: `edge first calm ${id}`, hour: 12, S }, { name: `edge first calm ${id} @night`, hour: 22, S });
  }
  return out;
}

const STATES = [...fixtureStates(), ...randomStates(), ...edgeStates()];

describe('S-033: the ported villagers say what lines(S) said', () => {
  test('the states cover every branch: each ported entry is the main or the prepend of some state', () => {
    expect(STATES.length).toBe(fixtureStates().length + 2000 + edgeStates().length);
    const used = new Set();
    for (const { S, hour } of STATES) for (const id of PORTED) {
      const p = pick(id, S, ctx(hour));
      if (p) for (const e of [p.main, p.pre]) if (e) used.add(e.id);
    }
    const all = PORTED.flatMap((id) => entriesFor(id).filter((e) => e.port).map((e) => e.id));
    expect(all.length).toBe(33);   // S-033a 17; S-033b Clover 5, Hoot 3 and the star, Digby 1, six memory lines
    expect(all.filter((id) => !used.has(id))).toEqual([]);
  });

  test('every fixture and every generated state: before === after, for all six', () => {
    const bad = [];
    for (const { name, S, hour } of STATES) for (const id of PORTED) {
      const want = before(id, clone(S), hour), got = after(id, clone(S), hour);
      if (JSON.stringify(want) !== JSON.stringify(got)) bad.push({ name, id, want, got });
      if (bad.length > 5) break;
    }
    expect(bad).toEqual([]);
  });

  test('every line of every entry is seen somewhere: each memory row, the shell counts, Digby\'s every branch', () => {
    const seen = new Set();
    for (const { S, hour } of STATES) for (const id of PORTED) for (const l of pick(id, S, ctx(hour)).lines) seen.add(l);
    const lineIds = PORTED.flatMap((id) => entriesFor(id).filter((e) => e.port).flatMap((e) => e.lines.map((l) => (typeof l === 'string' ? l : l.t))));
    expect([...new Set(lineIds)].filter((l) => !seen.has(l))).toEqual([]);
  });

  test('afterTalk sets the same inst:*, mem:* and seen:hoot.star flags the old code set, Talk after Talk', () => {
    const bad = [];
    for (const { name, S, hour } of STATES) for (const id of PORTED) {
      // three Talks in a row: each must tell (and mark) the same box as the old code did
      const a = clone(S), b = clone(S);
      for (let i = 0; i < 3; i++) {
        beforeFlags(id, a, hour);
        afterTalk(pick(id, b, ctx(hour)), b);
        if (JSON.stringify(boxFlags(a)) !== JSON.stringify(boxFlags(b))) { bad.push({ name, id, talk: i + 1, want: boxFlags(a), got: boxFlags(b) }); break; }
        if (JSON.stringify(before(id, a, hour)) !== JSON.stringify(after(id, b, hour))) { bad.push({ name, id, talk: i + 2, lines: true }); break; }
      }
      if (bad.length > 5) break;
    }
    expect(bad).toEqual([]);
  });

  test('a Talk writes only its box\'s flags: inst:N and seen:<entry>, seen:hoot.star, or mem:<npc>:1', () => {
    const ok = (id, k) => k === `mem:${id}:1` || (id === 'shellby' && /^(inst:[123]|seen:home\.shellby\.inst(1|2|3|3b))$/.test(k)) || (id === 'hoot' && k === 'seen:hoot.star');
    const bad = [];
    for (const { name, S, hour } of STATES.slice(0, 400)) for (const id of PORTED) {
      const T = clone(S);
      for (const ev of afterTalk(pick(id, T, ctx(hour)), T)) if (ev.ev !== 'flag' || ev.value !== true || !ok(id, ev.key)) bad.push({ name, id, ev });
    }
    expect(bad).toEqual([]);
    // Hoot at night after the first seed is home, with Grumble calmed: the star first, the memory line on the next Talk
    const S = { ...freshState(CFG.seed), seeds: { woods: 2, peaks: 0, shores: 0 }, bosses: { woods: true }, flags: { 'calm:woods': 1 } };
    const p1 = pick('hoot', S, ctx(22));
    expect([p1.pre.id, p1.main.id]).toEqual(['hoot.star', 'home.hoot.paper']);
    expect(afterTalk(p1, S)).toEqual([{ ev: 'flag', key: 'seen:hoot.star', value: true }]);
    const p2 = pick('hoot', S, ctx(22));
    expect([p2.pre.id, p2.lines[0]]).toEqual(['home.hoot.mem1', 'home.npc.hoot.mem.1.1']);
    expect(afterTalk(p2, S)).toEqual([{ ev: 'flag', key: 'mem:hoot:1', value: true }]);
    expect(pick('hoot', S, ctx(22)).pre).toBeNull();
  });
});

describe('S-033: wiring', () => {
  test('introLines(shellby) is the four intro pages, word for word', () => {
    expect(introLines(def('shellby'))).toEqual([
      'Oh! Little Pip, there you are. Last night the Great Tree sneezed. A big, sad, leafy sneeze... and its three Starseeds went flying!',
      'Three grumpy guardians scooped them up: Grumble Shroom in the Whispering Woods up north, Frostbun in the Frostcap Peaks to the east, and Captain Pinch on the Sunny Shores to the south.',
      'Without its Starseeds the Tree is wilting. Bring them home to this old pedestal, in any order you like. Off you sprout!',
      'The guardians are older than they look. Be gentle, and they\'ll be gentle back.',
    ]);
    expect(introLines({})).toEqual([]);
  });
  test('all six villagers talk from the home table, and each has a catch-all entry (no lines(S) fallback in play)', () => {
    expect(NPCS.map((n) => [n.id, n.talk])).toEqual(PORTED.map((id) => [id, 'home']));
    for (const id of PORTED) {
      const mains = entriesFor(id).filter((e) => !e.prepend && !e.append);
      expect({ id, catchAll: mains.some((e) => e.when == null) }).toEqual({ id, catchAll: true });
    }
    expect(Object.keys(BOSSES).length).toBe(3);   // the bloom entry's rematches>=3 is "every guardian"
    expect(SECRETS.length).toBe(4);                // Digby's keepAll is secrets>=4 (every keepsake)
  });
});
