// Share the actual save, browser and Cloudbell visit with the sky ride.
import assert from 'node:assert/strict';
import { STEP_TIMEOUT, until } from './browser.mjs';

export async function atCart(page, frames, kind) {
  await page.evaluate(kind => {
    const s = G.game.market.stalls.find(p => p.kind === kind);
    G.debug.teleport(s.x + 2.36 * Math.sin(s.rot), s.z + 2.36 * Math.cos(s.rot), s.rot + Math.PI, 0.24);
  }, kind);
  const here = await frames(105);
  assert.equal(here.target, 'market');
  assert.equal(await page.evaluate(() => G.game.target.o.kind), kind);
  return here;
}

const selection = page => page.locator('#fitting [aria-pressed="true"]').getAttribute('data-flower');
const garland = 'market.garland';
const pear = 'market.sunpear';

async function checkDress(page, enabled) {
  const models = await page.evaluate(() => {
    const g = G.game, vm = g.modules.find(m => m?.name === 'wp2-viewmodel');
    return [!!g.player.root.getObjectByName('Flower crown'), !!vm.scene.getObjectByName('Flower bracelet')];
  });
  assert.deepEqual(models, [enabled, enabled]);
}

export async function marketBeforeTrip({ page, frames, key, save, quitAndReturn }) {
  await atCart(page, frames, 'produce');
  const dismiss = async () => {
    for (let i = 0; i < 12 && await page.evaluate(() => !!G.ui.dlg); i++) await key('e', 15);
    assert.ok((await frames(60)).playing);
  };
  const full = await key('e', 30);
  assert.ok(!full.playing && full.flags[pear] === undefined);
  await dismiss();
  const hp = await page.evaluate(() => { const S = G.game.S; S.hp -= 2; return S.maxHp; });
  const snack = await key('e', 65, true);
  assert.ok(!snack.playing && snack.flags[pear] === 0);
  assert.equal(await page.evaluate(() => G.game.player.state), 'item');
  assert.equal((await save()).hp, hp);
  await dismiss();
  await key('e', 28);
  assert.equal(await page.evaluate(() => G.game.player.state), 'normal');
  await dismiss();
  console.log('PASS full hearts, sunpear item, healing and no second serving');

  const before = await atCart(page, frames, 'flowers');
  assert.equal((await key('e', 10, true)).menu, 'fitting');
  assert.equal(await selection(page), '1');
  const clock = await page.evaluate(() => G.game.S.playTime);
  await key('ArrowLeft', 2);
  await key('ArrowLeft', 2);
  assert.equal(await selection(page), '4');
  assert.equal(await page.locator('#fitting .fit-wear').isDisabled(), true);
  const locked = await key('Enter', 60, true);
  assert.ok(!locked.playing && locked.menu === 'fitting' && !locked.flags[garland]);
  assert.equal(await page.evaluate(() => G.game.S.playTime), clock);
  await key('ArrowLeft', 2);
  await key('v', 25, true);
  const back = await key('Escape', 25, true);
  assert.ok(back.playing && !back.menu && !back.flags[garland]);
  assert.equal(back.mode, before.mode);
  assert.deepEqual(back.pos, before.pos);
  await checkDress(page, false);
  console.log('PASS locked preview, paused world, rotation and cancellation');

  for (const [width, height, id] of [[320, 568, 2], [568, 320, 3]]) {
    await page.setViewportSize({ width, height });
    assert.equal((await key('e', 4, true)).menu, 'fitting');
    await until(page, () => G.ui.menu === 'fitting' && document.getElementById('fitting').classList.contains('show') &&
      performance.now() - document.getElementById('fitting').shownAt > 350);
    const targets = await page.evaluate(() => [...document.querySelectorAll('#fitting button')].map(b => {
      const box = b.getBoundingClientRect();
      const at = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      const fits = box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight &&
        box.width >= 36 && box.height >= 36 && b.contains(at);
      return fits ? null : [b.dataset.flower || b.textContent, box.toJSON(), at?.tagName, at?.className];
    }));
    assert.deepEqual(targets.filter(Boolean), [], 'reachable targets at ' + width + ' × ' + height);
    await page.locator('#fitting [data-flower="' + id + '"]').tap({ timeout: STEP_TIMEOUT });
    assert.equal(await selection(page), String(id));
    // the tap above picked the crown: Wear is enabled for it, on the card still open
    await until(page, () => G.ui.menu === 'fitting' && !document.querySelector('#fitting .fit-wear').disabled);
    await page.locator('#fitting .fit-wear').tap({ timeout: STEP_TIMEOUT });
    const worn = await frames(45, true);
    assert.ok(worn.playing && worn.flags[garland] === id && worn.coins === before.coins);
    assert.equal((await save()).flags[garland], id);
    await checkDress(page, true);
  }
  await page.setViewportSize({ width: 960, height: 540 });
  const resumed = await quitAndReturn(before);
  assert.equal(resumed.flags[garland], 3);
  assert.equal(resumed.flags[pear], 0);
  await checkDress(page, true);
  console.log('PASS portrait and landscape touch, bracelet, crown, saved outfit and daily fruit');
}

export async function marketAfterTrip({ page, key, frames, save }) {
  const home = await atCart(page, frames, 'flowers');
  assert.equal(home.flags[garland], 3);
  await checkDress(page, true);
  assert.equal((await key('e', 4)).menu, 'fitting');
  await key('ArrowRight', 3, true);
  assert.equal(await selection(page), '4');
  assert.equal(await page.locator('#fitting .fit-wear').isDisabled(), false);
  assert.equal((await key('Enter', 30, true)).flags[garland], 4);
  assert.equal((await save()).flags[garland], 4);
  await key('e', 3);
  await key('ArrowRight', 3);
  assert.equal(await selection(page), '0');
  assert.equal((await key('Enter', 30, true)).flags[garland], undefined);
  assert.equal((await save()).flags[garland], undefined);
  await checkDress(page, false);
  console.log('PASS market survives a round trip, starlight unlocks after the harp and take-off restores the sprout');
}
