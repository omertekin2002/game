// The look records of the characters built from rig families (docs/roadmap/bible/cast.md "Rig families" and each entry's palette).
// Pure data: js/models.js builds a rig from one, the class that moves it reads the rest. A record: { rig, h (m), pal: { part:
// '#hex' }, acc: [the pieces it wears], ... }, by cast id; a rig family may add fields of its own.
//  rig 'starkin' (S-090, js/models.js starkinDef, js/starkin.js): `hover` m between the ground and his lowest point, `state` how he
//    first shows (js/starkin.js STATES), acc: 'cloak', 'hood', 'jars', 'brooch', 'pendant'. pal: core the light he is made of, glow its
//    halo, face, ink the dot eyes, mouth, cloth, patches in the order they are sewn on, stitch, jar, lens and its crack.
export const NPC_LOOKS = {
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
