// The look records of the characters built from rig families (docs/roadmap/bible/cast.md "Rig families" and each entry's palette).
// Pure data: js/models.js builds a rig from one. A record: { rig, h (m, feet to the top, the hat included), pal: { part: '#hex' },
// acc: [the pieces it wears], ... }, by cast id; a rig family may add fields of its own.
//  rig 'bird' (S-068a, js/models.js birdDef): beak 'pouch' | 'flat' | 'cone' | 'chisel' | 'parrot'; tall (1: how high the pear of the body
//    is for its width), neck (m of neck between the shoulders and the head at rig scale, 0); acc: 'rainhat', 'scarf', 'jumper', 'patch', 'rod'.
//    pal: body, bill, feet, and where it has them wingtip, pouch, hat, scarf, jumper, patch, rod.
//  rig 'frog' (S-077, js/models.js frogDef): acc: 'acornCap', 'lilyPad' (the node `pad` under him). pal: skin, belly, cap, pad, flower.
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
  puddle: { rig: 'frog', h: 0.12, pal: { skin: '#9bd46a', belly: '#f4e8b0', cap: '#8a5a30', pad: '#3f8f5a', flower: '#f7b6c8' }, acc: ['acornCap', 'lilyPad'] },
  // the five Quackenbush ducks (S-136 names them; until then they are scene actors, S-068b)
  duck: { rig: 'bird', h: 0.5, beak: 'flat', tall: 0.6, pal: { body: '#f6f1e4', bill: '#f2b45a', feet: '#f2b45a' }, acc: [] },
};
