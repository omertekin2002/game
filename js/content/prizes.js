// The prize chests (S-078; docs/roadmap/bible/systems.md#economy, CANON §10.4). Pure data, no imports. In each land of Acts II
// and III three overworld chests hold one thing found nowhere else instead of 30 gems: that land's furnishing for Pip's Nook, a
// trim for his hood and a sticker for Hoot's Field Notes. S-086a opens them (js/interact.js) and registers the items; js/content/economy.js
// takes the 24 out of the planned gem chests, and counts the furnishings and trims as found, never sold.
//  { chest: its id in S.chests (`<realm>:c<n>`, the atlas's chest-<n> or c0<n>), item: the item id, kind, name, line: what the item-get says
//    under "You found <name>!" }. A furnishing's line is Kinako's sale line (side-content.md#nook-furnishings) said calmly: "!!" is his alone.
//    A sticker's name is what is painted on it: it is said as `A sticker for Hoot's Field Notes! "<name>"`.
const furnishing = (chest, slug, name, line) => ({ chest, item: 'nook:' + slug, kind: 'furnishing', name, line });
const trim = (chest, id, name, line) => ({ chest, item: 'trim_' + id, kind: 'trim', name, line });
const sticker = (chest, name) => ({ chest, item: 'sticker_' + chest.split(':')[0], kind: 'sticker', name, line: 'A sticker for Hoot\'s Field Notes!' });

export const CHEST_PRIZES = [
  furnishing('duskwick:c4', 'lantern-string', 'Wickhaven Lantern String', 'Moth-made! Every lantern hand-folded.'),
  trim('duskwick:c6', 'candle', 'Candle Gold', 'A trim for your hood, warm as a candle in a window.'),
  sticker('duskwick:c7', 'Lit Tower'),
  furnishing('pinewhistle:c6', 'whistle-clock', 'Whistle Clock', 'It whistles on the hour, like the pine! Only smaller, and slightly flat.'),
  trim('pinewhistle:c9', 'pinemist', 'Pine Mist', 'A trim for your hood, soft as the mist between the pines.'),
  sticker('pinewhistle:c11', 'Lookout Pine'),
  furnishing('archwater:c2', 'hammock', 'Raft Hammock', 'Otter-knotted! It sways by itself if you hum.'),
  trim('archwater:c10', 'tidepool', 'Tidepool Teal', 'A trim for your hood, bright as a tidepool at noon.'),
  sticker('archwater:c7', 'Sea Arch'),
  furnishing('threemills:c5', 'rocking-chair', 'Haybury Rocking Chair', 'Mouse-made! It only rocks a little. Mice are careful.'),
  trim('threemills:c9', 'poppy', 'Poppy Red', 'A trim for your hood, red as the poppies under the mills.'),
  sticker('threemills:c8', 'Three Mills'),
  furnishing('rootdeep:c1', 'glowcap-lamp', 'Glowcap Night-Lamp', 'A mushroom that glows! The moles can\'t see it. They love it.'),
  trim('rootdeep:c10', 'moonmoth', 'Moonmoth Lilac', 'A trim for your hood, pale as a moonmoth\'s wing.'),
  sticker('rootdeep:c5', 'Grandmother Cap'),
  furnishing('glassway:c6', 'wind-chime', 'Sea-glass Wind Chime', 'Real sea glass, from the real sea! It chimes when the door opens.'),
  trim('glassway:c11', 'starlight', 'Starlight Blue', 'A trim for your hood, blue as starlight on still water.'),
  sticker('glassway:c8', 'Spiral Skerry'),
  furnishing('kettle:c4', 'kettle-stove', 'Copper Kettle Stove', 'Forged at Forgefall! It keeps a kettle warm. The kettle is included.'),
  trim('kettle:c10', 'ember', 'Ember Rust', 'A trim for your hood, the colour of embers going to sleep.'),
  sticker('kettle:c7', 'The Teacup'),
  furnishing('saltglass:c13', 'hourglass', 'Saltglass Hourglass', 'Academy sand! It measures exactly one nap. Turn it over for another.'),
  trim('saltglass:c3', 'dune', 'Dune Sand', 'A trim for your hood, gold as the dunes in the morning.'),
  sticker('saltglass:c4', 'Academy Bell'),
];

const BY_CHEST = new Map(CHEST_PRIZES.map((p) => [p.chest, p]));
/** the prize in chest `id` (its S.chests key), or null: gems or a heart */
export const prizeIn = (id) => BY_CHEST.get(id) || null;
