// text ids: side.*, ht.*
// The side stories of Starseed Isle (docs/roadmap/bible/side-content.md): titles, journal steps (side.ssNN.sK, .obj the objective line, .short the
// compass label), the Field Notes' summaries in Professor Hoot's voice (side.ssNN.open, .done), lines (side.ssNN.<speaker>.<n>) and hints (ht.*).
export default {
  // 7, Puddle's Grotto (S-077)
  'side.ss07.title': 'Puddle\'s Grotto',
  'side.ss07.open': 'A frog lives in the well. The frog waves. I have written a short paper on the wave.',
  'side.ss07.done': 'The well is lit. The frog croaked. My paper on the wave is now a paper on the croak.',
  'side.ss07.s1': 'Peek into the well with the Lantern.',
  'side.ss07.s1.obj': 'Peek into the well',
  'side.ss07.s1.short': 'The well',
  'side.ss07.s2': 'Light Puddle\'s grotto ({n}/4).',
  'side.ss07.s2.obj': 'Light Puddle\'s grotto ({n}/4)',
  'side.ss07.s2.short': 'The well',
  'side.ss07.s3': 'Find Puddle\'s lily pad.',
  'side.ss07.s3.obj': 'Find Puddle\'s lily pad',
  'side.ss07.s3.short': 'Lily pad',
  'side.ss07.s4': 'Give Puddle his lily pad.',
  'side.ss07.s4.obj': 'Give Puddle his lily pad',
  'side.ss07.s4.short': 'Puddle',
  'ht.ss-07.peek.n': 'Somebody has been waving at you since the very first day.',
  'ht.ss-07.peek.a': 'Walk up to the well in Sprout Village and press {interact}.',
  'ht.ss-07.light.n': 'It\'s dark under the well, and the lanterns there are only asleep.',
  'ht.ss-07.light.a': 'Climb down the well. Two lanterns hang in the first cave and two beside the pond. Stand by each one and press {interact} to Kindle it.',
  'ht.ss-07.pad.n': 'A lily pad drifts until it meets a wall.',
  'ht.ss-07.pad.a': 'With both pond lanterns lit, cross on the stones. The lily pad lies by the west wall on the far side.',
  'ht.ss-07.return.n': 'Somebody very small is waiting for that.',
  'ht.ss-07.return.a': 'Go through the arch behind the pond. Puddle sits on a mushroom by his pool. Press {interact} to give him the lily pad.',

  // the well (js/content/grotto.js)
  'side.ss07.peek': 'Puddle waves. Then he points down, very seriously.',
  'side.ss07.peek.night': 'The lily pad is empty. A tiny light glows far below.',
  'side.ss07.peek.done': 'Puddle is sitting on his favourite lily pad, in the light. He waves twice.',
  'side.ss07.curtain': 'Sleeping glowbuds',

  'side.ss07.puddle.1': '(tiny voice) Oh! Hello. You waved back, once. ...Nobody waves back.',
  'side.ss07.puddle.2': '(tiny voice) It\'s very dark down here. Uncle Ribbit says frogs don\'t mind the dark. Uncle Ribbit sleeps with a lamp.',
  'side.ss07.puddle.pad': '(tiny voice) You found it, big friend! ...Could you light the last lanterns first? I want to see it properly.',
  'side.ss07.puddle.3': '(tiny voice) My lily pad! It\'s the best one. It\'s got a notch where I sit. ...Thank you, Pip. ...RIBBIT. Oh. That was loud.',
  'side.ss07.puddle.4': '(tiny voice) Look, big friend. I can see my own feet.',
  'side.ss07.ribbit.1': 'My nephew croaked! A real croak! He gets it from me. Croak. ...Don\'t tell him it took me forty years.',
};
