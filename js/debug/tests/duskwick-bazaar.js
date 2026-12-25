// The `duskwick` suite's tests of Kinako's Floating Bazaar (S-092; js/debug/tests/duskwick.js spreads them in): he and his boat at the pier, seen and heard; Talk and the counter with and without the Lantern,
// by real presses; what the heart and the wick do; the pier with the boat at its end, in both cameras; and what it all costs to draw.
import { store } from '../../core.js';
import { SAVE_KEY } from '../../data.js';
import { Assets } from '../../assets.js';
import { BELL } from '../../content/bazaar.js';
import { NPC_LOOKS } from '../../content/looks.js';
import { REALMS } from '../../realms/index.js';
import { check } from '../../shops.js';
import { t as text } from '../../text/index.js';

const len = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), errsOf = (game) => JSON.stringify(Object.fromEntries(game.modErrs)), K = (k) => text('cc.shop.kinako.' + k);

export function bazaarTests({ enter, put }) {
  /** Pip in Duskwick at noon with nothing bought and nobody met; back as it was afterwards */
  const visit = async (t, fn) => {
    const { game, D, input } = t, W = await enter(t);
    if (!W) return;
    const S = game.S, keep = JSON.stringify({ flags: S.flags, items: S.items, coins: S.coins, maxHp: S.maxHp, hp: S.hp, potions: S.potions, abilities: S.abilities, travel: S.travel, visited: S.visited, realm: S.realm }), mode = game.view.mode, e0 = errsOf(game), tod = S.tod;
    input.setDevice('keyboard');
    for (const k of ['met:kinako', 'seen:cc.kinako.hello']) delete S.flags[k];
    for (const k of ['kinako_heart', 'bright_wick']) delete S.items[k];
    S.travel['chart:duskwick'] = true;
    D.setTime(12); D.freezeTime(true); t.frames(20); game.syncFolk(true);
    try { await fn(W, () => game.npcs.find((n) => n.id === 'kinako'), S); t.eq(errsOf(game), e0, 'no module error'); }
    finally { if (t.ui.shop) t.ui.closeShop(); if (t.ui.dlg) t.dlgDone(); const q = JSON.parse(keep); for (const k in q) S[k] = q[k]; if (!('realm' in q)) delete S.realm; S.tod = tod; D.freezeTime(false); D.setView(mode, { instant: true }); t.frames(20); }
  };
  /** every sound asked for while fn runs → [name, options] */
  const hearing = async (t, fn) => { const A = t.G.audio, sfx = A.sfx, heard = []; A.sfx = function (k, o) { heard.push([k, o]); return sfx.call(this, k, o); }; try { await fn(heard); } finally { A.sfx = sfx; } };
  /** a Talk with him by the key, all his boxes read → the lines he said */
  const talk = async (t) => {
    const { ui, game } = t, said = [];
    t.frames(4); await t.wait(140); t.eq(game.target && game.target.label, 'Shop · Kinako', 'the prompt');
    t.press('interact'); t.frames(2);
    for (let i = 0; i < 12 && ui.dlg; i++) { const l = ui.dlg.lines[ui.dlg.i]; if (said.at(-1) !== l) said.push(l); t.press('interact'); t.frames(3); }
    return said;
  };
  const rows = (ui) => [...ui.shopEl.querySelectorAll('.shop-item')].map((e) => e.querySelector('.nm').textContent + ' ' + e.querySelector('.pr').textContent.trim() + (e.classList.contains('sel') ? ' *' : ''));
  const msg = (ui) => ui.shopEl.querySelector('.msg').textContent;

  return [
    ['Kinako\'s Floating Bazaar (S-092): he and his boat are at the pier from the first visit on, and gone while they are elsewhere; the bell clangs every 20 s, is heard across the lagoon and no further than 150 m, and the flags snap with it; not in a Talk', async (t) => visit(t, async (W, him, S) => {
      const { game, D } = t, A = W.bazaar, info = () => D.bazaar(), n = him(), B = game.bazaar;
      t.ok(!!n && info().docked && B.group.visible, 'he is there, and so is she');
      t.ok(len(n.pos, { x: 20, z: 108 }) < 1.25 && Math.abs(n.pos.y - 1.6) < 0.02, 'on the planks of the pier', n.pos.toArray()); t.eq(n.height > 1.05 && n.height < 1.2, true, 'about Miso\'s height');
      t.eq([A.x, A.z].join(), '24,114', 'the boat where the atlas has her'); t.ok(B.solid.length === 1 && B.solid[0].active !== false, 'and the camera keeps out of her');
      const box = new t.THREE.Box3().setFromObject(B.boat); t.ok(box.max.y > 6.6 && box.max.y < 7.4 && box.min.y < -0.5, 'her mast 7 m over the water, her keel in it', [box.min.y, box.max.y]);
      // she bobs, her flags move, his spoon stays up
      put(t, 16, 104, 24, 114); const y = [], f = []; for (let i = 0; i < 200; i++) { t.frames(1); y.push(B.boat.position.y); f.push(B.cloth.geometry.attributes.position.getZ(3)); }
      t.ok(Math.max(...y) - Math.min(...y) > 0.08 && Math.max(...f) - Math.min(...f) > 0.08, 'afloat, in a wind', [Math.max(...y), Math.max(...f)]);
      await hearing(t, async (heard) => {
        const rung = () => heard.filter(([k]) => k === 'bazaarBell').length, G = t.G.audio;
        const spots = [['on the pier', 16, 104, true], ['the square', -8, 88, true], ['the north shore, over the lagoon', -8, 20, true], ['the hot pools, 210 m off', -127, -40, false]];
        for (const [what, x, z, hears] of spots) {
          put(t, x, z, 24, 114); B.wait = 0.05; const c = rung(), r = info().rings; t.frames(6);
          t.eq(info().rings, r + 1, what + ': she rings'); t.eq(rung() - c, hears ? 1 : 0, what + (hears ? ': he hears it' : ': too far'));
          if (hears) { const o = heard.at(-1)[1], g = G.place(o.x, o.y, o.z, o.ref, o.max); t.ok(!g || g.gain > 0.03, what + ': loud enough to be played', g); }
        }
        t.ok(G.place(t.pl.pos.x + BELL.r - 1, t.pl.pos.y, t.pl.pos.z, BELL.ref, BELL.max).gain > 0.03, 'and at 149 m still over what is played at all');
        put(t, 16, 104, 24, 114); B.wait = 0.05; t.frames(4); const swing = [], snap = []; for (let i = 0; i < 80; i++) { t.frames(1); swing.push(Math.abs(info().swing)); snap.push(Math.abs(B.cloth.geometry.attributes.position.getZ(B.cloth.geometry.attributes.position.count - 1))); }
        t.ok(Math.max(...swing.slice(0, 30)) > 0.3 && Math.max(...swing.slice(-8)) < Math.max(...swing.slice(0, 30)) * 0.6, 'the bell swings, and dies away', [Math.max(...swing), Math.max(...swing.slice(-8))]);
        t.ok(Math.max(...snap) > 0.4, 'and the big flag snaps', Math.max(...snap));
        const c = rung(); t.frames(18 * 60); t.eq(rung(), c, 'not again within 18 s'); t.frames(130); t.eq(rung(), c + 1, 'every 20 s');
        D.standAt('kinako'); t.frames(4); await t.wait(140); t.press('interact'); t.frames(2); t.ok(!!t.ui.dlg, 'talking'); B.wait = 0.05; const c1 = rung(); t.frames(90); t.eq(rung(), c1, 'she waits while he talks'); t.dlgDone(); t.frames(4); if (t.ui.shop) t.ui.closeShop(); t.frames(20); t.eq(rung(), c1 + 1, 'and rings when he is done');
      });
      // in another land today (M13's round; and a save that has never been here): neither of them, and no bell
      put(t, 0, 88, -8, 60); delete S.travel['chart:duskwick']; const was = { ...S.visited }, r0 = S.realm; for (const k in S.visited) if (k.startsWith('duskwick:')) delete S.visited[k]; S.realm = { id: 'home', spawn: null };
      t.frames(40); t.ok(!him() && !info().docked && !B.group.visible && B.solid[0].active === false, 'not in: nobody at the pier, and nothing for the camera to meet'); const r = info().rings; B.wait = 0.01; t.frames(30); t.eq(info().rings, r, 'and no bell');
      S.travel['chart:duskwick'] = true; S.visited = was; S.realm = r0; t.frames(40); t.ok(!!him() && info().docked && B.group.visible, 'and back');
    })],

    ['Kinako\'s counter (S-092): his hello once, then his one line; Potion and Heart Container without the Lantern, the Bright Wick with it, never the fluff or the quick-draw; too few gems; bought once, kept by the save; Miso\'s counter as it was', async (t) => visit(t, async (W, him, S) => {
      const { game, D, ui } = t, hello = [text('cc.npc.kinako.hello.1'), text('cc.npc.kinako.hello.2')], idle = [text('cc.npc.kinako.idle')], had = { ...S.items }, ab = { ...S.abilities };
      delete S.items.lantern; S.abilities = {}; S.coins = 100; S.maxHp = 16; S.hp = 5; S.potions = 0;
      for (const mode of ['fp', 'tp']) {
        D.setView(mode, { instant: true }); t.ok(!!D.standAt('kinako'), mode + ': standAt');
        const said = await talk(t); t.eq(said.join('|'), (mode === 'fp' ? hello : idle).join('|'), mode + ': what he says');
        t.ok(!!ui.shop, mode + ': and the counter opens'); t.eq(ui.shopEl.querySelector('h2').textContent.replace(/^K(?=Kinako)/, ''), 'Kinako\'s Floating Bazaar', 'his name over it');
        t.eq(ui.shopEl.querySelector('.sface .pface') ? 'painted' : 'disc', Assets.url('ui', 'portrait_kinako') ? 'painted' : 'disc', 'and his face');
        t.eq(rows(ui).join(' | '), 'Potion 30 * | Heart Container 300', mode + ': without the Lantern'); t.eq(msg(ui), K('open'), 'his greeting');
        t.press('down'); t.frames(2); t.eq(ui.shop.sel, 1, mode + ': one row down'); t.press('interact'); t.frames(2);
        t.eq([S.coins, S.maxHp, !!S.items.kinako_heart, msg(ui)].join('|'), ['100', '16', 'false', K('poor')].join('|'), mode + ': too few gems for the heart: nothing bought, and he says so');
        ui.closeShop(); t.frames(4); t.ok(!him().talking && game.playing, mode + ': and back to the pier');
      }
      t.eq(store.get(SAVE_KEY).flags['met:kinako'], true, 'met, and saved');
      S.items = { ...had, lantern: 1 }; delete S.items.kinako_heart; delete S.items.bright_wick; S.abilities = { ...ab, lantern: true }; S.coins = 760;
      D.setView('fp', { instant: true }); D.standAt('kinako'); await talk(t);
      t.eq(rows(ui).join(' | '), 'Potion 30 * | Heart Container 300 | Bright Wick 400', 'with the Lantern: the wick too');
      for (const e of ui.shopEl.querySelectorAll('.shop-item')) { const r = e.getBoundingClientRect(), p = ui.shopEl.getBoundingClientRect(); t.ok(r.left >= p.left && r.right <= p.right, 'a row within the card'); t.ok(!!e.querySelector('img, .sico'), 'with its picture'); }
      const click = (i) => { ui.shopEl.querySelector(`.shop-item[data-i="${i}"]`).click(); t.frames(2); };
      click(1); t.eq([S.coins, S.maxHp, S.hp, S.items.kinako_heart, msg(ui)].join('|'), ['460', '18', '18', '1', K('kinako_heart.got')].join('|'), 'a click on the heart: a whole heart more, and all of them full');
      const hs = [...ui.hearts.children].map((h) => Math.round(h.getBoundingClientRect().top)); t.eq(hs.length, 9, 'nine hearts'); t.eq(new Set(ui.hearts.children.length ? [...ui.hearts.children].map((h) => h.offsetTop) : []).size, 2, 'in two rows', hs);
      click(1); t.eq([S.coins, S.maxHp, msg(ui)].join('|'), ['460', '18', K('sold')].join('|'), 'only one of those'); t.eq(rows(ui)[1], 'Heart Container SOLD OUT *', 'and it says so');
      click(2); t.eq([S.coins, S.items.bright_wick, msg(ui)].join('|'), ['60', '1', K('bright_wick.got')].join('|'), 'the wick');
      click(0); click(0); t.eq([S.coins, S.potions, msg(ui)].join('|'), ['0', '2', K('potion.got')].join('|'), 'two potions'); click(0); t.eq([S.coins, S.potions, msg(ui)].join('|'), ['0', '2', K('poor')].join('|'), 'and no gems for a third');
      S.potions = 3; S.coins = 90; click(0); t.eq([S.coins, msg(ui)].join('|'), ['90', K('full')].join('|'), 'pockets full');
      ui.shopEl.querySelector('[data-leave]').click(); t.frames(4); t.ok(!ui.shop && game.playing, 'the button closes it');
      const L = store.get(SAVE_KEY); t.eq([L.maxHp, L.items.kinako_heart, L.items.bright_wick, L.coins].join(), '18,1,1,90', 'all of it in the save');
      ui.openJournal('items'); t.frames(4); const names = [...document.querySelectorAll('#journal')].map((e) => e.textContent).join(' '); t.ok(/Bright Wick/.test(names) && /Heart Container/.test(names), 'and in the Field Notes\' Items'); ui.closeMenu(); t.frames(4);
      // the other counter
      ui.openShop(S, () => '', () => {}); t.eq([ui.shopEl.querySelector('h2').textContent, msg(ui), ui.shopEl.querySelector('[data-leave]').textContent, !!ui.shopEl.querySelector('h2 .sface')].join('|'), 'Miso\'s Shop|What catches your eye?|Bye, Miso!|false', 'Miso\'s is hers'); ui.closeShop();
      t.eq(check('kinako', { id: 'potion', price: 30 }, S), 'full', 'and the rule agrees');
    })],

    ['the Bright Wick (S-092): the Lantern\'s light reaches 9 m instead of 6, measured, and a Dimling 8.5 m off can be hit by it', async (t) => visit(t, async (W, him, S) => {
      const { game, D } = t, p = t.pl.pos; let e = null;
      try {
        S.items.lantern = 1; S.abilities.lantern = true; S.flags.equip = 1; delete S.items.bright_wick;
        D.light.clear(); D.freezeAI(true); D.setTime(23); put(t, 60, 40, 60, 30); t.clearEnemies(); t.frames(40);
        t.ok(game.lantern.on, 'at night it is up by itself');
        const far = () => { const l = game.sky.lampLights.filter((q) => q.intensity > 0 && Math.hypot(q.position.x - p.x, q.position.z - p.z) < 0.7); return l.length === 1 ? l[0].distance : null; };
        e = D.actors.spawn('dimling', p.x, p.z - 8.5, { face: true }); t.frames(5);
        const hit = () => e.archetype?.hittable?.(e) ?? game.litAt(e.pos.x, e.pos.z), at = (d) => game.litAt(p.x + d, p.z);
        t.near(Math.hypot(e.pos.x - p.x, e.pos.z - p.z), 8.5, 0.35, 'the Dimling, 8.5 m off');
        t.eq([far(), at(5.9), at(6.1), hit()].join(), '6,true,false,false', 'without it: 6 m, and the Dimling is out of its light');
        S.items.bright_wick = 1; t.frames(4);
        t.eq([far(), at(8.9), at(9.1), hit()].join(), '9,true,false,true', 'with it: 9 m, and it can be hit');
        // drawn, too: the ground 7.5 m off is brighter
        const luma = (o) => { D.setView('fp', { instant: true }); D.aimAt(o.x, W.ground(o.x, o.z), o.z); t.frames(6, { draw: true }); const G = game.renderer.getContext(), c = game.renderer.domElement, px = new Uint8Array(40 * 40 * 4); game.renderer.setRenderTarget(null); G.readPixels((G.drawingBufferWidth >> 1) - 20, (G.drawingBufferHeight >> 1) - 20, 40, 40, G.RGBA, G.UNSIGNED_BYTE, px); let s = 0; for (let i = 0; i < px.length; i += 4) s += px[i] * 0.21 + px[i + 1] * 0.72 + px[i + 2] * 0.07; return c ? s / 1600 : 0; };
        const o = { x: p.x + 7.2, z: p.z }; delete S.items.bright_wick; const dark = luma(o); S.items.bright_wick = 1; const lit = luma(o); t.note('luma at 7.2 m', { dark, lit }); if (dark + lit > 0) t.ok(lit > dark * 1.02, 'the ground 7.2 m off is lighter with it', { dark, lit });
      } finally { if (e) t.clearEnemies(); D.freezeAI(false); D.light.clear(); }
    })],

    ['the pier with the boat at its end (S-092): past Kinako on foot in both cameras, never aboard and never off the planks, the third-person camera never in her hull; from six places round her at most 200 draw calls in the main pass and 300 in all', async (t) => visit(t, async (W, him) => {
      const { game, D } = t, A = W.bazaar, c = Math.cos(A.rot), s = Math.sin(A.rot), hull = (q) => { const dx = q.x - A.x, dz = q.z - A.z, u = dx * c - dz * s, v = dx * s + dz * c; return Math.abs(u) < 5.6 && Math.abs(v) < 2.1 && q.y < 2.4; }, p = t.pl.pos;
      for (const mode of ['fp', 'tp']) {
        D.setView(mode, { instant: true });
        const N = him(), dx = 0.4472, dz = 0.8944, off = 0.95;   // along the pier, by its west rail
        put(t, 12 + dx * 6 - dz * off + 0.0, 96 + dz * 6 + dx * off, 12 + dx * 16 - dz * off, 96 + dz * 16 + dx * off); t.move(0, 1); let near = 9, bad = 0;
        for (let i = 0; i < 190; i++) { t.frames(1); near = Math.min(near, len(p, N.pos)); if (hull(game.camera.position)) bad++; } t.move(0, 0);
        t.ok((p.x - 12) * dx + (p.z - 96) * dz > 16.6, mode + ': past him to the end of the pier', p.toArray()); t.ok(near >= N.berth + t.pl.r - 0.03 && near < 2.2, mode + ': by him, not through him', near);
        for (const a of [0, 0.7, -0.7]) { D.look(Math.atan2(dx, dz) + a, 0); t.move(0, 1); for (let i = 0; i < 40; i++) { if (i === 10) t.press('jump'); t.frames(1); if (hull(game.camera.position)) bad++; } t.move(0, 0); t.frames(30); }
        t.ok(p.y > 1.55 && W.bridgeAt(p.x, p.z) !== null, mode + ': still on the planks, whatever he tries', p.toArray());
        for (let a = 0; a < 6.3; a += 0.35) { D.look(a, -0.1); t.frames(8); if (hull(game.camera.position)) bad++; }
        t.eq(bad, 0, mode + ': the camera is never inside the boat');
      }
      const R = REALMS.duskwick, views = R.views, f = (x, z) => ({ x, z, yaw: Math.atan2(24 - x, 114 - z), pitch: 0 });
      try {
        R.views = [f(-8, 132), f(-8, 105), f(4, 92), f(14.5, 101), f(-30, 90), f(44, 89)];
        const out = await D.perf.views('duskwick'); t.note('rows', out.map((r) => [r.view, r.cam, r.mainCalls, r.totalCalls, r.totalTris].join(' ')));
        for (const r of out) t.ok(r.mainCalls <= 200 && r.totalCalls <= 300 && r.totalTris <= 1.3e6, `view ${r.view}, ${r.cam}: ${r.mainCalls} and ${r.totalCalls} calls`, r);
      } finally { R.views = views; }
      t.ok(D.bazaar().draws <= 10, 'the boat is few draw calls', D.bazaar().draws);
      const L = NPC_LOOKS.kinako; t.eq(L.acc.includes('captainCap'), true, 'and he has his cap on');
    })],
  ];
}
