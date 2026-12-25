// The flag registry (S-025; docs/roadmap/bible/systems.md#flags, story.md#flags). Pure: no Three.js, DOM or storage.
// One entry per exact key (`key`) or per family (`pattern`, where each `*` stands for one `:`-free part of a FLAG_KEY,
// so `gate:*:*` matches `gate:home:thorn-woods`). The content lint (tests/content.test.js) fails on any condition,
// effect, code write or fixture flag that matches no entry; js/cond.js reads `rewritable` and a toggle's `absent`.
//  kind: story (true, set once) · family (a namespaced key set once) · seen (a once-line shown) · counter (a number
//        that only increases) · toggle (0/1) · choice (a number picked once) · debug (G.debug only)
//  rewritable: the value may change after it is first set (systems.md: track, mapMarker.*, the tides)
//  absent: a toggle's value while unset (a number, or (S) → number)
//  debug: true for a family only debug code and the in-page tests write (test:*); like kind 'debug', the content lint
//        forbids it in content tables
import { FLAG_KEY } from '../save.js';

const story = (key, setBy, doc, more) => ({ key, kind: 'story', setBy, doc, ...more });
const n = (k, a, b) => Array.from({ length: b - a + 1 }, (_, i) => k + (a + i));

export const FLAGS = [
  // ---- story milestones (systems.md#flags, story.md#flags), Act I first
  story('bloom', 'I.5, S-006', 'the bloom played; mirrors the v6 field S.ending (the v7 migration sets it for bloomed saves)'),
  story('bloomDusk', 'I.6, S-066 (js/story-home.js)', 'the first dusk after the bloom has come: I.6 may start'),
  story('wennaAwake', 'I.6, S-066', 'Wenna speaks; root door and Nook open; Ask the Tree uses her voice'),
  story('nellHome', 'I.6, S-066', 'Nell is home; the lighthouse lamp returns to night-only'),
  story('lanternGot', 'ch7', 'the Glowbud Lantern is owned (mirrors item:lantern)'),
  story('rolloCalm', 'handover-rollo, S-061a', 'Sir Rollo calmed (ch7)'),
  story('jettyOpen', 'ch7 S-068b', 'Nell\'s Jetty prop and the Sail prompt'),
  story('ch7', 'ch7 S-068b', 'the Interlude is over (mq-ch7 done); Duskwick is on the chart'),
  story('towerKnocked', 'ch8, S-090', 'Pip knocked on the Lamplighters\' Tower\'s locked door'),
  story('thiefSeen', 'ch8, S-090', 'the Lamp Thief glimpse played'),
  story('cc.lampRound', 'ch8-lampround, S-091b', 'Wickhaven\'s eight stilt lamps burn, its moths are awake and Granny Wick\'s door is open'),
  story('ch8', 'ch8 quest done', 'the three isles are on the chart'),
  ...['pinewhistle', 'archwater', 'threemills'].map((l) => story('beacon:' + l, 'ch9-11 kindle', 'that isle\'s beacon relit; the value is its order 1-3')),
  story('beacon:duskwick', 'ch12', 'the Tower\'s great lamp kindled (value 4)'),
  story('moteNamed', 'II.M, S-128', 'the Lamp Thief named himself'),
  story('towerOpen', 'the third isle beacon, S-148', 'the Tower door unlocks'),
  story('firstlightTaken', 'ch12', 'Mote took the Firstlight'),
  story('act2done', 'ch12 end', 'End of Act Two; the Ladder hangs in the NE sky; Rootdeep open'),
  story('sneeze2', 'ch12 home beat', 'the small sneeze played at home'),
  story('ch13', 'ch13', 'Wenna asked Pip to go down (story) / Lumbra calmed and memories 1-3 seen (systems)'),
  story('lumbraCalm', 'ch13', 'Lumbra calmed'),
  story('stoneSites', 'ch13 end', 'the roots showed the three stone sites'),
  story('ch14', 'ch14', 'Past the Reef: the Glassway is open; Kettle and Saltglass buoys open'),
  ...['bell', 'kettle', 'saltglass'].map((s) => story('stone:' + s, 'ch15-17 Cairn', 'that Stair Stone set; the value is its order 1-3')),
  story('ch18', 'ch18', 'Pip reached Driftholm'),
  story('act3done', 'ch18 end', 'End of Act Three; the Starmeadow open'),
  story('ch19', 'ch19', 'the Ladder dungeon open'),
  ...['duskwick', 'pinewhistle', 'archwater', 'threemills'].map((l) => story('freed:' + l, 'ch20', 'that borrowed light streamed home')),
  story('ch20', 'ch20 end', 'Pip reached the Crown'),
  story('mainEnding', 'ch21', 'the eighth crown lantern; post-game open'),
  story('epilogueTalk', 'ch21 epilogue', 'Wenna told Pip what is left'),
  story('ch22Invite', 'ch22', 'Shellby asked Pip to sit at dusk'),
  story('trueEnding', 'ch22', 'the 13th letter is thrown'),
  // memory n watched: mem:<n> (story.md#flags; S-031 renamed systems.md's memory:<n> row, steps/M21-M23.md R3)
  ...n('mem:', 1, 12).map((k) => story(k, 'memory knots', 'that memory was watched')),
  // Shellby's myth instalments (S-008; js/data.js INSTALMENTS)
  ...n('inst:', 1, 3).map((key) => ({ key, kind: 'family', setBy: 'Shellby, S-008', doc: 'myth instalment heard' })),

  // ---- families (each key set once, never cleared)
  { pattern: 'calm:*', kind: 'choice', setBy: 'I.2-I.4 handover, S-005', doc: 'that Catcher was calmed; the value is its order 1-3' },
  { pattern: 'handover:*', kind: 'family', setBy: 'I.2-I.4 handover, S-005', doc: 'the handover scene played (first win only)' },
  { pattern: 'handover:*:*', kind: 'family', setBy: 'a boss def\'s handover scene, S-045', doc: 'a realm boss\'s handover played (first win only; key <realm>:<boss>)' },
  { pattern: 'nap:*', kind: 'family', setBy: 'leaving its realm after its handover, S-045 (data.js rematch.napOnLeave)', doc: 'that boss naps at its after spot and can be woken for a rematch' },
  { pattern: 'nap:*:*', kind: 'family', setBy: 'leaving its realm after its handover, S-045 (data.js rematch.napOnLeave)', doc: 'that realm boss naps at its after spot and can be woken for a rematch (key <realm>:<boss>)' },
  { pattern: 'met:*', kind: 'family', setBy: 'the first Talk', doc: 'the first Talk with that NPC ended' },
  { pattern: 'seen:*', kind: 'seen', setBy: 'dialogue once', doc: 'a once-line was shown (seen:hoot.star, S-011b); a line of Wenna\'s was heard (seen:wenna.w<n>, S-065); a chapter\'s banner has stood its time (seen:banner.<quest>, S-067); a note of Mote\'s was read (seen:mote-note-<n>, S-090b, js/content/mote-notes.js)' },
  { pattern: 'trace:hollow:*', kind: 'seen', setBy: 'reading the note in that land\'s Deep Hollow, S-093b (js/content/mote-notes.js)', doc: 'that note is in the Field Notes' },
  { pattern: 'scene:*', kind: 'family', setBy: 'scenes', doc: 'a scene finished the first time' },
  { pattern: 'gate:*:*', kind: 'family', setBy: 'gate objects, S-013', doc: 'a gate object opened for good (js/gates.js gateFlag)' },
  { pattern: 'bells:*', kind: 'family', setBy: 'bell targets', doc: 'all bell targets of a land rung' },
  { pattern: 'visit:*', kind: 'family', setBy: 'beacons', doc: 'that land\'s islander visits the plaza' },
  { pattern: 'works:*', kind: 'family', setBy: 'Village Works', doc: 'a Village Works project is funded' },
  { pattern: 'beat:*', kind: 'family', setBy: 'count beats', doc: 'a count beat played (beacon1, stone1-3)' },
  { pattern: 'ladder:*', kind: 'family', setBy: 'ch20', doc: 'that land\'s light freed on the Ladder of Lights' },
  { pattern: 'mem:*:*', kind: 'family', setBy: 'memory lines, S-012', doc: 'that villager\'s memory line for that act was shown' },
  { pattern: 'stoneHeld:*', kind: 'family', setBy: 'ch15-17 Warden', doc: 'Pip carries that Stair Stone (story.md: cleared when set)', rewritable: true },
  // activity tiers (S-158a; js/content/activities.js): each paid once
  ...n('act.sled.t', 1, 3).map((key) => ({ key, kind: 'family', setBy: 'Sledding with Frostbun, S-158a', doc: 'that Sledding tier was earned and paid' })),
  // the pages of Hoot's Sketchbook (S-076; js/content/vistas.js)
  ...n('vista:ch', 1, 3).map((key) => ({ key, kind: 'family', setBy: 'sketching a vista, S-076', doc: 'that page of Hoot\'s Sketchbook is open: 10, 20 and 30 sketches' })),
  // side stories: ss<NN>.<name> (side-content.md#data-shape)
  { key: 'ss07.peeked', kind: 'family', setBy: 'the first Peek into the well with the Lantern, S-077 (js/interact.js)', doc: 'the bucket rope hangs in the well: Puddle\'s Grotto is open' },
  { key: 'ss07.lamps', kind: 'counter', setBy: 'Kindle in Puddle\'s Grotto, S-077 (js/dungeon-mod.js litFlag)', doc: 'its lanterns lit, 0-4' },
  { key: 'ss07.done', kind: 'family', setBy: 'giving Puddle his lily pad, S-077', doc: 'side story 7 is done: light in the grotto and in the well' },
  // Wickhaven (S-091b, js/lamps-mod.js)
  ...n('cc.lamp', 1, 8).map((key) => ({ key, kind: 'family', setBy: 'Kindle on that stilt lamp, S-091b', doc: 'that lamp burns, for good' })),
  { key: 'cc.lamps', kind: 'counter', setBy: 'Kindle on a stilt lamp, S-091b', doc: 'how many of them burn, 0-8' },
  // knot:<n> is not stored (systems.md#flags): its count condition is the knot

  // ---- counters, toggles and choices
  { key: 'clock.day', kind: 'counter', setBy: 'the running clock, S-011b', doc: 'days passed (+1 at each 05:00; js/sky-home.js DAY_FLAG)' },
  { key: 'starCount', kind: 'counter', setBy: 'Hoot', doc: 'Hoot\'s star-count lines told, 0-12' },
  { key: 'wennaLine', kind: 'counter', setBy: 'Wenna, S-065', doc: 'Talks with Wenna at the pedestal, 0 up: the turn her heard lines take (js/content/wenna.js)' },
  { key: 'crownShow', kind: 'counter', setBy: 'crown lantern beats', doc: 'the crown count last shown on arrival at home, 0-8' },
  { key: 'tide:archwater', kind: 'toggle', setBy: 'Tide Bell', doc: '0 low, 1 high', rewritable: true, absent: (S) => (S && S.flags && S.flags['beacon:archwater'] ? 1 : 0) },
  { key: 'tide:glassway', kind: 'toggle', setBy: 'Tide Bell', doc: '0 low, 1 high', rewritable: true, absent: 1 },
  { key: 'tide:home', kind: 'toggle', setBy: 'Tide Bell', doc: '0 low, 1 high', rewritable: true, absent: 1 },
  { key: 'track', kind: 'choice', setBy: 'the journal', doc: 'the pinned quest\'s n; 0 = none', rewritable: true },
  { key: 'equip', kind: 'choice', setBy: 'js/items.js equip, S-035a', doc: 'the equipped tool\'s number 1-10 (items.js TOOL_ORDER); unset = none', rewritable: true },
  { key: 'act.sled.best', kind: 'choice', setBy: 'js/sled/sled.js, S-158a', doc: 'Pip\'s best time down the sled run (ms); only a faster one replaces it', rewritable: true },
  { key: 'act.sled.told', kind: 'counter', setBy: 'js/sled/sled.js, S-158a', doc: 'Sledding tiers whose beats (the plaque held up, Frostbun\'s word) have been shown, 0-3' },
  { pattern: 'wake:*', kind: 'choice', setBy: 'sitting on a bench, S-080 (js/travel-mod.js)', doc: 'the number of the bench Pip last sat on in that land (never home): where he wakes when he gets dizzy there', rewritable: true },
  { key: 'planting', kind: 'choice', setBy: 'ss-53', doc: 'where Wenna\'s new seed was planted, 1-4' },
  // the three phrases of the 13th letter: story.md spells it letter:<n>, systems.md letter.<n>. steps/M30-M33.md R2
  // settles it for systems' letter.<n>; the step that ships the letter drops letter:<n>
  ...[...n('letter:', 1, 3), ...n('letter.', 1, 3)].map((key) => ({ key, kind: 'choice', setBy: 'ch22', doc: 'a phrase of the 13th letter' })),
  { key: 'mapMarker.x', kind: 'choice', setBy: 'the map', doc: 'the dropped map marker (m)', rewritable: true },
  { key: 'mapMarker.z', kind: 'choice', setBy: 'the map', doc: 'the dropped map marker (m)', rewritable: true },
  { pattern: 'debug:*', kind: 'debug', setBy: 'G.debug', doc: 'debug-only state; never read by content', rewritable: true },
  { pattern: 'test:*', kind: 'seen', debug: true, setBy: 'in-page tests (js/debug/tests/story.js, S-032b)', doc: 'a flag a test entry keys on; never in content' },
];

const SEG = '[A-Za-z0-9_.-]+';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const BY_KEY = new Map(FLAGS.filter((f) => f.key).map((f) => [f.key, f]));
const PATTERNS = FLAGS.filter((f) => f.pattern).map((f) => [new RegExp('^' + f.pattern.split('*').map(esc).join(SEG) + '$'), f]);

/** the FLAGS entry for this key (an exact key wins over a family) → the entry, or null (also for a key that is not a
 *  save FLAG_KEY, such as one longer than 48 characters) */
export function matchFlag(key) {
  if (typeof key !== 'string' || !FLAG_KEY.test(key)) return null;   // a key the save would drop (js/save.js normalize)
  if (BY_KEY.has(key)) return BY_KEY.get(key);
  for (const [re, f] of PATTERNS) if (re.test(key)) return f;
  return null;
}
