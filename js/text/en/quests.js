// text ids: qt.*, ht.*, qj.*, side.*
// Quest titles and steps (qt.<quest>.title, qt.<quest>.<step>, .obj the objective line, .short the compass label) and their
// two-part hints (ht.<quest>.<step>.n the nudge, .a the answer), for js/content/quests/*.js (S-036).
export default {
  'qt.mq-act1.title': 'The Sneeze',
  'qt.mq-act1.talk': 'Elder Shellby has news about the Great Tree.',
  'qt.mq-act1.talk.obj': 'Talk to Elder Shellby',
  'qt.mq-act1.seeds': 'Bring the three Starseeds home to the pedestal ({n} of 3).',
  'qt.mq-act1.bloom': 'Watch the Great Tree bloom.',
  'qt.mq-act1.dusk': 'Visit the Great Tree at dusk.',   // S-066
  'qt.mq-act1.dusk.obj': 'Visit the Great Tree at dusk',
  'qt.mq-act1.dusk.short': 'Great Tree',
  'qt.mq-act1.dusk.wait': 'Visit the Great Tree tomorrow at dusk.',   // the evening she bloomed in
  'qt.mq-act1.dusk.wait.obj': 'Visit the Tree tomorrow at dusk',
  'ht.mq-act1.talk.n': 'Somebody by the Tree is waiting for you, dear.',
  'ht.mq-act1.talk.a': 'Talk to Elder Shellby beside the pedestal. Press {interact} when you\'re close.',
  'ht.mq-act1.seeds.n': 'Three guardians, three corners. Which corner haven\'t you been to?',
  'ht.mq-act1.seeds.a': 'Grumble Shroom is north in the Woods, Frostbun east past the river bridge, Captain Pinch south past the lighthouse. Your compass points to the nearest.',
  'ht.mq-act1.carry.n': 'That Starseed you\'re carrying wants to go home to the Tree.',
  'ht.mq-act1.bloom.n': 'You\'re holding all three. Where do they go?',
  'ht.mq-act1.bloom.a': 'Walk up to the pedestal under the Tree and press {interact} to place each Starseed.',
  'ht.mq-act1.dusk.n': 'She\'s been sleepy all day. Maybe evening suits her.',
  'ht.mq-act1.dusk.a': 'Be in Sprout Village when the sky turns orange. Wait by the Tree if you like.',
  'ht.mq-act1.dusk.wait.n': 'She\'s only just bloomed. Let the Tree have tonight to herself, dear.',
  'ht.mq-act1.dusk.wait.a': 'Nothing more tonight. Be in Sprout Village tomorrow, when the sky turns orange.',

  // chapter 7 (S-066: its first step; S-067, S-068a and S-068b add theirs)
  'qt.mq-ch7.title': 'Under the Roots',
  'qt.mq-ch7.nook': 'Go through the root door on the Great Tree\'s north side.',
  'qt.mq-ch7.nook.obj': 'Go through the root door',
  'qt.mq-ch7.nook.short': 'Under the Roots',
  'ht.mq-ch7.nook.n': 'She said north. Walk round her trunk.',
  'ht.mq-ch7.nook.a': 'The root door is on the far side of the Great Tree from the pedestal. Walk up and press {interact}.',
  'qt.mq-ch7.nell': 'Show Nell your Lantern.',   // S-068a
  'qt.mq-ch7.nell.obj': 'Show Nell your Lantern',
  'qt.mq-ch7.nell.short': 'Nell',
  'ht.mq-ch7.nell.n': 'Who needed a lamp to sail at night?',
  'ht.mq-ch7.nell.a': 'Nell Pelliwick stands at her cottage door by day, east of the Tree. Talk to her.',
  'qt.mq-ch7.jetty': 'Meet Mayor Ribbit at the beach below the lighthouse.',   // S-068b
  'qt.mq-ch7.jetty.obj': 'Meet Ribbit below the lighthouse',
  'qt.mq-ch7.jetty.short': 'The beach',
  'ht.mq-ch7.jetty.n': 'There\'s a speech happening. Speeches always happen.',
  'ht.mq-ch7.jetty.a': 'Go south past the lighthouse to the old posts on the beach. Mayor Ribbit is waiting there.',
  'qt.mq-ch8-tbc.title': 'Chapter 8',   // the row that waits for chapter 8 while every land is behind fog (js/chart.js tbc; S-091 takes it out)

  'qt.errand-clover.title': 'Rainbow shells',
  'qt.errand-clover.find': 'Find the five rainbow shells on the Sunny Shores ({n} of 5).',
  'qt.errand-clover.find.obj': 'Rainbow shells · {n} of 5',
  'qt.errand-clover.find.short': 'Shells',
  'qt.errand-clover.return': 'Bring the shells back to Clover.',
  'qt.errand-clover.return.obj': 'Bring the shells to Clover',
  'qt.errand-clover.return.short': 'Clover',
  'ht.errand-clover.find.n': 'Rainbow shells sparkle on the sand down south.',
  'ht.errand-clover.return.n': 'Clover would love to see them.',
  'ht.errand-clover.return.a': 'Clover waits on the path down to the Sunny Shores. Talk to her.',

  'qt.errand-ribbit.title': 'Bloom parade',
  'qt.errand-ribbit.lead': 'Lead Mayor Ribbit past the four parade lanterns ({lit} of 4).',
  'qt.errand-ribbit.lead.obj': 'Parade lanterns · {lit} of 4',
  'qt.errand-ribbit.lead.short': 'Lanterns',
  'qt.errand-ribbit.return': 'Tell Mayor Ribbit the parade is done.',
  'qt.errand-ribbit.return.obj': 'Tell Mayor Ribbit',
  'qt.errand-ribbit.return.short': 'Ribbit',
  'ht.errand-ribbit.lead.n': 'Mayor Ribbit hung his lanterns all around the village.',
  'ht.errand-ribbit.return.n': 'The Mayor is bursting to croak about it.',
  'ht.errand-ribbit.return.a': 'Mayor Ribbit hopped back to the plaza. Talk to him there.',

  // S-158a
  'qt.act-sledding.title': 'Sledding with Frostbun',
  'qt.act-sledding.short': 'Sled run',
  'qt.act-sledding.ride': 'Ride Frostbun\'s tea tray down the sled run, through the flag gates, in under 20 seconds.',
  'qt.act-sledding.ride.obj': 'Sled run in under 20 seconds',
  'qt.act-sledding.board': 'Get Pip\'s time chalked up on the Sledding Times board.',
  'qt.act-sledding.board.obj': 'Get on the Sledding Times board',
  'qt.act-sledding.proud': 'Beat Frostbun\'s own time down the hill.',
  'qt.act-sledding.proud.obj': 'Beat Frostbun\'s time',
  'ht.act-sledding.ride.n': 'Somebody has put blue flags up outside Frostbun\'s arena.',
  'ht.act-sledding.ride.a': 'The sled run starts at the post beside the way into Frostbun\'s arena, in the Peaks. Press {interact} there. A missed gate adds two seconds, and {dash} gives the tray a push.',
  'ht.act-sledding.board.n': 'Frostbun\'s own time is on the board on the plaza. Get close to it.',
  'ht.act-sledding.board.a': 'Lean into the bends so you miss no gate, and press {dash} on the way down for a push.',
  'ht.act-sledding.proud.n': 'He only ever pushes off once between two gates.',
  'ht.act-sledding.proud.a': 'Go through all eight gates and press {dash} again as soon as each push fades.',

  // Under the Roots' own hints (dungeons.md #d1, S-059: js/dungeon-hints.js)
  'ht.under_roots.1.n': 'That little crystal up on the root looks like it wants a bonk.',
  'ht.under_roots.1.a': 'Hop onto the raised root in the Drip Hall and swing at the crystal. Both lanterns light and the bud door opens.',
  'ht.under_roots.2.n': 'The square plate only listens to stone.',
  'ht.under_roots.2.a': 'Push the carved block in the Rolled Tunnel south three times, onto the square plate. A key pops up beside it.',
};
