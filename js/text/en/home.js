// text ids: home.*
// Sprout Village's villagers, copied word for word from js/data.js: Elder Shellby, Mayor Ribbit and Miso from NPCS,
// INSTALMENTS, MISO_THORN and ERRANDS (S-033a); Clover, Professor Hoot and Digby from NPCS, ERRANDS and HOOT_STAR, and
// every villager's Act I memory line from MEMORY_LINES under its S-012 id (S-033b). Their dialogue entries are
// js/content/dialogue/home.js. The Catchers' handover lines (HANDOVER, said by js/content/scenes/home.js) and their
// Talk lines (CATCHER_TALK) came in S-034.
export default {
  // ---- Elder Shellby: the opening (interact.js sessionIntro, introLines), three pages and a fourth box (S-008)
  'home.npc.shellby.intro.1': 'Oh! Little Pip, there you are. Last night the Great Tree sneezed. A big, sad, leafy sneeze... and its three Starseeds went flying!',
  'home.npc.shellby.intro.2': 'Three grumpy guardians scooped them up: Grumble Shroom in the Whispering Woods up north, Frostbun in the Frostcap Peaks to the east, and Captain Pinch on the Sunny Shores to the south.',
  'home.npc.shellby.intro.3': 'Without its Starseeds the Tree is wilting. Bring them home to this old pedestal, in any order you like. Off you sprout!',
  'home.npc.shellby.intro.4': 'The guardians are older than they look. Be gentle, and they\'ll be gentle back.',
  // ---- Elder Shellby: his Talk
  'home.npc.shellby.bloom.1': 'Look at her bloom... Thank you, Pip. You are the bravest little sprout on the whole isle.',
  'home.npc.shellby.bloom.2': 'Take your time and explore. The isle is yours to enjoy now.',
  'home.npc.shellby.rematch.all': 'You won a friendly rematch with every guardian! They say it was the most fun they have had in a hundred years.',
  'home.npc.shellby.rematch.nap': 'The guardians are napping in their arenas again. Wake one if you fancy a friendly rematch!',
  'home.npc.shellby.rematch.rollo': 'And Sir Rollo? Napping in his hall, down under the roots. Go back and wake him one day, dear. He would be so proud to roll again.',
  'home.npc.shellby.carried.1': 'Ooh, I can feel a Starseed humming in your pocket! Set it in a socket on the pedestal, dear. Just walk up and press {interact}.',
  'home.npc.shellby.placed.1': '{left} more to go! The Great Tree already looks a little perkier.',
  'home.npc.shellby.placed.2': 'Remember: Woods to the north, Peaks to the east, Shores to the south. Just follow the letters on your compass, dear.',
  'home.npc.shellby.start.1': 'The Woods are north, the Peaks are east past the river, and the Shores are south. The signpost at the edge of the plaza points the way, then follow the dirt paths and the little arrow posts.',
  'home.npc.shellby.start.2': 'Lost? Turn around until you see the Great Tree over the treetops, and walk toward it. It always brings you home, and your compass up top knows the way too.',
  'home.npc.shellby.start.3': 'If you get bonked, Miso sells potions. And if you ever get dizzy out there, you will wake up right here by the Tree. No harm done.',
  // ---- Elder Shellby: the myth instalments (story.md #shellby-instalments, S-008)
  'home.npc.shellby.inst.1': 'Do you know why she sneezes, dear? The old songs say she came down from the sky, long ago. Every hundred years she misses it, and she sneezes her light up toward the stars, like a letter. Still here, it says.',
  'home.npc.shellby.inst.2': 'The guardians aren\'t thieves, little sprout. They\'re catchers. They catch what flies so the sky doesn\'t keep it, and they hold it one night for a kind hand. I think they just got... attached.',
  'home.npc.shellby.inst.3': 'Last time she sneezed, someone very small carried her seeds home. Smaller than you, even. ...Well. Go on, then.',
  'home.npc.shellby.inst.3b': 'Last time she sneezed, someone very small carried her seeds home. Smaller than you, even. ...Well. Never mind me.',

  // ---- Mayor Ribbit: the bloom parade (ERRANDS 'ribbit')
  'home.npc.ribbit.parade.done.1': 'The parade lanterns will glow over Sprout Village for good. Mayor\'s orders!',
  'home.npc.ribbit.parade.done.2': 'RIBBIT! Still works. I have been croaking all day. The ducks are jealous.',
  'home.npc.ribbit.parade.finish.1': 'All four lanterns glowing! Best parade this isle has ever seen.',
  'home.npc.ribbit.parade.finish.2': 'And listen: RIBBIT! ...Did you hear that? My victory croak finally works!',
  'home.npc.ribbit.parade.finish.3': 'Here, gems from the town treasury. Thank you, Pip!',
  'home.npc.ribbit.parade.lead': 'Lead on, Pip! I am right behind you. Walk past a lantern and it lights up.',
  'home.npc.ribbit.parade.one': '{lit} of {total} lanterns lit! Just one more!',
  'home.npc.ribbit.parade.some': '{lit} of {total} lanterns lit! Lead on, Pip!',
  'home.npc.ribbit.parade.offer.1': 'A blooming Great Tree! This calls for a parade. You lead, I will hop behind.',
  'home.npc.ribbit.parade.offer.2': 'I hung four paper lanterns around the village. Walk past each one with me close behind, and it lights up!',
  'home.errand.ribbit.hint': 'One beside the walk up to the Great Tree\'s pedestal, one by the plaza signpost, one in front of Miso\'s shop and one at the village edge on the Meadow path.',
  // ---- Mayor Ribbit: before the bloom, by Starseeds found
  'home.npc.ribbit.n0.1': 'Ribbit! Welcome, welcome! Mayor Ribbit, at your service. Best lily pad in town, ask anyone.',
  'home.npc.ribbit.n0.2': 'Every corner of our isle has something tall to aim for. North, a giant purple mushroom pokes over the Whispering Woods.',
  'home.npc.ribbit.n0.3': 'East, over the river bridge, a frosty crystal twinkles on top of Frostcap Peaks. South, a striped lighthouse watches the Sunny Shores.',
  'home.npc.ribbit.n0.4': 'And west, a windmill turns over Bloom Meadow. No guardian there, just flowers and secrets. Lots of secrets. Croak.',
  'home.npc.ribbit.n1.1': 'One Starseed back already? I hereby declare a holiday! ...Right after the other two.',
  'home.npc.ribbit.n2.1': 'Two down! I have been practising my victory croak. RIBBIT! ...It needs work.',
  'home.npc.ribbit.n3.1': 'All three! Quick, put them on the pedestal! I want to see the Tree bloom before my nap.',

  // ---- Miso: her counter
  'home.npc.miso.hello': 'Mrrow~ Welcome to Miso\'s! Everything on the counter is shiny and nothing is refundable.',
  'home.npc.miso.hello.bloom': 'Mrrow~ The whole isle smells like blossoms now. Business is blooming too!',
  'home.npc.miso.plush.all': 'All three guardian plushies, sitting in a row on my counter! Grumpy, snippy, chilly... and so soft. Best customer on the isle, mrrow~',
  'home.npc.miso.plush.first': 'Psst... I stitched little plushies of the guardians you calmed down. Soft as a sunny nap, and only 80 gems each~',
  'home.npc.miso.plush.any': 'Psst... I stitched little plushies of everyone you calmed down. Soft as a sunny nap, every one of them~',   // (first, once one of them costs more than 80)
  'home.npc.miso.plush.more': 'Your plushies are keeping my counter company. I have another one ready if you want it~',
  'home.npc.miso.plush.kept': 'I keep your plushies right here on the counter, so the whole village can wave at them. Calm another guardian and I will stitch one more~',
  'home.npc.miso.plush.basket': 'The newest plushie is snug in the basket under my counter, little sprout, till your Nook has a shelf for plushies. Up here it is full of grumpy ones already~',   // until S-305's shelf
  // (the plushies of bosses beyond home: js/boss/<name>.js `plushie`)
  'home.npc.miso.plush.rollo.desc': 'Rolls off the shelf if you look away. Stitched by Miso.',
  'home.npc.miso.plush.rollo.got': 'A Sir Rollo plushie! He\'s curled up. He\'ll uncurl when he trusts you~',
  'home.npc.miso.thorn': 'That Shiny Sword cuts thornvine, you know. Those purple brambles out in the wilds are hiding something~',

  // ---- Clover
  'home.npc.clover.done.1': 'My rainbow shells are lined up on my windowsill. They glow pink when the sun goes down!',
  'home.npc.clover.done.2': 'Shell hunting is more fun with a friend. Thanks again, Pip!',
  'home.npc.clover.done.bloom': 'And now the Great Tree is blooming too. Best. Summer. Ever!',
  'home.npc.clover.done.rematch': 'You beat Captain Pinch AGAIN? He says it was a friendly match. He is already practising for the next one!',
  'home.npc.clover.finish.1': 'All five rainbow shells! They are even prettier up close.',
  'home.npc.clover.finish.2': 'I found these gems by my sandcastle. They are yours, Pip. Thank you!',
  'home.npc.clover.going.none': 'No rainbow shells yet? Look for a little sparkle on the sand!',
  'home.npc.clover.going.one': '{n} of {total} rainbow shells! Just one more!',
  'home.npc.clover.going.some': '{n} of {total} rainbow shells! Keep looking, Pip!',
  'home.errand.clover.hint': 'One by the striped lighthouse, one on each little islet, one outside Captain Pinch\'s cove and one beside the beach path.',
  'home.npc.clover.offer.1': 'You beat Captain Pinch?! I knew it! I bet he is only grumpy because his hat is too small.',
  'home.npc.clover.offer.2': 'The beach is so peaceful now. Want to collect shells with me?',
  'home.npc.clover.offer.3': 'After the last big storm, five rainbow shells washed up on the Shores. Could you find them for me?',
  'home.npc.clover.offer.4': 'One by the striped lighthouse, one on each little islet, one outside Captain Pinch\'s cove and one beside the beach path. They sparkle!',
  'home.npc.clover.tips.1': 'Going to the Sunny Shores? Follow this path south to the sea. Captain Pinch\'s cove is at its very end, just past the striped lighthouse on the beach, and he charges in a straight line like a runaway cart!',
  'home.npc.clover.tips.2': 'When a glowing stripe runs across the sand in front of him, that is where he will charge. Sidestep out of it, or {dash} sideways, and he bonks the arena wall. Dizzy crab, free hits!',
  'home.npc.clover.tips.3': 'Little crabs raise their claws before they charge. Step aside, then bonk them while they catch their breath. A big third swing knocks their claws right open!',

  // ---- Professor Hoot
  'home.npc.hoot.paper.1': 'Remarkable! Simply remarkable! I shall write a paper: "On the Gentle Defeat of Grumble Shroom", by Pip.',
  'home.npc.hoot.paper.2': 'And now a sequel: "Grumble Shroom, Once More, With Feeling". He asked me to mention he was only warming up. Hoo!',
  'home.npc.hoot.tips.1': 'Hoo-hoo! Professor Hoot, scholar of the Whispering Woods. Grumble Shroom lurks at the north end, under that giant purple mushroom.',
  'home.npc.hoot.tips.2': 'When he stomps, a glowing ring rolls outward along the ground. Do not run from it. HOP right over it with {jump}, or roll straight through with {dash}! Hoo!',
  'home.npc.hoot.tips.3': 'Mushrooms puff slow, wobbly spores. Swing with {attack} when one floats up to your nose and POP! Hoo-hoo.',
  'home.npc.hoot.star.1': 'Hoo. A star that moves. Stars do not move. I have written to myself about it.',

  // ---- Digby
  'home.npc.digby.hello': 'Oh! Did not see you there. Did not see much of anything, honestly. Digby\'s the name, digging\'s the game.',
  'home.npc.digby.rematch': 'Frostbun hopped by my tunnels to say you won your rematch fair and square. Then he sat on my roof for a while. Comfy, I suppose.',
  'home.npc.digby.frost': 'Frostbun loves to hop. When a pillar of light shoots up around you and something whistles overhead, LOOK UP! Then roll out of the glowing circle with {dash}, quick!',
  'home.npc.digby.hearts': 'Psst... my tunnels rumble near four heart-shaped treasures: a ring of tall sunflowers here in the Meadow, the little islet off the western beach, a nook behind the Peaks boulders, and a hidden glade in the Woods.',
  'home.npc.digby.heartsAll': 'You found all four heart treasures? My tunnels feel so empty now. In a good way!',
  'home.npc.digby.keepAll': 'You found what every tall thing on this isle was keeping? Thank you, Pip. Some of those have been waiting a long, long time for somebody.',
  'home.npc.digby.keep': 'Every tall thing on this isle keeps something tucked round its back. Digby\'s dug near all of them.',
  'home.npc.digby.chests': 'Little treasure chests like to hide where the paths cannot see them. Behind houses, behind boulders... I would look there. If I could see.',
  'home.npc.digby.bushes': 'Bushes hide gems sometimes. And sometimes they just hide more bushes.',

  // ---- the villagers' Act I memory lines (story.md #memory-lines, S-012)
  'home.npc.shellby.mem.1.1': 'You went to Frostbun first? Brave. I\'d have started with the one that doesn\'t sit on you.',
  'home.npc.shellby.mem.1.2': 'Grumble first! Good thinking. Get the grumpiest one out of the way, that\'s what I always say.',
  'home.npc.shellby.mem.1.3': 'Pinch first? He\'ll be proud. He likes being first. Don\'t tell the others.',
  'home.npc.shellby.mem.1.4': 'You\'re getting brown from all that sun, little sprout. It suits you.',
  'home.npc.ribbit.mem.1.1': 'Clover tells me you found all five rainbow shells. I\'m having a certificate made. On a leaf.',
  'home.npc.ribbit.mem.1.2': 'Hoot says you\'ve been poking round the backs of things. Very civic. Very nosy. I approve.',
  'home.npc.ribbit.mem.1.3': 'You calmed a guardian before lunch! I\'ve never calmed anything before lunch. Not even myself.',
  'home.npc.miso.mem.1.1': 'How\'s your plushie? Have you named it? You should name it. Not something silly~',
  'home.npc.miso.mem.1.2': 'That Shiny Sword suits you. Swish swish~ Still no refunds, though.',
  'home.npc.miso.mem.1.3': 'You\'re my best customer. You\'re also my only customer under a metre tall~',
  'home.npc.clover.mem.1.1': 'My shells glow every sunset now. Every single one. Because of you!',
  'home.npc.clover.mem.1.2': 'You beat Captain Pinch! Was his hat too small? Tell me his hat was too small.',
  'home.npc.clover.mem.1.3': 'You\'re an explorer now. Real explorers write things down. I\'ll lend you a pencil.',
  'home.npc.hoot.mem.1.1': 'My paper on your gentle defeat of Grumble Shroom has been very well received. By me.',
  'home.npc.hoot.mem.1.2': 'You\'ve found some of the old keepsakes! Each one\'s a footnote to history. I adore a footnote.',
  'home.npc.hoot.mem.1.3': 'I\'ve started a notebook just about you. It\'s mostly question marks. Good ones.',
  'home.npc.digby.mem.1.1': 'Found one of the round-the-back things, did you? Told you. Tall things keep secrets.',
  'home.npc.digby.mem.1.2': 'Frostbun sat on my roof again. Said you hop well. High praise, from a bun.',
  'home.npc.digby.mem.1.3': 'You walk like somebody with somewhere to be. I can hear it. Good for you.',

  // ---- Nell Pelliwick (S-068a; story.md #ch7): home again, and the Lantern shown to her
  'home.npc.nell.home.1': 'Pelliwick. Out past the reef longer than I meant. Pinch kept his lamp burning the whole time, bless his shell.',
  'home.npc.nell.home.2': 'The Dandelion\'s sound. Her lamp\'s not. Nobody sails the Wide Blue at night without a lamp, and the nights are getting darker out there.',
  'home.npc.nell.lantern.1': 'Now that\'s a lamp. Clip it on the mast and we\'ll see the reef from a mile off.',
  'home.npc.nell.lantern.2': 'I\'ll need a jetty, mind. The old one washed out before you were born. Ribbit\'s been \'about to build it\' for years.',

  // by the bollard of another land (S-081), at home while the jetty stands and chapter 8 is not done (S-068b), and after it (S-091)
  'home.npc.nell.away.1': 'I\'ll be here, first mate. Back... eventually. You, I mean. Not me.',   // S-081: in every land but home
  'home.tip.sailing': 'Nell hums. The Dandelion creaks happily.',                                     // on the sailing card
  'home.npc.nell.ready': 'Lamp\'s on the mast. She\'s ready when you are.',
  'home.npc.nell.ch8': 'Granny Wick waved at us from the jetty. Or swatted a fly. Hard to say with moths.',

  // ---- Nell's Jetty (S-068b; story.md #ch7): the note on her old mooring post before and after the Lantern, Mayor Ribbit's call and his speech
  'home.jetty.post.1': 'Nell\'s mooring. A note: \'Back... eventually. No sailing without a lamp. — N.\'',
  'home.jetty.post.2': 'Nell\'s mooring. A new note: \'Lamp: found. Jetty: Ribbit. — N.\'',
  'home.npc.ribbit.jetty.1': 'Ah, Pip! Nell says we need a jetty. I have been about to build it for years. To the beach below the lighthouse! There will be a speech.',
  'home.npc.ribbit.jetty.wait': 'All is ready, Pip! Come right up to the old posts and I shall begin. As soon as nothing is snapping at you, that is. It puts me off my words.',
  'home.scene.jetty.01': 'Citizens! Ducks! Small frog in the well, if you can hear me! Ahem.',
  'home.scene.jetty.02': 'Today, on behalf of the town treasury, the town, and the treasury...',
  'home.scene.jetty.03': 'I hereby declare this jetty... jettied. RIBBIT!',
  'home.scene.jetty.04': 'It\'s a jetty, Mayor. ...It\'s a good jetty. Hop aboard, Pip.',

  // ---- the village on the Glowbud Lantern (S-068a; story.md #act-II-reactions, the ch7 column)
  'home.npc.shellby.ch7': 'A spark of her, in a bud. I saw one of those once. ...A long time ago, dear.',
  'home.npc.ribbit.ch7': 'A lantern from the Tree herself! I shall have it added to the town crest. We have a town crest now.',
  'home.npc.miso.ch7': 'That Lantern\'s not for sale, is it? ...Pity. I\'d have given you a fair price~',
  'home.npc.clover.ch7': 'You went UNDER the Tree? Was it dark? Were there bugs? Was one of them huge? I knew it!',
  'home.npc.hoot.ch7': 'A glowbud! Notoriously rare. I have written about them extensively. I have never seen one.',
  'home.npc.digby.ch7': 'A lantern? I\'ll take your word it\'s bright. Smells nice, though. Like her blossom.',
  'home.npc.shellby.ch8': 'Granny Wick! Is she still... well, of course she is. Moths are stubborn. Give her my best.',   // S-091
  'home.npc.ribbit.ch8': 'A whole other isle! With moths! I hereby declare them our friends. Pending paperwork.',
  'home.npc.miso.ch8': 'Duskwick? My brother sails those waters. If you see a boat covered in junk, don\'t buy anything~',
  'home.npc.clover.ch8': 'A whole new isle! Can you draw me a map? A little one? On anything?',
  'home.npc.hoot.ch8': 'Moth folk! Lamplighters! My paper on them was thought to be fiction. By me, mostly.',
  'home.npc.digby.ch8': 'Moths, is it? Soft things. I bumped into one once. Very polite about it.',

  // ---- Pip's Nook (S-056a)
  'home.nook.bed': 'Not sleepy. Too much to do.',
  'home.nook.hollow': 'Shut tight, and so dark behind it. You will want a light first.',   // the Keepsake Hollow's door, until lanternGot
  'home.nook.plaque.home': 'Something kept awake, something carried up, something written down, something planted. That is how a home is kept.',   // Starseed Isle's fifth line (S-056b)

  // chapter 7 in the Nook (S-067; story.md #ch7, js/content/scenes/under_roots.js): Wenna as he first comes in, and what the shelves say once he is back from the bottom
  'home.scene.ch7nook.01': 'Your room\'s grown, little sprout. I had more space than I knew.',
  'home.scene.ch7nook.02': 'There\'s a stair at the back. Mind the steps. I never did get round to steps.',
  'home.toast.keepsakes': '✿ Your keepsakes found a home in the Nook',
  'home.toast.keepsakes.none': '✿ The Nook has shelves for every keepsake you find',   // (for a Pip who has found none yet)

  // ---- Wenna, the Great Tree awake (S-065; story.md #wenna-lines, js/content/wenna.js): her lines at the pedestal
  'home.wenna.w1': 'Hello again, little Pip. I\'m still awake. I keep checking.',
  'home.wenna.w2': 'The door\'s on my north side. I hope it isn\'t too creaky. I\'ve never had a door before.',
  'home.wenna.w3': 'I can feel every footstep on the isle. Yours are the quick little ones.',
  'home.wenna.w4': 'Your room is in my roots, you know. You moved in when you were this high. You used to kick in your sleep.',
  'home.wenna.w5': 'How does the Lantern feel? Warm? Good. It\'s supposed to feel like a hand on your shoulder.',
  'home.wenna.w6': 'Nell\'s boat creaks when she\'s happy. Listen next time you sail. Boats talk too, a bit.',
  'home.wenna.w7': 'There\'s an isle past the lighthouse with a stone tower. Someone old lives there. Someone who remembers me.',
  'home.wenna.w8': 'Don\'t be frightened of the dark beacons. They\'re not broken. They\'re only empty.',
  'home.wenna.w9': 'Granny Wick! She was a little girl the last time I was properly awake. She used to wave at me from the tower.',
  'home.wenna.w10': 'The Lamplighters drew that chart. They drew me on it too, see? The tree in the middle. Not bad, for moths.',
  'home.wenna.w11': 'Something went up past the tower, you said? Up. Hm. Up is a long way.',
  'home.wenna.w12': 'Three isles, three lights. Go in any order you like. I\'d start with the one that sounds nicest.',
  'home.wenna.night': 'Oh. Is it morning? ...No. Hello anyway.',   // before the line, at a night's first Talk
  'home.wenna.tree': 'The Great Tree',   // her name plate, until she is named
  'home.wenna.name': 'Wenna',
  'home.wenna.prompt': 'the Great Tree',   // 'Talk · the Great Tree', the whole game (charter.md #name-use)
  'home.hint.wenna.open': 'My roots reach a long way, little sprout.',   // Ask the Tree in her voice (js/hints.js)

  // ---- Hoot's vistas (S-076): their names (the prompt, the Board), his captions (at most 100 characters), and his notes
  'home.vista.v1': 'The Isle from the Bridge',
  'home.vista.v1.caption': 'The village from the bridge. The Tree is the large green thing. I am fairly sure.',
  'home.vista.v2': 'The Lighthouse from Islet 1',
  'home.vista.v2.caption': 'The lighthouse from the islet. Stripes: many. Crabs: one, waving.',
  'home.vista.v3': 'Where the River Starts',
  'home.vista.v3.caption': 'Where the river starts. It is very small here. Rivers, like owls, start small.',
  'home.vista.v4': 'From Wenna\'s Crown',   // (its post: S-248)
  'home.vista.v4.caption': 'From the Crown. Everything is tiny and I am, for once, tall.',
  'home.hoot.board.none': 'A view! Sketch it, Pip, and I\'ll pin it up. I\'ll add the wrong caption myself.',   // on his Board before the first sketch, and with all thirty up
  'home.hoot.board.all': 'Thirty views. The whole Wide Blue on one board. I have run out of pins. I have used a fork.',
  'home.hoot.sketch.10': 'Ten sketches! I have started a second sketchbook. It is mostly owls.',
  'home.hoot.sketch.20': 'Twenty! My board is full of places I have never been. I have been to none of them.',
  'home.hoot.sketch.30': 'Thirty. Every view in the Wide Blue. I shall frame them. And then I shall frame the frames.',

  // ---- Pinch's Lighthouse inside (S-075b)
  'home.lh.hammock.name': 'Hammock',
  'home.lh.hammock': 'A hammock with a crab-shaped dent in it. Pinch naps here between shifts.',
  // Puddle's Grotto (S-077): the rest of its words are the side story's (side-home.js)
  'home.grotto.box.name': 'Puddle\'s treasure box',
  'home.grotto.box': 'Puddle\'s treasures: one shiny pebble, a beetle wing, and a very small spoon.',
  'home.lh.ship.name': 'Ship in a bottle',
  'home.lh.ship': 'A tiny ship in a bottle. The ship has a tiny crab on it. Of course it does.',

  // ---- the panels in the fairy rings' stumps (S-073), shut and with no light near
  'home.hollow.name': 'Spiral panel',
  'home.hollow.shut': 'A spiral, carved deep in the bark. The little mushrooms all lean in, as if they were waiting for some lantern light.',

  // ---- Under the Roots, the first dungeon (S-059)
  'home.ur.sign.1': 'Lanterns by the Lamplighters. If one goes out, please light it again.',

  // ---- I.6 Wenna Wakes (S-066; story.md #I.6, js/content/scenes/home.js) and what it changes
  'home.scene.i6.01': '...Pip. Little Pip. I can see you.',
  'home.scene.i6.02': 'Thank you for bringing my light home. I was so tired I had forgotten how to wake up.',
  'home.scene.i6.03': 'Oh. Pip, look. Out there, on the water.',
  'home.scene.i6.04': 'Hello, Wenna, dear. It\'s been a long time.',
  'home.scene.i6.05': 'Shellby? Oh, look at you. You got old.',
  'home.scene.i6.06': 'That\'s what happens, dear. Some of us can\'t sneeze it off.',
  'home.scene.i6.07': 'Someone is putting out the lights. I don\'t know who. Will you find out for me?',
  'home.scene.i6.08': 'There. A door in my roots, on the north side. It goes down to your room, little Pip, and further than that. Come and see.',
  'home.toast.nellHome': '✿ Nell is home! The lighthouse brought her in.',
  'home.door.nell.back': 'A note on the door: \'Back! ...Told you. — N.\'',   // the second cottage's (DOOR_LINES[1]) from nellHome on

  // ---- the Catchers' handovers (story.md #I.2-I.4, S-005): their three lines, said by the scenes in
  // js/content/scenes/home.js (S-034; js/data.js HANDOVER stays as the word-for-word reference)
  'home.handover.woods.1': 'Hmph. Fine. FINE. Take it.',
  'home.handover.woods.2': 'The little ones were scared of the dark, you know. Since she went droopy, the woods stopped glowing. That seed lit them right up.',
  'home.handover.woods.3': 'Bring it home. Tell her Grumble kept it warm.',
  'home.handover.peaks.1': 'Brrr-rrr... no. Mine.',
  'home.handover.peaks.2': 'It was shivering when it landed. Seeds catch cold. Everyone knows that. I hugged it all night.',
  'home.handover.peaks.3': 'You will keep it warm? Promise? ...Hop to it, then.',
  'home.handover.shores.1': 'Belay that! ...Aye, aye. Ye\'ve a kind hand, I\'ll give ye that.',
  'home.handover.shores.2': 'My lamp went dark the night she wilted, and Nell Pelliwick\'s boat is still out past the reef. A skipper doesn\'t let a lamp go out with a boat at sea.',
  'home.handover.shores.3': 'Take it to the Tree. She\'ll want a light to come home by.',
  // Sir Rollo (S-061a; js/boss/rollo.js): his handover, what he says after it, his sulk, and the hints of his fight
  'home.handover.rollo.1': 'Oh. Ohh. Am I upside down? I\'m upside down.',
  'home.handover.rollo.2': 'Forty years I\'ve rolled these tunnels flat. Nobody told me to stop, so I didn\'t.',
  'home.handover.rollo.3': 'You\'re telling me to stop? Oh, thank goodness. My knees. All fourteen of them.',
  'home.npc.rollo.after.1': 'Forty years of rolling, and all anybody had to say was \'stop\'. ...Nobody did, you know. Not once.',
  'home.npc.rollo.after.2': 'I\'m rolling Digby\'s tunnels now. He asked nicely. Nobody\'s ever asked nicely.',   // from jettyOpen (S-067)
  'home.rollo.sulk': 'No. Not coming out.',
  'home.rollo.unsulk': 'Very well. Rolling on.',
  'home.rollo.hint.armour': 'His armour turns the sword aside. Wait until he lies dizzy, then {attack}!',
  'home.rollo.hint.roll': 'He rolls along the glowing stripe until he bonks a wall. Step aside, then {attack} while he is dizzy!',
  'home.rollo.hint.pebbles': 'Pebbles fall into the glowing circles: step out of them!',
  'home.rollo.hint.sulk': 'He has curled up. {attack} sends him rolling along the arrow: knock him into one of the glowing round plates!',
  'home.rollo.hint.plate': 'Stuck and very dizzy! Every hit counts now.',
  // ---- what a sitting Catcher says to Talk until the bloom (interact.js talkCatcher; js/data.js CATCHER_TALK)
  'home.catcher.woods.placed': 'Look. They glow on their own again. I am still grumpy. On principle.',
  'home.catcher.woods.before.1': 'Still here. Don\'t make a thing of it.',
  'home.catcher.woods.before.2': 'The little ones keep asking where the glow went. I told them a kind hand has it. Hmph.',
  'home.catcher.peaks.placed': 'Can feel the spring from up here. Warrrm. Good seed.',
  'home.catcher.peaks.before.1': 'Mmm. Sleepy now.',
  'home.catcher.peaks.before.2': 'You are keeping it warm? Good. Good little bun.',
  'home.frostbun.sled.1': 'Tray. Hill. Down. ...That\'s all of it.',   // S-158a (side-content.md#act-sledding), from his nap
  'home.frostbun.sled.2': 'Fast. Faster than me. Brrr-rrr... proud.',
  'home.catcher.shores.placed': 'The lamp\'s burnin\' by day an\' all now. Won\'t stop till Nell\'s home, an\' neither will I.',
  'home.catcher.shores.before.1': 'I\'m restin\' me claws, is all. Ye go on.',
  'home.catcher.shores.before.2': 'Keep an eye on the sea for me, would ye? Look for a little lantern.',
};
