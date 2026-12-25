// The `dungeons` in-page suite's tests of Under the Roots' painted art and dressings (S-062), registered by js/debug/tests/dungeons.js.
// Each one holds with the art and, under ?noassets=all, with its fallbacks.
//   its walls and door    the bundle on the walls (r5's veins glow, nothing else does: seen in the drawn frame), in the Nook too, where the
//                     loading card waits for the stair, and freed two realms on; the bud
//                     door's two painted leaves (or the code bud) shut the doorway and lie along its jambs once open
//   its dressings     the hanging roots of Pip's room sway at 0.3 Hz, no other room's show; a drip a room every 2 to 4 s, its drop down to
//                     the floor, then the ring; the kit within its calls with all of it on screen
//   Sir Rollo's face  his portrait in the dialogue box and his Bestiary card (or a disc with an R, one with two dots); the next speaker
//                     has his own; the loading card
import { TILE, MARGIN } from '../../realms/dungeon-compile.js';
import { DRIP } from '../../dungeon-drips.js';
import { CURTAIN, KIT_TINT } from '../../props-interior.js';
import { Assets } from '../../assets.js';
import { cardHtml } from '../../hud/journal-best.js';
import { awake } from './awake.js';

const ID = 'under_roots', KEYS = ['wall_rootwood_hd', 'wall_glowroot_hd'];
const mod = (game) => game.modules.find((m) => m && m.name === 'dungeon');
const until = (t, cond, max) => { for (let i = 0; i < max; i++) { if (cond()) return i; t.frames(1); } return cond() ? max : -1; };
const at = (W, col, row) => [col * TILE + 1 + MARGIN - W.half, row * TILE + 1 + MARGIN - W.half];
const bare = () => Assets.noassets.length > 0;
async function enter(t) {
  const { game, D } = t;
  if (game.realms.id === ID) await D.realm('home');
  delete game.S.dungeons[ID];
  const r = await D.realm(ID);
  if (!t.ok(r && r.ok !== false && game.realms.id === ID, `entered ${ID}`, r)) return null;
  t.frames(2);
  return game.world;
}
/** where instance `s` (kit.slots) stands: its origin, its x axis and its scale */
function posed(t, s) {
  const m = new t.THREE.Matrix4(), p = new t.THREE.Vector3(), q = new t.THREE.Quaternion(), k = new t.THREE.Vector3();
  s.mesh.getMatrixAt(s.i, m); m.decompose(p, q, k);
  return { p, q, k: k.x, x: new t.THREE.Vector3(1, 0, 0).applyQuaternion(q) };
}

const tests = [
  ['Under the Roots, its painted walls: the bundle here and in the Nook, r5\'s veins aglow, freed two realms on (flat colours under ?noassets)', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const kit = () => mod(game).view.kit, painted = !bare(), hex = (m) => m.color.toArray().map((v) => +v.toFixed(2)).join();
    const K = kit(), wall = K.mats.wall, glow = K.mats['wall:wall_glowroot'];
    t.eq(KEYS.map((k) => !!Assets.textures[k]).join(), `${painted},${painted}`, 'both wall paintings loaded');
    t.eq([wall, glow].map((m) => m.map === Assets.textures[KEYS[m === wall ? 0 : 1]]).join(), `${painted},${painted}`, 'and worn');
    t.eq([hex(wall), hex(glow)].join(' '), painted ? 'wall_rootwood wall_glowroot'.split(' ').map((k) => KIT_TINT[k].join()).join(' ') : '1,1,1 1,1,1', 'a painting is tinted, a flat colour is not');
    // what glows: the light of the painting over the threshold; no flat colour reaches it
    const [lo, hi] = glow.userData.glowLum.value.toArray();
    t.ok(lo > 0.3 && hi > lo && hi < 0.6, `only light over ${lo.toFixed(2)} to ${hi.toFixed(2)} (linear) glows`);
    const im = glow.map.image, cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 128, 128);
    const d = x.getImageData(0, 0, 128, 128).data, lin = (v) => Math.pow(v / 255, 2.2);
    let n = 0, gold = 0;
    for (let i = 0; i < d.length; i += 4) if (lin(d[i]) * 0.2126 + lin(d[i + 1]) * 0.7152 + lin(d[i + 2]) * 0.0722 > lo) { n++; if (d[i] > d[i + 2] + 60) gold++; }
    t.ok(painted ? n > 100 && n < 128 * 128 * 0.12 && gold === n : n === 0, painted ? 'the veins and only they' : 'nothing', { n, gold });
    // and in the frame: close to a wall of r5, away from its torches, a few pixels are brighter for it; without the threshold most are
    const el = game.renderer.domElement, V = mod(game).view, shot = document.createElement('canvas'); shot.width = 320; shot.height = 180;
    const frame = () => { t.frames(1, { draw: true }); const c = shot.getContext('2d', { willReadFrequently: true }); c.drawImage(el, 0, 0, 320, 180); return c.getImageData(0, 0, 320, 180).data; };
    const more = (a, b) => { let k = 0; for (let i = 0; i < a.length; i += 4) if (a[i] + a[i + 1] + a[i + 2] > b[i] + b[i + 1] + b[i + 2] + 24) k++; return k / (320 * 180); };
    D.freezeAI(true); D.hud(false); V.drips.root.visible = false;
    D.teleport(...at(W, 28, 21), Math.PI / 2, 0); t.frames(30);
    const K1 = glow.userData.glowK.value, L1 = glow.userData.glowLum.value, k1 = K1.x, l1 = L1.toArray();
    const lit = frame(); K1.x = 0; const off = frame(); K1.x = k1; L1.set(-2, -1); const all = frame(); L1.fromArray(l1); D.hud(true);
    const some = more(lit, off), most = more(all, off);
    t.note('glow', { some, most });
    t.ok(painted ? some > 0.01 && some < 0.2 : some < 0.004, `the glowing share of the frame: ${(some * 100).toFixed(1)} %`);
    t.ok(most > 0.4, `and with no threshold: ${(most * 100).toFixed(0)} %`);
    if (painted) {
      const card = game.ui.cardUrl(ID); game.ui.cards && game.ui.cards.delete(card);
      awake(D);
      try { await D.realm('nook'); } finally { awake(D, null); }
      t.frames(2);
      const im = game.ui.cards && await game.ui.cards.get(card);
      t.ok(im && im.complete && im.naturalWidth > 900, 'and the painted loading card is fetched before he takes the stair', card);
      t.ok(game.realms.id === 'nook' && kit().mats.wall.map === Assets.textures.wall_rootwood_hd && Assets.realms.has(ID), 'the Nook wears the same root walls');
      t.ok(!Assets.realms.has('nook'), 'from the same bundle');
    } else { await D.realm('nook'); t.frames(2); t.ok(kit().mats.wall.map.userData.fallback, 'the Nook: flat too'); }
    await D.realm('home'); await D.realm('sandbox', 'centre'); t.frames(2);
    t.ok(!KEYS.some((k) => Assets.textures[k]) && !Assets.realms.has(ID), 'gone from memory two realms on');
  }],

  ['Under the Roots, the bud door: its two painted leaves shut the doorway, then lie along the jambs and let him through (the code bud under ?noassets)', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const K = mod(game).view.kit, id = 'r3:g1', e = W.dungeon.ents[id], door = () => mod(game).pz.doors.find((d) => d.e.id === id), L = (K.slots[id] || []).filter((s) => s.piece === 'bud_leaf');
    const petals = (K.slots[id] || []).filter((s) => s.piece === 'bud_petal').length;
    if (bare()) { t.ok(!L.length && petals > 0, 'the code bud stands in', petals); return; }
    t.ok(!petals && L.length === 4, 'two leaves (wood and painting each), no petals', L.length);
    // (the doorway runs along z here: r3 is west of it)
    const spots = () => L.map((s) => { const q = posed(t, s); return { z: q.p.z - e.z, along: q.x.z, out: q.x.x }; });
    let S = spots();
    t.ok(S.every((s) => Math.abs(Math.abs(s.z) - 0.9) < 0.01 && Math.abs(Math.abs(s.along) - 1) < 0.01 && Math.sign(s.along) === -Math.sign(s.z)), 'shut: hinged at the jambs, each reaches the middle', S);
    D.dungeon.hit('r2:s1');
    t.ok(until(t, () => door().k === 1, 120) >= 0, 'the crystal opens it');
    t.frames(2); S = spots();
    t.ok(S.every((s) => Math.abs(s.along) < 0.02 && s.out < -0.98), 'open: both lie along the jambs, toward its own room', S);
    const p = game.player.pos, [x0, z0] = at(W, 12, 12), [x1] = at(W, 8, 12);
    D.teleport(x0, z0, -Math.PI / 2, 0); t.frames(3); D.move(0, 1);
    t.ok(until(t, () => p.x <= x1, 240) >= 0, 'and he walks through'); D.move(0, 0);
    await D.realm('home'); await D.realm(ID); t.frames(2);
    const again = (mod(game).view.kit.slots[id] || []).filter((s) => s.piece === 'bud_leaf').map((s) => posed(t, s).x.x);
    t.ok(again.length === 4 && again.every((v) => v < -0.98), 'still open on the next visit', again);
  }],

  ['Under the Roots, its dressings: the roots over Pip\'s room sway, no other room\'s show; a drip a room, down to the floor and a ring; all of it within the calls', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const V = mod(game).view, C = W.dungeon.dress.curtains, shown = () => V.kit.curtains.filter((q) => posed(t, V.kit.slots[q.id][0]).k > 0.5).map((q) => q.room).join();
    D.freezeAI(true);
    t.eq(C.length, V.kit.curtains.length, 'every curtain of the data is drawn');
    for (const [room, want] of [['r1', 'r1,r1'], ['r2', 'r2,r2'], ['r3', ''], ['r1', 'r1,r1']]) { D.dungeon.warp(room); t.frames(20); t.eq(shown(), want, `in ${room}: its own`); }
    // the sway: a turn there and back every 1 / 0.3 s, a few degrees
    const s = V.kit.slots[V.kit.curtains[0].id][0], down = () => new t.THREE.Vector3(0, -1, 0).applyQuaternion(posed(t, s).q), tip = [];
    for (let i = 0; i < 600; i++) { t.frames(1); const v = down(); tip.push(Math.hypot(v.x, v.z) * Math.sign(v.x + v.z || 1)); }
    let turns = 0; for (let i = 1; i < tip.length; i++) if (Math.sign(tip[i]) !== Math.sign(tip[i - 1])) turns++;
    t.near(turns / 2 / 10, CURTAIN.hz, 0.06, 'its swings a second');
    t.near(Math.max(...tip.map(Math.abs)), CURTAIN.tilt, 0.01, 'its lean');
    // the drip of r1
    const q = V.drips.spots.find((d) => d.room === 'r1'), was = q.drops, y = [], waits = [];
    let since = 0, seen = false, ring = 0, calls = 0;
    for (let i = 0; i < 960; i++) {
      t.frames(1);
      const on = q.mesh.visible, f = on ? V.drips.frames.indexOf(q.mesh.geometry) : -1;
      if (V.drips.spots.some((d) => d !== q && d.mesh.visible)) { t.ok(false, 'a drip in another room'); break; }
      since++;
      if (on && !seen) { if (y.length) waits.push(since / 60); since = 0; }   // (from one drop to the next)
      if (on) { const m = new t.THREE.Matrix4(); q.mesh.getMatrixAt(0, m); y.push(m.elements[13] - q.y); if (f >= 5) { ring++; if (m.elements[13] - q.y > 0.02) t.ok(false, 'the ring is off the floor'); } calls = Math.max(calls, V.drips.info().showing); }
      seen = on;
    }
    const n = q.drops - was;
    t.ok(n >= 4 && n <= 8, `drops in 16 s: ${n}`);
    t.ok(waits.length > 1 && waits.every((w) => w >= DRIP.every[0] - 0.05 && w <= DRIP.every[1] + 0.05), 'every 2 to 4 s', waits.map((w) => +w.toFixed(2)));
    t.ok(Math.max(...y) > 3.4 && Math.min(...y) < 0.02 && ring >= n * 10, 'from the roof to the floor, then its ring', { top: Math.max(...y), ring });
    t.eq(calls, 1, 'one card at a time');
    t.eq(V.drips.info().painted, !bare(), 'the strip, or the drawn one');
    const I = V.kit.info();
    t.note('kit', { calls: I.calls, tris: I.tris });
    t.ok(I.calls + 1 <= 84 && I.tris < 60000, `the whole kit, all eleven rooms: ${I.calls} calls, ${I.tris} triangles`);   // (a view's budget, 120, is the realm suite's)
    if (V.kit.mats.bud) {
      D.teleport(...at(W, 13, 12), -Math.PI / 2, 0); t.frames(3, { draw: true });
      const prog = (m) => game.renderer.properties.get(m).currentProgram;
      const mates = ['crack', 'decal', 'flame'].filter((k) => V.kit.mats[k] && prog(V.kit.mats[k]) === prog(V.kit.mats.bud));
      t.ok(mates.length > 0, 'the painted bud draws with another card\'s program, none of its own', Object.fromEntries(['bud', 'crack', 'decal', 'flame'].map((k) => [k, V.kit.mats[k] && prog(V.kit.mats[k]) && prog(V.kit.mats[k]).id])));
    }
  }],

  ['Sir Rollo\'s painted face in the dialogue box and on his Bestiary card, the loading card (their fallbacks under ?noassets); the next speaker has his own', async (t) => {
    const { game, ui } = t, box = () => ui.dlgEl.querySelector('.portrait'), painted = !bare();
    ui.say(['Oh, thank goodness. My knees.'], { name: 'Sir Rollo', portrait: 'portrait_rollo' }); t.frames(2);
    const im = box().querySelector('img'), disc = box().querySelector('.pdisc');
    t.ok(!ui.dlgEl.classList.contains('noportrait') && disc && disc.textContent === 'R', 'a disc with his initial');
    t.eq(!!im, painted, 'and his painting over it');
    if (im) {
      for (let i = 0; i < 100 && !im.complete; i++) await t.wait(20);
      t.eq(im.naturalWidth, 512, 'loaded');
      const a = im.getBoundingClientRect(), b = box().getBoundingClientRect();
      t.ok(a.width > 0.85 * b.width && a.width <= b.width + 1, 'it fills the box', [a.width, b.width]);
      im.dispatchEvent(new Event('error')); t.ok(!box().querySelector('img') && !!box().querySelector('.pdisc'), 'a file that fails leaves the disc');
    }
    t.eq(getComputedStyle(disc).backgroundColor, 'rgb(93, 115, 145)', 'in his slate blue');
    t.dlgDone();
    ui.say(['Hello, dear.'], { name: 'Elder Shellby', portrait: 'npc_turtle' }); t.frames(2);
    t.ok(!box().querySelector('.pdisc, .pface'), 'nothing of him is left for the next speaker', box().innerHTML.slice(0, 120));
    t.dlgDone();
    // the card (S-061b adds his page; the art waits under its key)
    const el = document.createElement('div'); el.innerHTML = cardHtml({ kind: 'boss', key: 'under_roots:rollo', name: 'Sir Rollo', card: 'card_boss_rollo' }, true);
    t.eq([!!el.querySelector('.jbimg'), el.querySelectorAll('svg circle').length].join(), `${painted},3`, 'his card, over a disc with two dots');
    if (painted) { const c = new Image(); c.src = el.querySelector('.jbimg').src; for (let i = 0; i < 100 && !c.complete; i++) await t.wait(20); t.eq(c.naturalWidth, 384, 'its painting loads'); }
    // the loading card
    ui.showRealmCard('Under the Roots', ID);
    const bg = ui.realmCardEl.querySelector('.lbg').style.backgroundImage;
    ui.hideRealmCard();
    t.ok(painted ? /load_under_roots(_lo)?\.webp/.test(bg) : bg === '', 'the loading card', bg);
  }],
];
export default tests;
