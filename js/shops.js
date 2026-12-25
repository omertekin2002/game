// Every shop there is (S-092): one modal (js/ui.js openShop), one purchase (js/interact.js buy), and a seller each. Pure: no Three.js, DOM or storage.
//  SHOPS[<seller>] = { title, face (a sprite or a painted portrait, js/hud/portraits.js), bye (the button), open, sold, full, poor (what he or she says), items(S) → the rows on show, state(row, S) →
//    'ok' | 'sold' | 'full', buy(row, S) → { say, fanfare? } }. A row on show: { id, name, desc, price, icon, key? }.
//  Miso's rows and rules are js/data.js `shop` (LOCKED), Kinako's js/content/shops/kinako.js. An NPC sells with `shop: '<seller>'` in his row (js/data.js NPCS: Miso's `true` is 'miso'). To open another
//  shop: a table of rows, a line here, a line in SELLERS (js/content/economy.js).
import { CFG, shop as miso } from './data.js';
import { test } from './cond.js';
import { addHeart } from './content/collect.js';
import { KINAKO, SAY } from './content/shops/kinako.js';
import { give, has } from './items.js';
import { t } from './text/index.js';

/** Kinako's rows as they are shown and bought: the words by their ids */
const kinakoRows = () => KINAKO.map((r) => ({ ...r, name: t(r.name), desc: t(r.desc) }));
const potionState = (S) => (S.potions >= CFG.potionMax ? 'full' : 'ok');

export const SHOPS = {
  miso: {
    title: 'Miso\'s Shop', face: 'npc_cat', bye: 'Bye, Miso!', open: 'What catches your eye?',
    sold: 'Sold out! Only one of those, sorry~', full: 'Your pockets are full of potions already!', poor: 'Not enough gems, little sprout. Mrrow...',
    items: (S) => miso.items(S), state: (it, S) => miso.state(it, S),
  },
  kinako: {
    get title() { return t('cc.shop.kinako.title'); }, face: 'portrait_kinako', get bye() { return t('cc.shop.kinako.bye'); },
    get open() { return t(SAY.open); }, get sold() { return t(SAY.sold); }, get full() { return t(SAY.full); }, get poor() { return t(SAY.poor); },
    items: (S) => kinakoRows().filter((r) => test(S, r.when)),
    state: (it, S) => (it.id === 'potion' ? potionState(S) : it.once && has(S, it.item) ? 'sold' : 'ok'),
    /** what a row gives (its price is paid already, js/interact.js) */
    buy(it, S) {
      if (it.id === 'potion') { S.potions++; return { say: t(it.got) }; }
      give(S, it.item);
      if (it.heart) addHeart(S);
      return { say: t(it.got), fanfare: true };
    },
  },
};
/** the seller of an NPC's row ({ shop: true } is Miso's), or null */
export const sellerOf = (def) => (def && def.shop ? (def.shop === true ? 'miso' : def.shop) : null);
/** why a buy at `seller`'s is refused ('sold' | 'full' | 'poor', a missing gem count is poor) or 'ok' */
export function check(seller, it, S) {
  const st = SHOPS[seller].state(it, S);
  return st !== 'ok' ? st : (S.coins || 0) < it.price ? 'poor' : 'ok';
}
