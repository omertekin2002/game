// text ids: item.*
// item.<id>.name / .desc / .stat (js/items.js ITEMS, S-035a); the sword's level 2 reads the `.2` ids (items.js itemText).
// item.get.<id>.1 / .2: the two boxes of a beat item's item-get (js/tool-run.js itemGetFor, S-035b).
// The potion's and the Shiny Sword's lines are Miso's shop lines (js/data.js SHOP); the seed names are js/data.js SEEDS.
export default {
  'item.lantern.name': 'Glowbud Lantern',
  'item.lantern.desc': 'A little bud with the Great Tree\'s light inside. It lights the dark, opens glowbud doors and Kindles lanterns.',
  'item.lantern.stat': 'Light: 6 m',
  'item.lantern.stat.2': 'Light: 9 m',   // (with the Bright Wick, S-092)
  'item.lily_pad.name': 'Lily pad',
  'item.lily_pad.desc': 'Round, green, with a notch just right for a very small somebody.',
  'item.get.lily_pad.1': 'You found Puddle\'s lily pad!',
  'item.get.lily_pad.2': 'It has a notch just right for a very small somebody.',
  'item.get.lantern.1': 'You got the Glowbud Lantern! It glows with the Great Tree\'s own light. Hold it up with {tool}.',   // (one page: S-067)
  'item.potion.name': 'Potion',
  'item.potion.desc': 'Heals every heart. Carry up to 3.',
  'item.potion.stat': 'Carried: {n}',
  'item.sword.name': 'Pip\'s Sword',
  'item.sword.desc': 'A little steel sword. Swing, swing, then a big chop.',
  'item.sword.stat': 'Reach: 1.6 m',
  'item.sword.name.2': 'Shiny Sword',
  'item.sword.desc.2': 'Double damage, longer reach, extra sparkly.',
  'item.sword.stat.2': 'Reach: 2.0 m',
  'item.seed_woods.name': 'Woods Starseed',
  'item.seed_peaks.name': 'Frost Starseed',
  'item.seed_shores.name': 'Sea Starseed',
  'item.seed_woods.desc': 'Bring it to the pedestal by the Great Tree.',
  'item.seed_peaks.desc': 'Bring it to the pedestal by the Great Tree.',
  'item.seed_shores.desc': 'Bring it to the pedestal by the Great Tree.',
  // S-075a: the two pages of the Lamplighters' Book that Granny Wick hands over
  'item.chart.name': 'Lamplighter\'s Chart',   // S-091
  'item.chart.desc': 'The Lamplighters\' chart of the Wide Blue. Open the map\'s World tab with {map}.',
  'item.get.chart.1': 'You got the Lamplighter\'s Chart! The isles of the Wide Blue, drawn by the Lamplighters. Open it with {map}.',
  'item.get.log_1.1': 'You got Lamp Log 1, the first page of the Lamplighters\' Book. Read it whenever you like: it is in your Field Notes.',
  'item.log_1.name': 'Lamp Log 1',
  'item.log_1.desc': 'The first page of the Lamplighters\' Book.',
  'item.log_2.name': 'Lamp Log 2',
  'item.log_2.desc': 'The second page of the Lamplighters\' Book.',
  // S-092: from Kinako's Floating Bazaar (what he says of them himself: cc.shop.kinako.*)
  'item.kinako_heart.name': 'Heart Container',
  'item.kinako_heart.desc': 'From Kinako\'s Floating Bazaar. Your max hearts grew by one.',
  'item.bright_wick.name': 'Bright Wick',
  'item.bright_wick.desc': 'A wick for the Glowbud Lantern. Its light reaches 9 m instead of 6.',
  'item.swift_fluff.name': 'Swift Fluff',
  'item.swift_fluff.desc': 'Dandelion fluff for the Leaf Glider. Glide faster: 7.5 m/s instead of 6.',
  'item.quick_draw.name': 'Sling quick-draw',
  'item.quick_draw.desc': 'Draw the Ember Sling twice as fast.',
  // S-158a: Sledding with Frostbun
  'item.tea_tray.name': 'Tea Tray',
  'item.tea_tray.desc': 'Frostbun\'s frosty tea tray. It has never seen tea, only hills.',
  'item.get.tea_tray.1': 'You got the Tea Tray!',
  'item.get.tea_tray.2': 'Sit on it, point it downhill, and hold on.',
  'item.nook_gift_sled_plaque.name': 'Sled Plaque',
  'item.nook_gift_sled_plaque.desc': 'A little wooden sled plaque with Pip\'s best time on it. Frostbun carved it himself, in between naps.',
  'item.get.nook_gift_sled_plaque.1': 'You got the Sled Plaque!',
  'item.get.nook_gift_sled_plaque.2': 'A little wooden sled with your best time carved into it.',
};
