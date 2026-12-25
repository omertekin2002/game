// What Kinako sells (S-092; docs/roadmap/bible/systems.md#economy "Shops and stock rules", steps/M09-M12.md R37). Pure data; js/shops.js has the rules, js/text/en/cc.js the words.
//  A row: { id, name, desc, got (text ids: his line once it is bought), price, icon, when (its stock rule, a js/cond.js condition; null: always), once (one of a kind: sold out for good once Pip has `item`),
//    item (what buying it gives, S.items), heart (a whole heart more as well), kind (the ledger's, js/content/economy.js) }.
//  SAY: his other lines at the counter.
//  Swift Fluff and the quick-draw wait for the tools they are for (S-102 reads `swift_fluff`, S-227 `quick_draw`); his furnishings come with S-302a.
const K = (k) => 'cc.shop.kinako.' + k;
const row = (id, price, icon, o) => ({ id, name: `item.${id}.name`, desc: K(id + '.desc'), got: K(id + '.got'), price, icon, when: null, once: true, item: id, kind: 'upgrades', ...o });
export const KINAKO = [
  row('potion', 30, 'potion', { once: false, item: null }),
  row('kinako_heart', 300, 'heart_container', { heart: true }),
  row('bright_wick', 400, 'icons_items:bright_wick', { when: 'item:lantern' }),
  row('swift_fluff', 400, 'icons_items:swift_fluff', { when: 'ability:glide' }),
  row('quick_draw', 300, 'icons_items:quick_draw', { when: 'ability:sling' }),
];
export const SAY = { open: K('open'), sold: K('sold'), full: K('full'), poor: K('poor') };
