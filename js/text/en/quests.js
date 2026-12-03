// text ids: qt.*, ht.*, qj.*, side.*
// Quest titles and steps (qt.<quest>.title, qt.<quest>.<step>, .obj the objective line, .short the compass label) and their
// two-part hints (ht.<quest>.<step>.n the nudge, .a the answer), for js/content/quests/*.js (S-036).
export default {
  'qt.mq-act1.title': 'The Sneeze',
  'qt.mq-act1.talk': 'Elder Shellby has news about the Great Tree.',
  'qt.mq-act1.talk.obj': 'Talk to Elder Shellby',
  'qt.mq-act1.seeds': 'Bring the three Starseeds home to the pedestal ({n} of 3).',
  'qt.mq-act1.bloom': 'Watch the Great Tree bloom.',
  'ht.mq-act1.talk.n': 'Somebody by the Tree is waiting for you, dear.',
  'ht.mq-act1.talk.a': 'Talk to Elder Shellby beside the pedestal. Press {interact} when you\'re close.',
  'ht.mq-act1.seeds.n': 'Three guardians, three corners. Which corner haven\'t you been to?',
  'ht.mq-act1.seeds.a': 'Grumble Shroom is north in the Woods, Frostbun east past the river bridge, Captain Pinch south past the lighthouse. Your compass points to the nearest.',
  'ht.mq-act1.carry.n': 'That Starseed you\'re carrying wants to go home to the Tree.',
  'ht.mq-act1.bloom.n': 'You\'re holding all three. Where do they go?',
  'ht.mq-act1.bloom.a': 'Walk up to the pedestal under the Tree and press {interact} to place each Starseed.',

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
};
