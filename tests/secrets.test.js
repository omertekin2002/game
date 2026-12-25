// Landmark keepsakes: the content table and pure rules in js/data.js (SECRETS, secrets) and the villager lines that
// point at them. Placement is tests/world.test.js; reading one in the game is tests/playthrough.mjs. Run with `bun test`.
import { expect, test } from 'bun:test';
import { CFG, NPCS, SECRETS, SEED_ORDER, secrets } from '../js/data.js';
import { KEEPSAKES, keepsakeRealm } from '../js/content/keepsakes.js';
import { SECRET_IDS } from '../js/content/registry.js';
import { KEEPSAKE_SHELVES } from '../js/content/nook.js';
import { REALMS } from '../js/realms/index.js';
import { test as cond } from '../js/cond.js';
import { freshState, loadSave } from '../js/save.js';
import { has } from '../js/text/index.js';

const IDS = SECRETS.map((s) => s.id);
const say = (id, S) => NPCS.find((n) => n.id === id).lines(S);
/** a save with n Starseeds home and the given keepsakes found */
function save(n = 0, found = []) {
  const S = freshState(CFG.seed);
  SEED_ORDER.slice(0, n).forEach((id) => { S.bosses[id] = true; S.seeds[id] = 2; });
  for (const id of found) S.secrets[id] = true;
  return S;
}
const HINT = "Every tall thing on this isle keeps something tucked round its back. Digby's dug near all of them.";

test('SECRETS: one keepsake per region landmark (not the Great Tree), 25 gems each, 1–2 lines, unique ids', () => {
  expect(new Set(IDS).size).toBe(IDS.length);
  for (const s of SECRETS) {
    expect(s.gems).toBe(25);
    expect(s.lines.length).toBeGreaterThanOrEqual(1);
    expect(s.lines.length).toBeLessThanOrEqual(2);
    for (const l of s.lines) { expect(typeof l).toBe('string'); expect(l.length).toBeGreaterThan(10); }
    expect(typeof s.name).toBe('string');
    expect(['Look', 'Open']).toContain(s.verb);
    expect(s.label).not.toBe(s.name);   // the crosshair prompt keeps the surprise
  }
  expect(SECRETS.filter((s) => s.keep).map((s) => s.id)).toEqual(['bottle']);   // the opened bottle stays on the sand
});

test('secrets.find: the first find sets the flag and gives 25 gems; a repeat or an unknown id changes nothing', () => {
  const S = save();
  S.coins = 7;
  expect(secrets.count(S)).toBe(0);
  expect(secrets.got(S, 'acorn')).toBe(false);
  expect(secrets.find(S, 'acorn')).toBe(25);
  expect(S.coins).toBe(32);
  expect(S.secrets).toEqual({ acorn: true });
  expect(secrets.got(S, 'acorn')).toBe(true);
  expect(secrets.count(S)).toBe(1);
  const before = JSON.stringify(S);
  expect(secrets.find(S, 'acorn')).toBe(0);           // a repeat
  for (const bad of ['kraken', 'constructor', 'toString', '', undefined]) expect(secrets.find(S, bad)).toBe(0);
  expect(JSON.stringify(S)).toBe(before);
  for (const id of ['stone', 'bottle', 'pouch']) expect(secrets.find(S, id)).toBe(25);
  expect(S.coins).toBe(7 + 4 * 25);
  expect(secrets.count(S)).toBe(4);
});

test('secrets.find works on a save without a secrets map (before normalize) and never shares the old object', () => {
  const S = { coins: 0 };
  expect(secrets.find(S, 'pouch')).toBe(25);
  expect(S).toEqual({ coins: 25, secrets: { pouch: true } });
  const old = { acorn: true }, T = { coins: 1, secrets: old };
  secrets.find(T, 'stone');
  expect(old).toEqual({ acorn: true });
  expect(T.secrets).toEqual({ acorn: true, stone: true });
});

test('count and got read only keepsake ids set to true', () => {
  expect(secrets.count({ secrets: { acorn: true, stone: 1, bottle: 'yes', kraken: true, constructor: true } })).toBe(1);
  expect(secrets.got({ secrets: { stone: 1 } }, 'stone')).toBe(false);
  for (const S of [null, undefined, {}, { secrets: null }, { secrets: [true] }]) expect(secrets.count(S)).toBe(0);
  expect(secrets.get('bottle').name).toBe('Message in a bottle');
  expect(secrets.get('kraken')).toBeNull();
});

test("Digby hints at the keepsakes once the first Starseed is home, and thanks Pip once all four are found", () => {
  expect(say('digby', save(0))).not.toContain(HINT);
  const S1 = save(1);
  S1.seeds.peaks = 1;   // carried, not home: still one home
  expect(say('digby', S1)).toContain(HINT);
  expect(say('digby', save(3, ['acorn', 'stone', 'bottle']))).toContain(HINT);
  for (const n of [0, 3]) {
    const all = say('digby', save(n, IDS));
    expect(all).not.toContain(HINT);
    expect(all.some((l) => l.includes('You found what every tall thing on this isle was keeping?'))).toBe(true);
  }
  // only a carried Starseed (none home yet): no hint
  const carried = save(0);
  carried.seeds.woods = 1;
  expect(say('digby', carried)).not.toContain(HINT);
  // after the bloom, too
  expect(say('digby', { ...save(3), ending: true })).toContain(HINT);
});

test("Ribbit's lines are the same whatever keepsakes are found", () => {
  for (const n of [0, 1, 2, 3]) {
    const base = say('ribbit', save(n)), all = say('ribbit', save(n, IDS));
    expect(all).toEqual(base);
  }
});

// ---------------------------------------------------------------- S-082b: the keepsakes of the other lands (js/content/keepsakes.js)
test('KEEPSAKES: ids <realm>:k1-k4 of realms there are, registered, 25 gems, a prompt and one or two lines from the text tables; on their shelf', () => {
  expect(KEEPSAKES.length).toBeGreaterThan(0);
  expect(new Set(KEEPSAKES.map((k) => k.id)).size).toBe(KEEPSAKES.length);
  expect([...SECRET_IDS].sort()).toEqual(KEEPSAKES.map((k) => k.id).sort());
  for (const k of KEEPSAKES) {
    const realm = keepsakeRealm(k.id);
    expect(k.id).toMatch(/^[a-z_]+:k[1-4]$/);
    expect(Object.hasOwn(REALMS, realm)).toBe(true);
    expect([k.gems, ['Look', 'Open'].includes(k.verb), k.lines.length === 1 || k.lines.length === 2]).toEqual([25, true, true]);
    for (const s of [k.name, k.label, ...k.lines]) expect({ s, has: has(s) }).toEqual({ s, has: true });
    if (!REALMS[realm].debug) expect(KEEPSAKE_SHELVES.find((s) => s.land === realm).ids).toContain(k.id);
  }
});

test('another land\'s keepsake: found once for 25 gems, kept by a save and its load; home\'s tracker row does not count it', () => {
  const S = save(1, ['acorn']);
  expect(secrets.find(S, 'sandbox:k1')).toBe(25);
  expect(secrets.find(S, 'sandbox:k1')).toBe(0);
  expect(S.coins).toBe(25);
  const L = loadSave(JSON.parse(JSON.stringify(S)), CFG.seed);
  expect(L.secrets).toEqual({ acorn: true, 'sandbox:k1': true });
  for (const id of SECRET_IDS) expect(loadSave(JSON.parse(JSON.stringify({ ...S, secrets: { [id]: true } })), CFG.seed).secrets).toEqual({ [id]: true });
  expect(secrets.count(L)).toBe(1);
});

test('"Secret found n/N": home alone is n/4 as shipped; a land counts once it is open or Pip is in it, and a found one always', () => {
  const S = save();
  expect(secrets.tally(S)).toEqual({ n: 0, total: 4 });
  secrets.find(S, 'stone');
  expect(secrets.tally(S, (id) => !REALMS[id].hidden)).toEqual({ n: 1, total: 8 });   // (Duskwick is out, S-091; nobody can go to the sandbox: it is not in the count)
  expect(secrets.tally(S, (id) => id === 'sandbox')).toEqual({ n: 1, total: 5 });
  secrets.find(S, 'sandbox:k1');
  expect(secrets.tally(S, (id) => id === 'sandbox')).toEqual({ n: 2, total: 5 });
  expect(secrets.tally(S)).toEqual({ n: 2, total: 5 });
});

test('Digby thanks Pip for home\'s four, not for any four: secretsHome>=4', () => {
  const S = save(1, ['acorn', 'stone', 'sandbox:k1', 'duskwick:k1', 'duskwick:k2']);
  expect([cond(S, 'secrets>=4'), cond(S, 'secretsHome>=4'), cond(S, 'secretsHome>=2')]).toEqual([true, false, true]);
  expect(cond(save(1, IDS), 'secretsHome>=4')).toBe(true);
});
