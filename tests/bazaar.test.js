// Kinako and his Floating Bazaar (S-092): the cat rig (js/cat.js) with Miso as she was, the boat (js/props-bazaar.js), where both are (js/realms/berth.js, js/content/bazaar.js, folk.js), what he sells
// (js/content/shops/kinako.js, js/shops.js) and what he says, word for word as the step has it. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Box3, Color, Vector3 } from 'three';
import { CFG, NPCS, SHOP, shop } from '../js/data.js';
import { MISO, catParts } from '../js/cat.js';
import { BELL, DOCKS } from '../js/content/bazaar.js';
import { addHeart } from '../js/content/collect.js';
import { FOLK, personOf, personSpot } from '../js/content/folk.js';
import { NPC_LOOKS } from '../js/content/looks.js';
import { KINAKO } from '../js/content/shops/kinako.js';
import { afterTalk, pick, talkLines } from '../js/dialogue.js';
import { ITEMS, give, has, itemText, journalItems } from '../js/items.js';
import { instRig, npcDef } from '../js/models.js';
import { BOAT, bazaarBoat, flagGeo, flagList, waveFlags } from '../js/props-bazaar.js';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { TOWN } from '../js/realms/recipes/lagoon.js';
import { freshState, loadSave } from '../js/save.js';
import { SHOPS, check, sellerOf } from '../js/shops.js';
import { allText, t } from '../js/text/index.js';
import { attachPost } from '../js/world-post.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const S = (o = {}) => ({ ...freshState(CFG.seed), ...o });
const tris = (def) => def.parts.reduce((n, p) => n + p.built.geo.attributes.position.count / 3, 0);
const STEP = (() => { const s = read('docs/roadmap/steps/M09-M12.md'), a = s.indexOf('### S-092 '); return s.slice(a, s.indexOf('### S-093 ', a)); })();

describe('the cat rig', () => {
  test('npcDef(\'miso\') is what it was before the rig read a record: every corner, normal, colour and ink line, bit for bit', () => {
    const print = (b) => { const h = createHash('sha1'); for (const k of ['geo', 'ol']) for (const a of Object.keys(b[k].attributes).sort()) { const q = b[k].attributes[a].array; h.update(k + a); h.update(Buffer.from(q.buffer, q.byteOffset, q.byteLength)); } return h.digest('hex'); };
    const def = npcDef('miso');
    expect(def.parts.map((p) => [p.name, p.parent, p.pivot, p.built.geo.attributes.position.count])).toEqual([['body', null, [0, 0, 0], 2184], ['head', 'body', [0, 0.5, 0], 4752], ['armL', 'body', [0.2, 0.42, 0], 1068], ['armR', 'body', [-0.2, 0.42, 0], 1068]]);
    // taken from the code before S-092
    expect(def.parts.map((p) => print(p.built))).toEqual(['4b66c55afe9f961f50fdc627ede58624a4d88347', '83195f82843b95e8b4bb40191c109c42060ee159', 'ea0e414909e33e99074e3299c9e4edcbc10683b5', '33d7b64f41ef430ce0737f675735e50a3b2948b1']);
    expect([Object.hasOwn(NPC_LOOKS, 'miso'), def.scale, MISO.h]).toEqual([false, undefined, undefined]);   // (no look record: in play she is her painted model, as she was)
  });
  test('Kinako: 1.1 m, feet on the ground, at most 6,000 triangles, in the colours of his card, each piece there because the record names it', () => {
    const def = npcDef('kinako'), look = NPC_LOOKS.kinako, { root, nodes, mats } = instRig(def);
    root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(root, true), n = tris(def);
    expect([look.rig, look.eyes, n <= 6000 || n, mats.length, Math.abs(box.max.y - 1.1) < 1e-3, Math.abs(box.min.y) < 0.02]).toEqual(['cat', 'open', true, 1, true, true]);
    for (const k of ['body', 'head', 'armL', 'armR']) expect([k, !!nodes[k]]).toEqual([k, true]);
    const count = (l) => catParts(l).reduce((m, p) => m + p.b.parts.reduce((q, g) => q + g.attributes.position.count, 0), 0);
    for (const a of look.acc) if (a !== 'spoon') expect([a, count(look) > count({ ...look, acc: look.acc.filter((x) => x !== a && !(a === 'waistcoat' && x === 'pins')) })]).toEqual([a, true]);
    for (const a of ['waistcoat', 'pins', 'neckerchief', 'captainCap']) expect(look.acc).toContain(a);
    // the step's palette, and cast.md's
    const { spoon, ...pal } = look.pal, cast = read('docs/roadmap/bible/cast.md'), card = cast.slice(cast.indexOf('<a id="kinako"></a>'), cast.indexOf('- **Voice:**', cast.indexOf('<a id="kinako"></a>')));
    for (const c of Object.values(pal).flat()) expect([c, STEP.includes(c), card.includes(c)]).toEqual([c, true, true]);
    expect(pal.pins).toContain(spoon);
    for (const p of def.parts) for (const k of ['position', 'normal']) expect(p.built.geo.attributes[k].array.every(Number.isFinite)).toBe(true);
    // his eyes are open: two whites on the front of his head, where hers has none
    const whites = (id) => { const g = npcDef(id).parts.find((p) => p.name === 'head').built.geo.attributes, w = new Color(0xfffaf0), sides = new Set(); for (let i = 0; i < g.position.count; i++) if (Math.hypot(g.color.getX(i) - w.r, g.color.getY(i) - w.g, g.color.getZ(i) - w.b) < 1e-3) sides.add(Math.sign(g.position.getX(i))); return [...sides].sort(); };
    expect([whites('kinako'), whites('miso')]).toEqual([[-1, 1], []]);
  });
});

describe('the boat', () => {
  const B = bazaarBoat();
  test('12 × 5 m, her mast 7 m up, afloat; at most 3,500 triangles with the board, the bell and the flags', () => {
    const b = B.body.geo.boundingBox, hull = new Box3(), p = B.body.geo.attributes.position, v = new Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (v.y < 1.05) hull.expandByPoint(v); }
    expect([B.tris <= 3500 || B.tris, Math.abs(b.max.y - BOAT.mast[1]) < 0.12]).toEqual([true, true]);
    expect(hull.max.x - Math.max(hull.min.x, -6.2)).toBeGreaterThan(11.6); expect(hull.max.x - hull.min.x).toBeLessThan(12.8);
    expect(hull.max.z - hull.min.z).toBeGreaterThan(4.8); expect(hull.max.z - hull.min.z).toBeLessThan(5.3);
    expect(hull.min.y).toBeLessThan(-0.6); expect(hull.min.y).toBeGreaterThan(-1);   // (a metre of water at the pier)
    for (const g of [B.body.geo, B.bell.geo]) for (const k of ['position', 'normal']) expect(g.attributes[k].array.every(Number.isFinite)).toBe(true);
  });
  test('the awning in the two stripes of the brief', () => {
    const c = B.body.geo.attributes.color, near = (hex) => { const w = new Color(hex); let n = 0; for (let i = 0; i < c.count; i++) if (Math.hypot(c.getX(i) - w.r, c.getY(i) - w.g, c.getZ(i) - w.b) < 1e-3) n++; return n; };
    for (const hex of ['#e8c46a', '#b55d4c']) expect([hex, STEP.includes(hex), near(hex) > 200]).toEqual([hex, true, true]);
  });
  test('the flags hang by their upper edge from still strings, move with time, further when the bell rings, and stay within their sphere', () => {
    const L = flagList(), g = flagGeo(L), P = () => Float32Array.from(g.attributes.position.array), a = (waveFlags(g, L, 1), P()), b = (waveFlags(g, L, 1.4), P());
    const small = L.length - 1, reach = (snap) => { let far = 0; for (let k = 0; k < 40; k++) { waveFlags(g, L, k * 0.17, snap); const p = g.attributes.position; for (let i = 0; i < p.count; i++) far = Math.max(far, Math.abs(p.getZ(i))); } return far; };
    expect(L.filter((f) => f.big)).toHaveLength(1); expect(small).toBeGreaterThanOrEqual(12);
    for (let i = 0; i < small; i++) { for (const k of [0, 2]) for (let q = 0; q < 3; q++) expect(b[(i * 4 + k) * 3 + q]).toBe(a[(i * 4 + k) * 3 + q]); expect(Math.hypot(b[(i * 4 + 3) * 3] - a[(i * 4 + 3) * 3], b[(i * 4 + 3) * 3 + 2] - a[(i * 4 + 3) * 3 + 2])).toBeGreaterThan(1e-4); }
    expect(reach(1)).toBeGreaterThan(reach(0) * 1.3);
    const s = g.boundingSphere, p = g.attributes.position; for (let i = 0; i < p.count; i++) expect(s.center.distanceTo(new Vector3().fromBufferAttribute(p, i))).toBeLessThan(s.radius);
  });
});

describe('at the pier', () => {
  const W = generateRealm('duskwick'), A = W.bazaar, at = (s, w = W) => personSpot(w, personOf('kinako'), s, { hour: 12 });
  const local = (x, z) => { const c = Math.cos(A.rot), n = Math.sin(A.rot), dx = x - A.x, dz = z - A.z; return [dx * c - dz * n, dx * n + dz * c]; };
  test('she lies at (24, 114) across the pier\'s end, her counter toward it, clear of the planks, the houses and her two poles', () => {
    expect([A.x, A.z]).toEqual([24, 114]);
    const pier = W.bridges.find((b) => b.id === 'pier'), [, z1] = local(pier.bx, pier.bz), [, z0] = local(pier.ax, pier.az);
    expect(z1).toBeGreaterThan(BOAT.beam / 2 + 0.3); expect(z1).toBeLessThan(5); expect(z0).toBeGreaterThan(z1 + 15);   // (+z is the counter's side; 17.9 m of pier straight away from it)
    for (const b of W.bridges) for (const s of [-1, 0, 1]) for (let k = 0; k <= b.len; k += 0.5) { const x = b.ax + b.dx * k + b.dz * s * b.w / 2, z = b.az + b.dz * k - b.dx * s * b.w / 2, [u, v] = local(x, z); expect([b.id, Math.abs(u) < 6.2 && Math.abs(v) < 2.6]).toEqual([b.id, false]); }
    for (const m of W.moorings) { const [u, v] = local(m.x, m.z); expect(Math.abs(u) > 6.3 || Math.abs(v) > 2.7).toBe(true); expect(Math.hypot(u, v)).toBeLessThan(8); }
    // the houses on the decks beside her, wall by wall, and what they stand on: as far off as their own reach asks
    const near = W.colliders.filter((q) => ['duskwick_stilt_house', 'stilt'].includes(q.kind) && Math.hypot(q.x - A.x, q.z - A.z) < 25), kinds = new Set();
    for (const q of near) { const [u, v] = local(q.x, q.z), r = q.shape === 'obb' ? Math.hypot(q.hx, q.hz) : q.r; kinds.add(q.kind); expect(r).toBeGreaterThan(0.1); expect([q.kind, q.x, q.z, Math.max(Math.abs(u) - 6.2, Math.abs(v) - BOAT.beam / 2 - 0.1) > r]).toEqual([q.kind, q.x, q.z, true]); }
    expect([...kinds].sort()).toEqual(['duskwick_stilt_house', 'stilt']);
    // water enough for her all round
    for (let u = -6; u <= 6; u++) for (const v of [-2, 0, 2]) { const c = Math.cos(A.rot), n = Math.sin(A.rot); expect(W.hAt(A.x + u * c + v * n, A.z - u * n + v * c)).toBeLessThan(-0.9); }
    // her line goes to the bollard on the pier
    expect([A.tie.x, A.tie.z]).toEqual(TOWN.mooring.bollard);
  });
  test('her solid is the camera\'s alone: no body meets it, and the walk grid is as it was', () => {
    const w = generateRealm('duskwick'), had = Float32Array.from(w.walk), added = attachPost(w).filter((c) => c.post === A.id);
    expect(added.map((c) => [c.shape, c.body])).toEqual([['obb', false]]);
    expect(Float32Array.from(w.walk)).toEqual(had);
  });
  test('he stands on the planks by the atlas\'s point (20, 108), from Pip\'s first visit on, with room to go by him, looking at whoever comes', () => {
    expect(DOCKS).toEqual({ duskwick: 'realm:duskwick.visited' });
    expect([at(S()), at(null), personSpot({ realm: 'home', spots: [] }, personOf('kinako'), S({ travel: { 'chart:duskwick': true } }), {})]).toEqual([null, null, null]);
    const q = at(S({ travel: { 'chart:duskwick': true } })), pier = W.bridges.find((b) => b.id === 'pier'), off = (q.x - pier.ax) * pier.dz - (q.z - pier.az) * pier.dx;
    expect(Math.hypot(q.x - 20, q.z - 108)).toBeLessThan(1.25);
    expect([W.bridgeAt(q.x, q.z), W.isReached(W.reach, q.x, q.z, false)]).toEqual([1.6, true]);
    expect(1.5 - 0.15 + Math.abs(off) - personOf('kinako').berth).toBeGreaterThan(CFG.playerR * 2);
    expect(Math.abs(Math.atan2(Math.sin(q.rot - Math.atan2(-pier.dx, -pier.dz)), Math.cos(q.rot - Math.atan2(-pier.dx, -pier.dz))))).toBeLessThan(0.35);
    expect(Object.keys(W.npcSpots)).not.toContain('kinako');   // (he comes and goes: no proof of the land's coverage)
  });
  test('the bell carries: gone at no less than BELL.r', () => { expect([BELL.every, BELL.r]).toEqual([20, 150]); expect(BELL.max).toBeGreaterThan(BELL.r); });
});

describe('the shop', () => {
  /** the step's table: [id, name, price, when, once, desc] */
  const rows = STEP.slice(STEP.indexOf('| Item id |')).split('\n\n')[0].split('\n').slice(2).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  const ids = (s) => SHOPS.kinako.items(s).map((r) => r.id), lamp = (o = {}) => { const s = S(o); give(s, 'lantern'); return s; };
  test('its rows are the step\'s, to the letter', () => {
    expect(rows).toHaveLength(5);
    expect(KINAKO.map((r) => [r.id, t(r.name), String(r.price), r.when === null ? 'always' : r.when, r.once, t(r.desc)])).toEqual(rows.map((r) => [r[0].replaceAll('`', ''), r[1], r[2], r[3].replaceAll('`', ''), r[4].startsWith('yes'), r[5].slice(1, -1)]));
    for (const r of KINAKO) expect([r.id, t(r.desc).length <= 120, !r.once || (ITEMS[r.item] && ITEMS[r.item].kind)]).toEqual([r.id, true, r.once ? 'upgrade' : true]);
  });
  test('his lines are the step\'s: hello, once, then his one line; at the counter', () => {
    const flat = STEP.replace(/\s+/g, ' ');
    for (const [id, text] of Object.entries(allText())) if (/^cc\.(npc|shop)\.kinako\./.test(id) && !/title|bye|(swift_fluff|quick_draw)\.got$/.test(id)) expect([id, flat.includes(text)]).toEqual([id, true]);
    const s = S(), say = () => { const p = pick('kinako', s, { realm: 'duskwick', hour: 12 }), l = talkLines('kinako', s, { realm: 'duskwick', hour: 12 }); afterTalk(p, s); return l; };
    expect(say()).toEqual([t('cc.npc.kinako.hello.1'), t('cc.npc.kinako.hello.2')]);
    expect(s.flags['met:kinako']).toBe(true);
    expect([say(), say()]).toEqual([[t('cc.npc.kinako.idle')], [t('cc.npc.kinako.idle')]]);
  });
  test('every line of his has "!!" and no "~"; none of Miso\'s has "!!"', () => {
    const T = Object.entries(allText()), his = T.filter(([id]) => /\.kinako\./.test(id) && !/^cc\.shop\.kinako\.(title|bye)$/.test(id));
    expect(his.length).toBeGreaterThanOrEqual(17);
    for (const [id, text] of his) expect([id, text.includes('!!'), text.includes('~')]).toEqual([id, true, false]);
    for (const [id, text] of T.filter(([k]) => k.includes('.miso.'))) expect([id, text.includes('!!')]).toEqual([id, false]);
    for (const k of ['open', 'sold', 'full', 'poor']) expect([k, SHOPS.miso[k].includes('!!'), SHOPS.kinako[k].includes('!!')]).toEqual([k, false, true]);
  });
  test('in stock: the potion and the heart; with the Lantern the wick; the fluff and the quick-draw only with their tools', () => {
    expect([ids(S()), ids(lamp())]).toEqual([['potion', 'kinako_heart'], ['potion', 'kinako_heart', 'bright_wick']]);
    expect(ids(lamp({ abilities: { glide: true, sling: true } }))).toEqual(KINAKO.map((r) => r.id));
  });
  test('bought: the heart a whole heart and full, once; the wick; a potion up to the pockets; no gems, no sale; all of it is there after a load', () => {
    const s = lamp({ coins: 1000, hp: 2 }), row = (id) => SHOPS.kinako.items(s).find((r) => r.id === id), buy = (id) => { const r = row(id), c = check('kinako', r, s); if (c !== 'ok') return c; s.coins -= r.price; return SHOPS.kinako.buy(r, s).say; };
    const hp = s.maxHp;
    expect([buy('kinako_heart'), s.maxHp, s.hp, s.coins, has(s, 'kinako_heart'), s.shopHeart]).toEqual([t('cc.shop.kinako.kinako_heart.got'), hp + 2, hp + 2, 700, true, false]);
    expect([buy('kinako_heart'), s.maxHp, s.coins]).toEqual(['sold', hp + 2, 700]);
    expect(t(itemText(s, 'lantern', 'stat'))).toBe('Light: 6 m');
    expect([buy('bright_wick'), s.coins, has(s, 'bright_wick'), t(itemText(s, 'lantern', 'stat'))]).toEqual([t('cc.shop.kinako.bright_wick.got'), 300, true, 'Light: 9 m']);
    s.potions = CFG.potionMax - 1;
    expect([buy('potion'), s.potions, s.coins, buy('potion')]).toEqual([t('cc.shop.kinako.potion.got'), CFG.potionMax, 270, 'full']);
    s.potions = 0; s.coins = 29; expect([buy('potion'), s.potions, s.coins]).toEqual(['poor', 0, 29]);
    const L = loadSave(JSON.parse(JSON.stringify(s)), CFG.seed);
    expect([L.maxHp, has(L, 'kinako_heart'), has(L, 'bright_wick'), ids(L).map((id) => SHOPS.kinako.state(SHOPS.kinako.items(L).find((r) => r.id === id), L))]).toEqual([hp + 2, true, true, ['ok', 'sold', 'sold']]);
    expect(journalItems(L).upgrades).toEqual(['sword', 'kinako_heart', 'bright_wick']);
    // the clamp holds
    const full = S({ maxHp: CFG.maxHp, coins: 300 }); SHOPS.kinako.buy(KINAKO[1], full); expect(full.maxHp).toBe(CFG.maxHp); addHeart(full); expect(full.maxHp).toBe(CFG.maxHp);
  });
  test('who sells what: Miso\'s counter is what it was, his is his', () => {
    expect([...NPCS, ...FOLK].filter((n) => n.shop).map((n) => [n.id, sellerOf(n)])).toEqual([['miso', 'miso'], ['kinako', 'kinako']]);
    expect([sellerOf(personOf('wick')), sellerOf(null)]).toEqual([null, null]);
    const s = S({ coins: 9999 }), M = SHOPS.miso;
    expect(M.items(s)).toEqual(shop.items(s)); expect(M.items(s)).toEqual(SHOP);
    expect([M.title, M.open, M.bye, M.face, M.sold, M.full, M.poor]).toEqual(['Miso\'s Shop', 'What catches your eye?', 'Bye, Miso!', 'npc_cat', 'Sold out! Only one of those, sorry~', 'Your pockets are full of potions already!', 'Not enough gems, little sprout. Mrrow...']);
    for (const it of SHOP) for (const o of [{}, { coins: 0 }, { shopHeart: true, swordLevel: 2 }, { potions: CFG.potionMax }]) expect(check('miso', it, S({ coins: 9999, ...o }))).toBe(shop.check(it, S({ coins: 9999, ...o })));
    expect(REALMS.duskwick.hidden).toBe(false);
  });
});
