// The S-033a port (js/content/dialogue/home.js): Elder Shellby, Mayor Ribbit and Miso say, word for word, what their
// shipped js/data.js lines(S) said, with Shellby's S-008 instalment box in front, in every Act I state. Run with
// `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import { BOSSES, CFG, NPCS, SEED_ORDER, shellbyInstalment } from '../js/data.js';
import { THORNS, gateFlag } from '../js/gates.js';
import { freshState, loadSave } from '../js/save.js';
import { mulberry32 } from '../js/util.js';
import { afterTalk, entriesFor, introLines, pick, talkLines } from '../js/dialogue.js';

const PORTED = ['shellby', 'ribbit', 'miso'];
const def = (id) => NPCS.find((n) => n.id === id);
const clone = (S) => structuredClone(S);
const instFlags = (S) => Object.fromEntries(Object.entries(S.flags || {}).filter(([k]) => k.startsWith('inst:')));

/** what the player saw before the port: S-008's instalment box (Shellby, when one applied), then lines(S) */
function before(id, S) {
  const inst = id === 'shellby' ? shellbyInstalment(S) : null;
  return [...(inst ? [inst.text] : []), ...def(id).lines(S)];
}
/** S-008's flag write after that Talk (interact.js talkTo set S.flags[inst.key]) */
function beforeFlags(S) {
  const inst = shellbyInstalment(S);
  if (inst) S.flags[inst.key] = true;
  return S;
}

// ---------------------------------------------------------------- the states
const FIXTURES = new URL('./fixtures/saves/', import.meta.url);
const fixtureStates = () => readdirSync(FIXTURES).filter((f) => f.endsWith('.json')).sort()
  .map((f) => ({ name: f, S: loadSave(JSON.parse(readFileSync(new URL(f, FIXTURES), 'utf8')), CFG.seed) }));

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
    S.errands = S.ending ? { ribbit: of([0, 1, 2]) } : {};
    S.shells = S.errands.ribbit === 1 ? subset([1, 2, 3, 4].map((k) => 'lantern' + k)) : {};
    S.rematches = S.ending ? subset(beaten) : {};
    S.plushies = subset(beaten);
    S.shopHeart = coin();
    S.swordLevel = of([1, 2]);
    S.flags = { ...subset(['inst:1', 'inst:2', 'inst:3']), ...subset(THORNS.map((t) => gateFlag(t.id))) };
    out.push({ name: 'random #' + i, S });
  }
  return out;
}

/** hand-made edges the draws reach rarely: the parade at every lantern count, every instalment heard-set after the bloom */
function edgeStates() {
  const out = [], all = Object.fromEntries(SEED_ORDER.map((k) => [k, true]));
  const bloomed = (p) => ({ ...freshState(CFG.seed), seeds: Object.fromEntries(SEED_ORDER.map((k) => [k, 2])), bosses: { ...all }, ending: true, ...p });
  for (const st of [0, 1, 2]) for (let n = 0; n <= 4; n++) {
    out.push({ name: `edge parade ${st}/${n}`, S: bloomed({ errands: { ribbit: st }, shells: Object.fromEntries([1, 2, 3, 4].slice(0, n).map((i) => ['lantern' + i, true])), flags: { 'inst:1': true, 'inst:2': true, 'inst:3': true } }) });
  }
  for (let m = 0; m < 8; m++) {
    const flags = Object.fromEntries([1, 2, 3].filter((k) => m & (1 << (k - 1))).map((k) => ['inst:' + k, true]));
    out.push({ name: `edge bloom inst ${m}`, S: bloomed({ flags, rematches: m & 1 ? { ...all } : {} }) });
  }
  return out;
}

const STATES = [...fixtureStates(), ...randomStates(), ...edgeStates()];

describe('S-033a: the ported villagers say what lines(S) said', () => {
  test('the states cover every branch: each ported entry is the main or the prepend of some state', () => {
    expect(STATES.length).toBe(fixtureStates().length + 2000 + edgeStates().length);
    const used = new Set();
    for (const { S } of STATES) for (const id of PORTED) {
      const p = pick(id, S, { only: 'port' });
      if (p) for (const e of [p.main, p.pre]) if (e) used.add(e.id);
    }
    const all = PORTED.flatMap((id) => entriesFor(id).filter((e) => e.port).map((e) => e.id));
    expect(all.length).toBe(17);
    expect(all.filter((id) => !used.has(id))).toEqual([]);
  });

  test('every fixture and every generated state: before === after, for all three', () => {
    const bad = [];
    for (const { name, S } of STATES) for (const id of PORTED) {
      const want = before(id, clone(S)), got = talkLines(id, clone(S), { only: 'port' });
      if (JSON.stringify(want) !== JSON.stringify(got)) bad.push({ name, id, want, got });
      if (bad.length > 5) break;
    }
    expect(bad).toEqual([]);
  });

  test('every line of every state is seen somewhere: the Miso thorn line, the parade counts, both rematch lines', () => {
    const seen = new Set();
    for (const { S } of STATES) for (const id of PORTED) for (const l of pick(id, S, { only: 'port' }).lines) seen.add(l);
    const lineIds = PORTED.flatMap((id) => entriesFor(id).filter((e) => e.port).flatMap((e) => e.lines.map((l) => (typeof l === 'string' ? l : l.t))));
    expect([...new Set(lineIds)].filter((l) => !seen.has(l))).toEqual([]);
  });

  test('afterTalk sets the same inst:* flags S-008\'s code set, Talk after Talk', () => {
    const bad = [];
    for (const { name, S } of STATES) {
      // three Talks in a row: each must tell (and mark) the same instalment as S-008 did
      const a = clone(S), b = clone(S);
      for (let i = 0; i < 3; i++) {
        beforeFlags(a);
        afterTalk(pick('shellby', b, { only: 'port' }), b);
        if (JSON.stringify(instFlags(a)) !== JSON.stringify(instFlags(b))) { bad.push({ name, talk: i + 1, want: instFlags(a), got: instFlags(b) }); break; }
        if (JSON.stringify(before('shellby', a)) !== JSON.stringify(talkLines('shellby', b, { only: 'port' }))) { bad.push({ name, talk: i + 2, lines: true }); break; }
      }
      if (bad.length > 5) break;
    }
    expect(bad).toEqual([]);
  });

  test('Ribbit and Miso never change a flag; an instalment Talk sets inst:N and its seen:<entry> only', () => {
    for (const { S } of STATES.slice(0, 200)) for (const id of ['ribbit', 'miso']) {
      const T = clone(S);
      expect(afterTalk(pick(id, T, { only: 'port' }), T)).toEqual([]);
    }
    const S = freshState(CFG.seed);
    S.seeds = { woods: 2, peaks: 0, shores: 0 };
    S.bosses = { woods: true };
    expect(afterTalk(pick('shellby', S, { only: 'port' }), S)).toEqual([
      { ev: 'flag', key: 'inst:1', value: true }, { ev: 'flag', key: 'seen:home.shellby.inst1', value: true }]);
    expect(pick('shellby', S, { only: 'port' }).pre).toBeNull();
  });
});

describe('S-033a: wiring', () => {
  test('introLines(shellby) is the four intro pages, word for word', () => {
    expect(introLines(def('shellby'))).toEqual([
      'Oh! Little Pip, there you are. Last night the Great Tree sneezed. A big, sad, leafy sneeze... and its three Starseeds went flying!',
      'Three grumpy guardians scooped them up: Grumble Shroom in the Whispering Woods up north, Frostbun in the Frostcap Peaks to the east, and Captain Pinch on the Sunny Shores to the south.',
      'Without its Starseeds the Tree is wilting. Bring them home to this old pedestal, in any order you like. Off you sprout!',
      'The guardians are older than they look. Be gentle, and they\'ll be gentle back.',
    ]);
    expect(introLines({})).toEqual([]);
  });
  test('Shellby, Ribbit and Miso talk from the home table; nobody else does yet', () => {
    expect(NPCS.filter((n) => n.talk).map((n) => [n.id, n.talk])).toEqual(PORTED.map((id) => [id, 'home']));
    for (const id of PORTED) expect(entriesFor(id).length).toBeGreaterThan(0);
    expect(Object.keys(BOSSES).length).toBe(3);   // the bloom entry's rematches>=3 is "every guardian"
  });
});
