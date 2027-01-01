// The look records of the characters built from rig families (docs/roadmap/bible/cast.md "Rig families" and each entry's palette).
// Pure data: js/models.js builds a rig from one, the class that moves it reads the rest. A record: { rig, h (m), pal: { part:
// '#hex' }, acc: [the pieces it wears], ... }, by cast id; a rig family may add fields of its own.
//  rig 'starkin' (S-090, js/models.js starkinDef, js/starkin.js): `hover` m between the ground and his lowest point, `state` how he
//    first shows (js/starkin.js STATES), acc: 'cloak', 'hood', 'jars', 'brooch', 'pendant'. pal: core the light he is made of, glow its
//    halo, face, ink the dot eyes, mouth, cloth, patches in the order they are sewn on, stitch, jar, lens and its crack.
//  rig 'bird' (S-068a, js/models.js birdDef): beak 'pouch' | 'flat' | 'cone' | 'chisel' | 'parrot'; tall (1: how high the pear of the body
//    is for its width), neck (m of neck between the shoulders and the head at rig scale, 0); acc: 'rainhat', 'scarf', 'jumper', 'patch', 'rod'.
//    pal: body, bill, feet, and where it has them wingtip, pouch, hat, scarf, jumper, patch, rod.
//  rig 'frog' (S-077, js/models.js frogDef): acc: 'acornCap', 'lilyPad' (the node `pad` under him). pal: skin, belly, cap, pad, flower.
//  rig 'cat' (S-092, js/cat.js catParts, which lists the fields and the pieces): eyes 'shut' | 'open', head, ears, tail, acc, pal. Miso's own is there, no row here.
//  rig 'moth' (S-088, js/moth.js mothParts, which lists the fields and the pieces): wings 'cloak' | 'spread', drowsy, tails, acc, pal.
export const NPC_LOOKS = {
  // bible/cast.md#nell: the pelican of the "Gone fishing" cottage, skipper of the Dandelion
  nell: {
    rig: 'bird', h: 1.35, beak: 'pouch', neck: 0.06, acc: ['rainhat', 'scarf', 'jumper', 'patch', 'rod'],
    pal: {
      body: '#f7f4ec', wingtip: '#8f97a3', bill: '#f2b48a', pouch: '#f6c9a4', feet: '#f29b38', hat: '#e2b33c', jumper: '#3fa79a', patch: '#f2c94c',
      scarf: '#c2563f', rod: '#9b7a52',
    },
  },
  // bible/cast.md#puddle: the tiny frog in the village well, Mayor Ribbit's nephew
  puddle: { rig: 'frog', h: 0.12, scale: 0.1, pal: { skin: '#9bd46a', belly: '#f4e8b0', cap: '#8a5a30', pad: '#3f8f5a', flower: '#f7b6c8' }, acc: ['acornCap', 'lilyPad'] },
  // the five Quackenbush ducks (S-136 names them; until then they are scene actors, S-068b)
  duck: { rig: 'bird', h: 0.5, beak: 'flat', tall: 0.6, pal: { body: '#f6f1e4', bill: '#f2b45a', feet: '#f2b45a' }, acc: [] },
  // ---- Wickhaven's moon moths (S-088). bible/cast.md#granny-wick: the last Lamplighter
  wick: {
    rig: 'moth', h: 0.95, realm: 'duskwick', wings: 'cloak', tails: true, girth: 0.98, acc: ['shawl', 'specs', 'brows', 'pole', 'candle'],
    pal: {
      wing: '#cfeedd', spot: '#b8a6e0', ring: '#f2b45a', tail: '#a8d8c0', fluff: '#fff4e0', ruff: '#ffffff', tip: '#b8a6e0', shawl: '#5a3d6b', trim: '#f2c94c', specs: '#f2c94c',
      pole: '#c99a4a', lamp: '#ffcf7a', candle: '#fff8e6',
    },
  },
  // bible/cast.md#flick: her great-grandchild, wide awake when nobody else is
  flick: {
    rig: 'moth', h: 0.55, realm: 'duskwick', wings: 'spread', flutter: 3, eye: 1.42, capSize: 1.22, feel: 0.36, mouth: 'laugh', acc: ['cap', 'toypole'],
    pal: { wing: '#f2b45a', spot: '#ff8f7a', fluff: '#fff4e0', cap: '#2b2238', badge: '#c99a4a', pole: '#8a5a30', lamp: '#ff8f7a' },
  },
  // bible/cast.md#the-wicklings: Taper sells lamp oil, Mallow poles the punt, Dimmity knows every rumour; and three more
  wickling_taper: { rig: 'moth', h: 0.8, realm: 'duskwick', wings: 'spread', drowsy: true, girth: 1.12, mouth: 'yawn', acc: ['apron', 'can'], pal: { wing: '#8f7aa8', fluff: '#f3e6d0', apron: '#2b2238', stain: '#6a5230', can: '#c99a4a' } },
  wickling_mallow: { rig: 'moth', h: 0.75, realm: 'duskwick', wings: 'spread', drowsy: true, girth: 0.9, acc: ['cap', 'punt'], pal: { wing: '#c9a46b', fluff: '#f3e6d0', cap: '#3fa79a', badge: '#f2c94c', pole: '#8a5a30' } },
  wickling_dimmity: { rig: 'moth', h: 0.7, realm: 'duskwick', wings: 'spread', drowsy: true, acc: ['hush'], pal: { wing: '#7fb3a8', fluff: '#f3e6d0' } },
  wickling_1: { rig: 'moth', h: 0.72, realm: 'duskwick', wings: 'spread', drowsy: true, acc: ['apron'], pal: { wing: '#d9a0a0', fluff: '#f3e6d0', apron: '#2b2238' } },
  wickling_2: { rig: 'moth', h: 0.85, realm: 'duskwick', wings: 'spread', drowsy: true, acc: ['cap'], pal: { wing: '#8f7aa8', fluff: '#f3e6d0', cap: '#3fa79a', badge: '#c99a4a' } },
  wickling_3: { rig: 'moth', h: 0.62, realm: 'duskwick', wings: 'spread', drowsy: true, girth: 1.06, mouth: 'yawn', acc: ['apron'], pal: { wing: '#c9a46b', fluff: '#f3e6d0', apron: '#2b2238' } },
  // bible/cast.md#kinako: Miso's twin brother, of the Floating Bazaar (S-092)
  kinako: {
    rig: 'cat', h: 1.1, eyes: 'open', head: 1.2, ears: 'big', tail: 0.068, acc: ['waistcoat', 'pins', 'neckerchief', 'captainCap', 'spoon'],
    pal: {
      fur: '#e2c79a', stripes: '#b8894a', muzzle: '#fff0d8', waistcoat: '#6b4a8c', trim: '#f5c040', neckerchief: '#3fa79a', cap: '#2b2238', badge: '#f2c94c', pins: ['#ff8f7a', '#7fd3d0', '#f2c94c'], spoon: '#f2c94c',
    },
  },
  // bible/cast.md#mote: Wenna's little brother, called the Lamp Thief until he says his name (flag moteNamed). Nobody ever hits him
  // (charter.md A5): js/starkin.js makes no Starkin hittable or lockable
  mote: {
    rig: 'starkin', h: 1.0, hover: 0.2, state: 'cloaked', acc: ['cloak', 'hood', 'jars', 'brooch', 'pendant'],
    pal: {
      core: '#fff2c4', glow: '#ffcf7a', face: '#fff8e6', ink: '#2a1a12', mouth: '#c98b4b', cloth: '#2a3358', stitch: '#e8b86a',
      patches: ['#7fd3d0', '#e9d8b0', '#c9b6ec', '#cfeedd'], jar: '#f2c94c', lens: '#ffe9a8', crack: '#8a6a3a',
    },
  },
};
