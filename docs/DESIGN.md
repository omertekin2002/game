# Starseed Isle — game design

A cute, cosy open-world action adventure for the browser, played in first person, with an over-the-shoulder
third-person view one key away. Everything (setting, characters, names, art) is original. The numbers below are the ones
in the code; `docs/ARCHITECTURE.md` says where each lives, and the detail files in `docs/wp/` say how they were tuned.

## 1. Pitch

The Great Tree at the heart of Starseed Isle has lost its three Starseeds. Three grumpy guardians are hoarding them in
three corners of the island. Pip, a tiny kid in a leaf-green, fox-eared hood with a little steel sword, sets off to bring them
home. Any order, anywhere: the whole island is open from the first second. Return a Starseed to the pedestal by the
Great Tree; with all three home, the tree blooms, and Act One ends. At the next dusk the Great Tree wakes and asks Pip to find out who is putting out the
lights across the water, which is where the longer story begins (§9b). Free roaming goes on all the while.

Tone: kind and gentle. Enemies "poof", Pip gets "dizzy", nobody is hurt for real. Regular enemies are easy on purpose;
the three bosses ask for some respect without being hard.

The game is growing into an 80-120 hour storied open world, built step by step from docs/roadmap/INDEX.md. The tone
charter in docs/roadmap/bible/charter.md#tone binds every addition.

## 2. Look

A toy-like storybook diorama seen from a 1 m tall hero's eye: chunky rounded low-poly shapes, soft toon shading, bold
dark-brown ink outlines, a warm pastel palette, painted skies and clouds, light fog that tints the distance, and a gentle
day / night cycle. The world is dressed for eye level: houses with lit windows and room cards, readable signs, a
landmark above the trees in every region, grass and flowers as painted cards around your feet, fine grain, pebbles and a
twinkle of sparkle on the ground within a few metres. Feedback is juicy but soft: hit-stop, small camera punches, dust,
sparkles, bouncy UI.

## 3. The two views

**First person (the default).** The camera is Pip's eye, 0.88 m above his feet. Field of view 100° horizontal at 16:9
(≈ 67.7° vertical), adjustable 80–115°; wider and narrower screens keep the horizontal angle (Hor+), and a narrow screen
keeps at least 70° horizontal up to a 100° vertical cap. Pitch ±85°. Mouse look is raw: 0.0022 rad per count at
sensitivity 1, no smoothing, applied before the simulation steps (no added latency). Pip's hands and sword are drawn in
their own pass (a 54° vertical camera) at the lower right; the blade crosses the crosshair in the very frame the sword
hits. Look down past −35° and his boots fade into view.

FP camera feel: a head bob of ≈ 2.3 cm peak to peak at a full stride, a slight roll into strafes (0.8°), a landing dip on
a spring (≈ 7 cm after a full jump), a dip, lean and +8° FOV kick on a roll, +4° FOV while sprinting, a short directional
flinch when hurt, one small punch per sword hit, and a trauma shake that is rotation only (at most 2.2° / 1.6° / 2.4°
pitch / yaw / roll). The FOV narrows a little in dialogue (−6°), item-get (−8°) and the boss intro (−10°) and opens +3°
in a boss fight. On uneven ground the eye height is smoothed; left / right and forward never are, so the aim stays
rigid. None of these effects move the aim.

**Third person.** The camera sits level with Pip, over his right shoulder: pivot 1.12 m above his feet, shoulder offset
0.80 m, boom 2.6 m (mouse wheel 1.8–4.5 m), default pitch −4°, field of view 90° horizontal (≈ 58.7° vertical),
adjustable 75–100°, pitch −55° … +50°. Pip fills about a third of the screen height on desktop and landscape phones
(about a fifth in portrait) and stands left of the crosshair, which the sword and interaction aim through. X swaps the
shoulder (Settings also offer centred). The camera is a spring arm: it slides round trunks and posts, rides over low
rocks and fences, stays out of tree crowns and inside a sealed boss arena, comes in until it can see Pip, and drops a
little on a short arm so his feet stay on screen. When it closes in, Pip dithers out (below 0.9 m of arm) and hides
(below 0.45 m); his shadow stays. A tree right beside or behind the camera dissolves its canopy and keeps its trunk;
the tree Pip walks up to or looks up at, and a palm's high fronds, stay whole. While
exploring, Pip turns to run where you push; a swing snaps him to the crosshair; locked on, he faces the target and
strafes.

**Switching.** V (pad RB, touch View) switches at any time, also in dialogue: the camera glides between eye and shoulder
in 0.35 s with the same orientation, and the FOV blends. The view is a setting, not part of the save. Phones held upright
start in third person (with a one-time tip to turn sideways for first person); everything else starts in first person.

## 4. Moving

| Move | Feel |
|---|---|
| Run | 4.4 m/s; in first person strafing is × 0.95 and backpedalling × 0.80; wading × 0.62. Acceleration 38 m/s², braking 30 m/s² |
| Roll | Shift / K (pad B, touch Roll): 0.2 s burst with i-frames (invulnerability frames), 0.55 s cooldown. No direction held in first person = a backstep |
| Sprint | keep holding the roll button after the roll: 5.8 m/s within ±50° of the look; ends on release, a sharp turn, wading or a swing. Pad L3 toggles it |
| Hop | Space (pad A, touch Hop): apex 0.85 m, a tap hops lower, 0.10 s coyote time after a ledge, a press up to 0.12 s early is buffered; air control 14 m/s² up to 6.2 m/s |
| Standing on things | stumps, rocks up to 0.75 m and bridge decks; never pots, chests or the pedestal. Jumping never reaches anywhere walking can't, there is no fall damage, and steep cliffs and deep water stop you |

## 5. Controls

Every on-screen text shows the keys of the device you used last.

| Action | Keyboard + mouse | Gamepad | Touch |
|---|---|---|---|
| Look | mouse (or the arrow keys with "Arrow keys look around") | right stick | drag anywhere outside the stick and buttons |
| Move | W A S D / arrow keys | left stick | floating stick, left side (right side when left-handed) |
| Swing (A → B → C chain) | left button / J | X / RT | Swing |
| Hop | Space | A | Hop |
| Roll, hold to sprint | Shift / K | B (L3 toggles sprint) | Roll |
| Talk, read, open | E / F / Enter | Y | Use (shows the verb) or a quick tap |
| Lock-on | Q / middle button toggle, hold right button | R3 toggle, hold LT | Lock (shown near enemies) |
| Potion | R | LB / D-pad ↓ | Potion |
| First ↔ third person | V | RB | View |
| Shoulder swap · camera distance (third person) | X · mouse wheel | D-pad ← → | — |
| Map | M / Tab | Back | Map |
| The map card's tabs (§10) | Q World, E back, R / V | LB / RB | tap |
| Tool | T | D-pad ↑ | Tool (once a tool is equipped) |
| Hoot's Field Notes (§9.1) | L | Back, then RB (the map card's Field Notes tab) | Notes |
| Pause | Esc / P | Start | Pause |
| Menus | ↑↓ choose, ←→ change, Enter / E / Space confirm, Esc back | stick / D-pad, A confirm, B back, LB / RB tabs | tap |
| Dialogue | left button, E / F / Enter, Space advance | A, X or Y advance | tap anywhere |

Pointer lock captures the mouse for play, dialogue and cutscenes and releases it for menus, the shop, the map and the
title. Losing it in free play opens the pause menu; during dialogue or a cutscene a "Click to play" veil (touch: "Tap to
play") asks for a click instead. Without pointer lock, hold the right button and drag to look. On touch the controls
hide in dialogue, menus and cinematics.

## 6. Combat

- **The sword chain.** A forehand (right → left), B backhand (left → right), C overhead chop. A and B take 0.30 s, C
  0.40 s; press again during a swing to chain. Damage: starter sword 1 per A / B, 2 for C; Shiny Sword 2 / 3. (The
  starter is a plain steel blade since 2026-11; balance notes and `CFG.reachWood` still call it the wooden sword.) C
  knocks harder and breaks a crab's guard. You keep moving at 55 % while swinging, with a short lunge. No block or parry.
- **What a swing hits.** A 3D volume from the eye: A / B sweep ±55° across the aim, C chops ±35° from high above the
  crosshair to well below it. Reach 1.6 m (Shiny Sword 2.0 m) to the target's edge. A walking critter on a ledge above or
  below you is out of reach; one right against you is hit in any direction. Swing assist ("magnetism") bends the hit test
  toward one nearby enemy by 0° / 10° / 20° (off / low / high; 25° on touch; auto = mouse low, pad high, touch 25°). It
  never moves the camera.
- **Hit-stop.** The world freezes for whole frames on contact: 3 on an enemy, 4 on a boss or a kill, 2 on a clink, 4 when
  Pip is hurt. The mouse look stays live during a freeze.
- **Lock-on.** Q / middle button / R3 locks the best enemy near the crosshair (within 18 m); press again to switch or
  unlock, or hold the right button / LT. In a boss fight one press always locks the boss; with a pad or touch the boss is
  locked automatically when the fight starts (Setting "Lock on to bosses by itself"). First person: a soft lock that eases
  the view toward the target only while you leave the look alone, and lets go if you look more than 40° away. Third
  person: the camera frames the target and Pip, Pip faces it, W walks to it and stops, A / D circle it, and a mouse or
  stick flick switches targets. "Lock-on turns the camera" off keeps the marker without any camera behaviour.
- **Hearts.** Health is counted in half hearts: Pip starts with 3 hearts (6 HP) and can reach 8 (four heart-container
  chests and one from the shop); the whole game will hold 14. Six **heart petals** make one more heart (S-072): a small pink
  heart that floats, turns, and chimes and glints when Pip comes within 8 m. Walked, rolled or swung into, it is held up with "You found a heart
  petal! Six petals make a whole heart.", then the count, `Heart petal 3/6`; the sixth adds a heart and fills them all ("✿ Your max
  hearts grew by one!"). The first two wait in home's Hollows (S-073), which the Lantern of chapter 7 opens, the third in Duskwick's Ember-Sand Hollow (S-093b). An enemy attack or a projectile takes half a heart; so does every big boss attack.
  Being hurt gives 1 s of invulnerability. At 0, "Pip got dizzy!": he wakes up by the Great Tree with full hearts, his
  gems kept, the fight reset, the nearby enemies gone and 1.5 s of grace.
- **Potions** (R): refill every heart; carry up to 3.

## 7. Enemies

Enemies telegraph every attack: a soft coral halo, a body pulse, a glint and an exaggerated pose for the whole wind-up,
at least 0.55 s before anything can hurt. They only start an attack when Pip is within reach of it, and at most two
attack at once. The first time one notices Pip it shows a "!" and chirps. An attacker off the screen chirps 0.7 s early
and its wind-up runs longer, and the HUD points to it. Touching an enemy that is not attacking only bumps it away. New
enemies appear ahead of you but never inside your view closer than 24 m, emerging from the ground, a bush, the water or
the sky; never in the village. Drops: gems 45 %, a heart 15 % when Pip is hurt.

| Enemy | Where | HP | What it does (attack reach, wind-up) |
|---|---|---|---|
| Jelly Slime | woods, meadow | 2 | hops after Pip; a crouch, then an attack hop (2.7 m, 0.40 s) |
| Grumpy Shroomlet | woods | 3 | wanders and puffs a slow spore you can pop (11 m, 0.55 s) |
| Dozy Bat | woods; also the meadow at night | 1 | flutters high, rises, swoops (5.3 m, 0.60 s); A and B need a look up at a bat in the air, the C chop reaches it from level |
| Buzzy Bee | meadow | 2 | hovers, rears back, dives (4.6 m, 0.70 s) |
| Snippy Crab | shores | 3 | raises its claws and charges (6.6 m, 0.65 s); the claws guard its front during the wind-up and charge, and only the C chop breaks through |
| Snowpuff | peaks | 2 | floats at a distance and throws flat snowballs (12 m, 0.60 s) |

A sword hit interrupts a slime's crouch or hop, a bat's or bee's attack and a snowpuff's throw.

Duskwick has two of its own (S-089; Pip first sails there in chapter 8), each with one idea to teach:

| Enemy | Where | HP | What it does (attack reach, wind-up) |
|---|---|---|---|
| Sizzle Beetle | Ember Sands, Coral Steps, Tower Head | 4 | scuttles in arcs, digs in its back legs so its hot belly shows and hisses, then charges down a drawn lane (6.8 m, 0.65 s). The lane follows Pip until 0.25 s before it goes and ends where a rock, wall or palm would stop it. Into one of those, or a cliff, it flips on its back, legs waving, for 1.2 s of free hits (gold, "Now!" over its hearts); a clean miss leaves it steaming for 0.6 s. No guard |
| Coco Clonk | Coral Steps, Ember Sands, Tower Head | 3 | drops from a palm, sits under it 8-12 m off, lifts a coconut over its head and wobbles, then lobs it onto a shrinking circle (12 m, 0.60 s); the coconut cracks into two harmless halves. Nearer than 3 m it hops back 2 m once before its next throw: step off the circle and close in. A hit calls the throw off |

Nothing wild comes within 12 m of a town or walks into one. In a land's dark places (Duskwick's Sizzle Sands Tube and Coral
Cupboard) only Dimlings live, three at most, and they never leave the dark. Up on the Tower's stair and its window ledge nothing on the
ground sees Pip or reaches him, and the planks stop a coconut: he may stand and look out.

## 8. Bosses

Each guardian sleeps in a round arena (28 m across) at the end of its region's path. Stepping in seals the entrance with
glowing vines and plays a 2.4 s introduction (name card, the camera on the boss); then the fight. Bosses tower over a
1 m hero at eye level, so they keep their distance: passive contact gently pushes Pip back to 2.55–2.75 m, still within
sword reach, so the whole face and the floor at its feet stay in view. The big attacks (ring, charge, snap, leap, slide)
draw their exact danger zone on the ground; each takes half a heart, projectiles too. After the stomp, a charge into the
wall, a landing or a slide the boss is open: it pulses gold and the boss bar says "Now!"; that is where long strings of
hits land. Outside an opening, hits worth 3 damage in a row (the
third wooden-sword hit, the second with the Shiny Sword) make it shrug Pip off (a harmless shove out of reach) and
answer with an attack, never sooner than 1.2 s after it starts walking; a hit while it winds up lands, then it shoves
Pip off and finishes the attack. Below half health a boss is enraged: faster, with bigger volleys. The guardians are
the Catchers: each caught a falling Starseed and kept it for a kind reason, and the first win is a handover, not a
defeat (below).

**Sir Rollo** (S-061a) is the boss of Under the Roots: a pill-bug 2.4 m long with seven slate-blue plates, a
sleepy face and a big red plume, who has rolled the tunnels flat for forty years because nobody told him to stop. He is the first
puzzle-boss, with 44 HP, in a hall of 38 × 30 m. He sleeps in the middle, curled up; the fight starts two tiles inside the big door, and
the vines close it.

- **He opens himself up.** He curls into a ball while a glowing stripe runs from him, through Pip, to the wall, and then he rolls. He
  stops for nothing but the wall: there he bonks, bounces off and lies dizzy, spirals in his eyes, gold for 1.2 s. Between moves he
  comes round to the middle's side of Pip, so the wall he will bonk is mostly near.
- **His armour** (S-061b) is shut while he walks and while he rolls: the sword clinks off, and the third swing in a row is shrugged off as with any
  boss. The first clink says why: "His armour turns the sword aside. Wait until he lies dizzy". Rearing up, getting his breath back and dizzy, he feels every hit.
- **Pebbles.** He rears up and stamps; dust trickles from the ceiling over three glowing circles near Pip, never on him, and a second
  later a pebble drops into each. Below half health there are five, and one is right on him.
- **A puzzle opens him wider.** At 75, 50 and 25 % of his health he sulks: "No. Not coming out." He is a ball with two eyes peeking
  out, does nothing, and the sword does not hurt him: it knocks him 3 m along the swing (the third swing's chop 5 m), off the walls
  too. An arrow on the floor shows where the next hit sends him, also through him; three round plates glow, and when the arrow
  ends in one it turns gold, he pulses gold with it and that plate's glow stands up. He never curls up beside a plate, nor straight after one: he makes
  a move of his own first and trundles off it, so that every sulk is a puzzle. The game says what to do in each sulk until he has been in a plate once. In a plate he drops with a clunk, roots close round him, and he pops out dizzy for 3 s in which every hit
  counts. After 12 s without a plate he uncurls ("Very well. Rolling on.") and nothing is lost. A sulk never cuts an opening short.
- **He is thanked, not beaten.** He sits back, dizzy, and says his three lines; then the camera goes to the door to the Heartwood as it rolls up, for good,
  and Pip is left looking toward it. The win counts from the moment he starts to sit. He sits awake
  in his hall and talks until Pip leaves the dungeon; later he naps there, stretched out. A Pip who gets dizzy wakes at the dungeon's
  entrance with everything he opened still open.
- **Afterwards** (S-061b). `[E] Wake · Sir Rollo` where he naps starts the rematch: 55 HP, five pebbles and shorter rests from 75 % on, the same three sulks;
  the first win gives 60 gems. Elder Shellby says that he can be woken. Asleep or sitting, his whole face can be seen however near Pip comes. Miso stitches his plushie (100 gems, once her shop is bought out). Until Wenna wakes the tracker's Plushies and
  Rematches do not count him, so a finished island stays finished.
- **Balance**, measured with scripted players from the door to the last hit (`bosses-heavy`; 4 hearts). A careful one (acts 0.25 s after a tell shows, swings only
  in openings) with the wooden sword wins 20 of 20 in 60–92 s, median 72 s, losing one heart at most; 19 of them inside the target of 45–90 s. With the Shiny
  Sword: median 43 s. The rematch, 6 hearts and the Shiny Sword: median 48 s. A player who never dodges wins 3 of 10 and is dizzy after 71 s at the
  earliest; before the armour he won 10 of 10, whatever the rests, the pebbles or the length of a sulk.

**Kind reasons.** Each Catcher's reason can be seen beside its arena before the fight, and read with Use (`Look`):

- Grumble Shroom: three tiny unlit night-lights in a row by the "Grumble Shroom's Hollow" arena sign
  (`Look · Night-lights`: "Three tiny night-lights, none of them lit. Somebody small must sleep near here.").
- Captain Pinch: a brass spyglass on the lighthouse gallery, pointing out to sea, and a chalk tally on the lighthouse
  door (`Look · Chalk marks`: "Chalk marks on the door, one for every night. Somebody is counting.").
- Frostbun: a striped knitted scarf on a rock (it blocks Pip) and a smoothed snow cradle by the Summit, both at least
  20 m from his arena (`Look · Snow cradle`: "A little nest of snow, smoothed round like a cradle. It's still warm in
  the middle.").

Reading one gives nothing and sets nothing, and works before and after the bloom. They are placed by their own
post-pass (`placeReasons`, ARCHITECTURE §9) and never move anything else on the island.

**The handover** (first win only). Instead of a burst, the Catcher sits down over 1 s (lowered and tilted back, five
dizzy stars, a soft thump and a "phew"). The camera takes a wide shot, then a two-shot over Pip's shoulder (first
person: the view turns to its face); it says two lines, holds the Starseed out, says a third line, and Pip gets the
seed with the usual item-get text and fanfare. Lines (`HANDOVER` in `js/data.js`):

| Catcher | Why it kept the seed (line 2) |
|---|---|
| Grumble Shroom | "The little ones were scared of the dark, you know. Since she went droopy, the woods stopped glowing. That seed lit them right up." |
| Captain Pinch | "My lamp went dark the night she wilted, and Nell Pelliwick's boat is still out past the reef. A skipper doesn't let a lamp go out with a boat at sea." |
| Frostbun | "It was shivering when it landed. Seeds catch cold. Everyone knows that. I hugged it all night." |

The scene can be skipped (hold Use, or a finger on a touch screen, 0.8 s) and leaves the same save state as a watched one: the seed, plus the flags
`calm:<id>` (1, 2, 3 in the order the Catchers were calmed) and `handover:<id>`. No seed is left lying in the arena;
the vines drop as before. After it, the Catcher stays sitting in its arena, 3 m from the centre toward the entrance,
until the bloom, and Use on it reads `Talk · Grumble Shroom`: two "before" lines in turn while its seed is carried, one
"placed" line once the seed is in the pedestal (`CATCHER_TALK`). Continue puts it back sitting; a save written in the middle of the scene
replays the scene on Talk, so nothing is missable.

**From the handovers to Wenna** (§9b). Which Catcher sits down first does not matter: the first, second and third Starseed home each bring a layer of music and an instalment of the myth, whichever it was, and the bough that faces their region (§9a). The third one placed
is the bloom, and the first dusk after it is hers (I.6, §9). From there on it is Wenna who sends Pip on, and what a calmed guardian leaves behind is a way to her: Sir Rollo, the first after the Catchers, holds
out no Starseed, his handover opens the door to the Heartwood, where she is waiting to talk.

**The watchers.** At the bloom the three Catchers watch from the plaza edge (Grumble at (−9, −2), Frostbun at (11, 4),
Pinch at (−8, 18), each nudged to a clear spot), at 0.6 × their size, facing the Tree. When the Tree blooms Grumble
bobs twice ("one small clap"), Frostbun hops once and Pinch tips forward ("doffs his hat"). They leave with the ending
card; the guardians then nap in their arenas for the rematches.

| Boss | Region, HP | Attacks |
|---|---|---|
| Grumble Shroom | Whispering Woods, 48 | stomp: a glow at its feet from the crouch, then a ring rolls outward — hop over it or roll through it (enraged: an echo ring 0.6 s later); a fan of 5 spores (7 enraged); summons two Grumpy Shroomlets (2 HP) only when none is about |
| Captain Pinch | Sunny Shores, 48 | charge along a glowing stripe that locks 0.4 s before he goes; sidestep and he bonks the arena wall, stunned for 1.2 s (free hits); a bubble volley (6, 9 enraged); a claw snap along a stripe (0.75 s wind-up, aim locked 0.5 s before) |
| Frostbun | Frostcap Peaks, 50 | a leap onto a glowing disc around Pip, with a light pillar and a whistle overhead — roll out of the disc, or be in the air when it lands (enraged: snowballs burst out on landing); a fan of 5 snowballs (7 enraged), the aimed one with a landing reticle; a belly slide along a stripe that ends at the wall with a bonk and a 0.8 s opening |

Balance targets (scripted players, wooden sword, full health, both views): a careful player (dodges 90 % of tells, swings
in openings, no potions) wins ≥ 90 %, loses ≤ 2 HP in the median fight, in 25–60 s; a casual player (reacts slower, dodges
about 60 %, drinks a potion) wins ≥ 75 %; a player who never dodges wins ≤ 50 % and is never downed before 15 s.
Measured on the current build: careful wins every fight in 37–55 s losing 1–2 HP, casual wins every fight, never-dodging
wins 2 of 45 and is never downed before 17 s. With the Shiny Sword, careful fights take 25–36 s and the never-dodging
player wins about two in three. The wooden sword is the balance reference.

**Rematches** (after the ending, opt-in): each guardian naps in its arena again. Walking in starts nothing; aiming at it
shows `[E] Wake · Grumble Shroom` and Use starts the normal fight flow (vines, intro, a name card reading "Grumble Shroom ·
Rematch"; Pip steps back from it to 4.5 m during the intro, facing it). A rematch guardian has 1.25 × its HP (60, 60, 63)
and is enraged from 75 % of it instead of half; its moves, wind-ups (every tell ≥ 0.55 s) and damage are the first
fight's. Its win drops no Starseed: the first win per guardian gives 40 gems once (`S.rematches`), later wins only the
burst and fanfare, and the guardian naps again once Pip is out of the arena's middle. Getting dizzy resets it like a first
fight. The numbers are `REMATCH` in `js/data.js`. Targets: the never-dodging player is not downed before 10 s and wins no
rematch in under 20 s (wp5-heavy "rematch balance"; measured: downed in every run at 26–29 s, no win).

## 9. People, places to poke, and the ending

- **Interaction** is aimed: look at someone or something and press E / F / Enter (pad Y, touch Use or a tap). The prompt
  reads `[E] Talk · Mayor Ribbit`. Attack never interacts. In third person a nearby target in front of Pip also counts.
- **Dialogue** pauses the world. In first person the view eases onto the speaker's face and the portrait hides (their real
  face is in view; a speaker more than 3.5 m away, like Elder Shellby at the wake-up, keeps it); in third person the
  camera cuts to a two-shot that keeps the speaker's face clear of Pip, and the portrait shows. Lines use the device's keys.
- **Villagers**: Elder Shellby (turtle, by the pedestal; the four-page intro, the myth instalments of §9a and hints), Mayor Ribbit (frog; names the landmarks, then his parade),
  Miso (cat; runs the shop), Clover (bunny; Captain Pinch tips, then her errand), Professor Hoot (owl; Grumble Shroom tips), Digby (mole;
  Frostbun tips, hidden heart chests and, once the first Starseed is home, a hint at the landmark secrets). They look at Pip, wave when he comes close and step back if he stands too
  close (Miso stays behind her counter).
- **Errands**: small favours villagers ask once Pip has done enough (`ERRANDS` in `js/data.js`). The first is Clover's:
  after Captain Pinch is beaten, talking to her asks Pip to find **5 rainbow shells** on the Sunny Shores (one by the
  striped lighthouse, one on each islet, one outside Captain Pinch's cove, one beside the beach path). Only then do the
  shells appear: rainbow-striped, glowing, turning and twinkling, so they stand apart from the plain pink shells on the
  sand. Use picks one up (the prompt reads `Pick up · Rainbow shell`), a feed line counts "Rainbow shell 2/5" and it is
  saved at once. With fewer than five Clover cheers Pip on with the count and the hint; with all five she thanks him and
  gives 50 gems, once, and from then on looks back on it (and on the bloom, after the ending). The tracker's Errands
  chip shows both errands, and Hoot's Field Notes lists them as quests (§9.1).
  The second is **Mayor Ribbit's bloom parade**: after the ending, his old "This calls for a parade. You lead, I will hop
  behind" is the start of it. Talking to him puts out **4 paper lanterns** around Sprout Village (one beside the walk up
  to the Great Tree's altar, one by the plaza signpost, one in front of Miso's shop, one at the village edge on the Meadow
  path; he says where) and he hops along a few metres behind Pip, stopping when Pip stops and stepping aside if Pip turns back into him. Far behind or stuck, he hops
  to a spot just behind Pip; if Pip leaves the village he waits at its edge and follows again when Pip comes back. A
  lantern lights when Pip walks within 2.5 m of it with Ribbit within 6 m of Pip: no button, the paper warms from cream
  to a soft amber glow over a moment (a chime and a few slow motes; Motion comfort thins them and stills the lanterns' sway), a feed line counts "Parade
  lantern 2/4" and it is saved at once. With all four lit Ribbit hops home, and a talk there finishes the parade: his
  victory croak finally works and he gives 50 gems, once. The lanterns stay lit for good. Following is not saved: after
  Continue Ribbit is home again, the lit lanterns still lit, and a talk picks the parade up again.
- **Landmark secrets**: one small keepsake tucked against each region landmark (`SECRETS` in `js/data.js`; none at the
  Great Tree), on the side facing away from that region's path:
  - a **glowing acorn** at the foot of Grumble's Crown's stem;
  - a **humming crystal stone** below the Summit Crystal Cairn. The cairn's needle summit is too steep to walk up to, so
    the stone lies as close below it as Pip can stand (seeds 1–150: a median 8 m from the cairn's ring, at most 28 m);
  - a **message in a bottle** at the base of Pinch's Lighthouse, on the sea side;
  - a **tiny seed pouch** against the Meadow Windmill's footing.

  Each is a small procedural model with no compass or map marker. It twinkles faintly only while Pip is within 6 m (fewer
  motes with Motion comfort), so it stays a secret from a distance. Looking at it, the prompt reads `Look · Something
  glowing` (`Open · A bottle`), so its name is a surprise. Use reads its two original lines like a sign (small hints about
  the isle's past and the Great Tree) and gives **25 gems once**, with the usual gem feed line and a "Secret found 1/4"
  note. Then it is gone, or for the bottle, left opened. It works before and after the bloom. Digby's hint, once the first
  Starseed is home: "Every tall thing on this isle keeps something tucked round its back. Digby's dug near all of them."
  With all four found he thanks Pip instead (until he has a story beat to talk about: the village on the Lantern, below). The tracker's Secrets chip
  counts them.
  Every other land hides four of its own (S-082b; none is placed yet, only a practice one in the test realm): the same prompt, two lines,
  25 gems once and the same note, whose count grows with the lands Pip can go to. Theirs also shimmer, two soft notes, when Pip comes
  within the twinkle's 6 m.
- **Shop (Miso)**: Potion 25 gems (carry 3), Heart Container 120 (once), Shiny Sword 150 (once: double damage, longer
  reach, sparkly). In first person the purchase is held up in Pip's paws. Once the heart and the sword are both sold,
  Miso's keepsakes give spare gems a use: a guardian plushie (Grumble Shroom, Captain Pinch, Frostbun; `PLUSHIES` in
  `js/data.js`) for 80 gems each, one of each, in stock once its guardian is beaten. Each one bought sits on her
  counter as a small copy of its guardian (a scaled clone of the boss model, no shadow, at fixed spots outside the clear
  stretch in front of her: `PLUSHIE_SPOTS` in `js/props.js`, no colliders), and she has a line for plushies in stock,
  some bought and all three bought. The plushies of later bosses follow the same rule for 100 gems (Sir Rollo's, S-061b): she says when a
  new one is ready, and that a bought one waits in the basket under her counter for a shelf in Pip's Nook (S-305). The stock rules (`shop.items` / `shop.state` / `shop.check` in `js/data.js`) are
  pure and unit-tested; the shop's ↑↓ wrap over the rows on show.
- **Chests**: 4 heart-container chests (a ring of sunflowers in the meadow, the islet off the western beach, a nook
  behind the peaks boulders, a hidden glade in the woods) and 10 gem chests hidden 8–40 m off the paths. A gem chest
  spills gems; a heart container (like a Starseed) is raised in Pip's paws in first person or over his head in third
  person while its line plays.
- **Gem economy**: gems are the only currency. What the game pays once (gem chests and the caches behind tools, dungeon chests,
  keepsakes, errands, side stories, activity prizes, sketches, first rematch wins, the gem bags of Hollows) and what there is to buy
  once are added up from the content tables by `js/content/economy.js` (S-078). `bun test tests/economy.test.js` prints both sums, for the game as
  it is and for the whole plan, and holds the rule: the whole game pays at least 105 % of what everything one-time costs, the game so far never under
  90 % with its drops (about 15 gems an hour), and nothing costs over 1,000. Other seeds' ten gem chests hold 10–30 gems each, so 100–300
  in all where the shipped island has 150. Potions are a running cost and no part of it.
- **Pickups**: gems (worth 1, 3 or 5) and hearts (one heart) pop out, drift to Pip within 2.5 m and vanish after 12 s.
  In first person they pop out away from Pip and low, and drift in at his feet, never up past the eye.
  Bushes, pots and tall grass can be cut and sometimes hide them; they grow back out of view.
- **Pedestal and ending**: at the altar by the Great Tree each carried Starseed flies into its star socket. With all
  three, the view looks up the trunk, the tree blooms, the camera cranes up and around it, and the card "✿ Starseed Isle
  is blooming again! ✿ — End of Act One · The Sneeze — But far across the water, the lights are going out..." appears (S-067: the end of an act, not of the game). Free roaming continues; the village music becomes the ending theme.
- **Wenna wakes** (S-066, scene `i6-wenna-wakes`, `js/content/scenes/home.js`; bible: docs/roadmap/bible/story.md#I.6): after the bloom the
  compass reads "Visit the Great Tree at dusk". At the first dusk after it (17:24; a bloom that falls in the evening gets the next one, and the
  compass, the journal and Ask the Tree say "tomorrow" until that evening and its night are over), or
  at once when a bloomed save is Continued at dusk or at night, the scene starts by itself as soon as Pip is in Sprout Village and nothing is
  going on; enemies kept out at the village's edge do not hold it up. About 75 s, skippable, watchable again from the Lore tab. It plays
  in the evening light of 19:30 (or later, at the clock's own hour), and the clock stands there when it ends. The Tree speaks: "...Pip. Little Pip. I
  can see you." The view rises over her crown to the isles on the horizon, whose windows go out one isle after the other: Threemills, Pinewhistle,
  Archwater, then Duskwick's Tower, a light from each flying to the sky isle, the last one brightest. Down at the lighthouse the *Dandelion*
  comes in with her lamp lit: "✿ Nell is home! The lighthouse brought her in." Elder Shellby greets the Tree by her name, she asks Pip to find out
  who is putting out the lights, and a green door opens in her roots, on the north side. With Motion comfort the view cuts from isle to isle
  instead of turning. **After it**: Act One's quest is done and chapter 7, *Under the Roots*, begins (compass: Under the Roots, the root door);
  the near isles stay dark at night, the lighthouse sleeps by day again, and the note on the second cottage's door reads "Back! ...Told you.
  — N." On a touch screen, where a scene hides the buttons, any scene is skipped by holding a finger anywhere; "Hold to skip" says so as it
  begins, and again after a tap with no line to read. Skipped, watched or cut off by quitting, the save comes to the same: nothing is saved while it runs, so a scene the player quits in the middle of
  starts again on the next Continue.
- **Chapter 7, Under the Roots** (S-067, `js/content/scenes/under_roots.js`; bible: docs/roadmap/bible/story.md#ch7). It opens with a banner under the compass, "Chapter 7 / Under the Roots", three
  seconds long; every chapter from here on has one, once. Its scenes are short, in Wenna's voice, skippable, and in the Lore tab after. **The Nook**, the first time: "Your room's grown, little sprout.", a look at the bed and at the stair.
  **The Lantern**: the big chest in the Bud Chamber opens, "Hold still. This might tickle.", a gold spark runs down the root behind it onto the lid, and Pip holds up the Glowbud Lantern. Then
  **Sir Rollo** (§8), and as Pip steps into **the Heartwood** she tells him the rest: every isle has a beacon that burns with a little of her light, someone has gathered them up, and his Lantern holds that light too; gold runs
  out along a root with a spiral carved over its end. "You'll need a boat." The root lift takes him up to the Nook, and there **his keepsakes** pop into their niches one after the other: "✿ Your
  keepsakes found a home in the Nook" (with none found yet: "✿ The Nook has shelves for every keepsake you find"). The chapter goes on above ground with Nell and her jetty (below). The line under the compass names each step, and while that is in another
  realm it points at the way there: the root door, the stair in the Nook, the lift or the stair back up. What the Lantern's chest gives is safe: a player who quits in the middle finds the chest shut again, and watched, skipped or
  cut off the save comes to the same. Whoever skips it still holds the Lantern up and reads what it is and which button raises it. Sir Rollo sits and talks until Pip leaves ("Forty years of rolling..."), and naps after that; once the jetty stands he says something new the first time he is woken: he rolls Digby's tunnels now. "He asked nicely."
- **Wenna at the pedestal** (S-065, `js/content/wenna.js`; bible: docs/roadmap/bible/story.md#wenna-lines): once the Great Tree is
  awake (`wennaAwake`, I.6 above) the empty-handed prompt there is **Talk · the Great Tree**, and from the front of it the look goes up to
  her face and comes back down after, unless the player has turned away meanwhile (from beside or behind, and with Motion comfort, it stays on the
  pedestal). She says one line for where the story stands, four each for the Interlude, the Lantern and the start of Act Two; the ones Pip has
  not heard come first, then they take turns, never the same twice running. A line the story has moved past is not said again. The first
  Talk of a game night (21:00 to 06:00) wakes her: "Oh. Is it morning? ...No. Hello anyway." Her box is cream and soft gold with a gold
  leaf where a portrait would be; gold light rims the screen, and her own tune, a slow bell waltz, takes the place of the music while she speaks.
  Within 12 m of the pedestal she hums two low notes every 9 s, and the three star sockets light up with it.
- **Nell Pelliwick** (S-068a, `js/content/folk.js`; bible: docs/roadmap/bible/cast.md#nell): a tall, calm pelican in a mustard rain hat and a thick
  teal jumper with a dandelion on it, home from past the reef since I.6. She stands by the second cottage's door, facing the plaza; Pip
  stops a good step before her, clear of her long bill. Near her the reel on her back clicks now and then, and the tip of her rod twitches with it. Dry and unhurried: "Pelliwick. Out past the reef longer than I
  meant." Her boat is sound but has no lamp, and nobody sails the Wide Blue at night without one. Chapter 7's step after the roots is
  **Show Nell your Lantern**: "Now that's a lamp." She still wants a jetty, which Mayor Ribbit has been "about to build" for years.
- **Nell's Jetty** (S-068b, `js/content/jetty.js`; bible: docs/roadmap/bible/atlas-home.md#placeJetty). From I.6 on her boat, the *Dandelion*, lies off the beach below the lighthouse, tied to the three posts
  that are left of the old jetty: a round-bellied little thing with a green stripe and a yellow sail with a dandelion clock on it, bobbing. On the post before them hangs a note (**Read · Mooring post**): "Back... eventually. No sailing
  without a lamp." With the Lantern Pip's, a new one: "Lamp: found. Jetty: Ribbit." Chapter 7's last step is **Meet Ribbit below the lighthouse**: Mayor Ribbit has been about to build it for years, and there will be a speech. Once
  Pip has turned his back he is off to the beach himself. The speech (`ch7-jetty`, about 40 s, skippable, in the Lore tab after) begins as Pip comes up to the old posts, crabs or no crabs (only one that is just going for him holds it up, and they are all gone when the picture comes back): Ribbit, Nell, Clover and five ducks on the sand, Captain Pinch up on
  his gallery. "I hereby declare this jetty... jettied. RIBBIT!", and there it is: 22 m of planks on pilings with rope rails, a square end with bollards and a crate of nets, the *Dandelion* alongside. With it the chapter is done. Nell is on the
  jetty from five in the morning to six in the evening, else at her door.
- **The sea chart** (S-068b, `js/chart.js`, `js/hud/chart-card.js`; bible: docs/roadmap/bible/systems.md#chart): **Sail · the Dandelion** on the mooring post at the jetty's end opens it. At first it is a sketch, "Nell knows the way to Duskwick.":
  Starseed Isle, and Duskwick, which lies under a bank of fog until chapter 7 is done. Arrows, the stick, a click or a tap choose a land; picking one in the fog says "Nell won't risk the fog yet.".
- **Sailing** (S-081, `js/sail-mod.js`; bible: docs/roadmap/bible/systems.md#travel). Picking a land that is open asks "Sail to Duskwick?" (**Yes**, **Not yet**). Yes, and Nell's boat crosses on a painted card for four to six seconds, with
  a sea shanty on the ukulele and "Nell hums. The Dandelion creaks happily.", while the land behind it is made ready. Pip steps off at that land's jetty. The *Dandelion* lies beside it and Nell stands by the bollard for as long as he is there: "I'll be here,
  first mate. Back... eventually. You, I mean. Not me." **Sail · the Dandelion** on the bollard takes him home, to the end of her jetty, at any hour. Picking the land he is in closes the chart. Nobody sails out of a fight.
- **Chapter 8, Duskwick** (S-091, `js/content/quests/duskwick.js`, `js/content/scenes/duskwick.js`; bible: docs/roadmap/bible/story.md#ch8). It begins by itself as chapter 7 ends: "Chapter 8 / Duskwick", and the compass points at the jetty. Five steps:
  *Sail to Duskwick*; *Find out why Wickhaven is so sleepy*, which begins with **the Lamp Round** (below), and then the first Talk with **Granny Wick** at the Long House's door, a scene (`ch8-granny`, about 45 s, skippable, in the Lore tab after). She knows the light in his
  hand. Every beacon held a share of it, the Tower's window went dark the night the Tree bloomed, and somebody is collecting them. She gives him the **Lamplighter's Chart**, which makes the sketch a painted sea chart, and the first page of the
  Lamplighters' Book (**Lamp Log 1**, "The Song of the Sea-Caught Star": the myth of the Great Tree in eight lines; also in the Lore tab, under The Myth). Then *Visit the Lamplighters' Tower* (its door is locked from the inside) and *Climb the Tower's outside stair*, where he sees
  the Lamp Thief (§9.1); and *Tell Granny Wick what you saw*: "Straight up, you say? Then somebody knows the way up." Wake the other isles first, she says: three lights should be enough to wake the old lamp. Whoever finds the Tower first may knock and climb first: what he has done
  is not asked of him again. While a step sends Pip to her she waits at her door, at dusk too.
- **The Lamp Round** (S-091b, `js/lamps-mod.js`; bible: docs/roadmap/bible/story.md#set-pieces), Duskwick's set piece, and the first thing to *do* there. Wickhaven's eight stilt lamps are dark, and its moths asleep on their feet. Flick, wide awake, comes flying to the jetty: could he, the lamps? Then she keeps three metres ahead of him to the nearest one that is still dark, and hovers beside its glass; the dark lamp he looks at answers Use before she does.
  With the Lantern up, **Kindle · Lamp**; with it down the lamp says "The lamp wants a flame." and a hint names the key. The flame leaps over, the lamp catches with a note of the marimba, each one a step higher than the last, warm light falls on the planks, and then his look goes on to the nearest moth who still sleeps, the picture draws in on her, and she opens her eyes, stretches her wings, hops and says hello. A step or a turn of the head, and the look is his own again; a moth he did not look at waits, for a few seconds, until he does. With Motion comfort the look stays where it is. Awake they have other things to say. Any order, no clock, no fail:
  the line counts "(3/8)". With the eighth the picture rises over Wick Square, the lamps burn up one after the other in the order of the walk, the moths open their wings, and the round door of the Long House swings open: "Is that a flame I smell?" Until then a knock there is answered by a polite snore; from then on it stands open, and nobody walks through the leaf. It is best at dusk, and can be done at any hour. From then on the lamps burn low by day and up again every evening
  from 17:24, one by one, with their tune, for good. A save that was past Granny Wick before there was a round finds the town lit; the scene is in the Lore tab.
- **After it**: the line under the compass reads "Relight a beacon" and leads to the nearest jetty once one of the next three isles is there; until then "To be continued ✿". The chart shows them under their fog. The six villagers and Nell each have a line about the moths, and Wenna four about Granny
  Wick, the chart and what went up past the Tower.
- **The village on the Lantern** (S-068a; bible: docs/roadmap/bible/story.md#act-II-reactions): once Pip has it, and until chapter 8 is done, each of the
  six villagers has a line about it, over their everyday lines; from then to the first beacon, one about Duskwick (S-091). What they still point at comes after it, every time, because nothing else in the game says it: Shellby's offer
  of a rematch until all three are won, and that Sir Rollo can be woken too, Miso's plushies in stock and the thornvine still uncut, Digby's four heart chests and his keepsake hint until all are found. With nothing
  left, the Lantern line is the whole Talk; their greetings, thanks and general advice rest meanwhile. While Ribbit's parade or Clover's shells are still to do, it comes first,
  once, and their errand's own lines follow.
- **After the ending**: the three guardians nap in their arenas again for an opt-in, harder rematch (§8); Elder Shellby
  says so ("Wake one if you fancy a friendly rematch!"), and each guardian's tip-giver (Hoot, Clover, Digby) has one
  short line once its rematch is won. From the Lantern on (above) Shellby still offers it after his line about the Lantern, and the lines for a win are not said.
  The arenas keep their ✓ on the map and the compass shows no rematch markers.

- **Sledding with Frostbun** (S-158a, `js/sled/`; bible: docs/roadmap/bible/side-content.md#act-sledding): the first
  activity, open after the ending; before it nothing of the run is there. A post with a rack of trays stands by the way
  into Frostbun's arena: **Use · Sled run**. The first time he mumbles in his nap and the **Tea Tray** is Pip's to keep;
  every time a 3-2-1 chime starts the clock. The run is a 4 m strip of packed snow, 120 m from the Peaks down to the
  north-east beach, with eight pairs of blue flags; it narrows between the trees, and whoever keeps to it hits nothing. The slope sets the speed (4–11 m/s), left and right steer, bends slide
  the tray outward, and each Roll is a short push at top speed; a missed gate adds 2 seconds and its flags droop. Nothing
  can bump Pip and nothing spawns meanwhile, menus hold the clock, **Use** hops off (once the ride has begun), and there is no losing: the
  card at the end gives the time to beat next, and the finish post offers **Back to the top**. Frostbun's time is 0:14.2. Under 1.4 × that: 80 gems, once. Under 1.15 ×: Pip's best
  is chalked up on the **Sledding Times** board on the plaza (**Read**; it also says where the run is). Faster than
  Frostbun: the Sled Plaque and a word from him (after Continue, if the player quit before them). In third person Pip sits on the tray; in first person the view sits 0.3 m
  lower with the tray's rim at the foot of the screen, and it eases round to face down the run unless the player looks
  about. Motion comfort drops the FOV push and most of the flying snow.
- **Hoot's vistas** (S-076; bible: docs/roadmap/bible/atlas-home.md#vistas): where a view opens, Professor Hoot has stood a
  little wooden easel with a card on it and an owl on top. Three stand on the isle, from the start: *The Isle from the Bridge*
  (past the Peaks bridge), *The Lighthouse from Islet 1* and *Where the River Starts* (by the Woods' source pond). Beside one, with
  the look on its view (20° to either side, 15° up or down), or before its card with the look on the easel itself, Use reads **Sketch · <the view's name>**; looking elsewhere there is no
  prompt, and until the first sketch a coach line says what an easel is for once Pip has stood by one for a moment; at the easel's back
  (where a walk off the Peaks bridge ends) it says to go round to the card and look back. A pencil goes
  over a paper card in the lower right for 1.2 s, the sketch stays there for 3, and the feed says "✿ Sketched: … (1/3) · +5 gems".
  The gems are paid once a view; sketching it again only shows it. From then on the easel's card has the sketch.
- **Hoot's Board** stands at the plaza's edge, west of the Great Tree by the fruit cart: every sketch is pinned to its cork, there for
  all to see, and **Read** opens it as a card: 30 places, six to a row, one for each view of the finished game, in their order. A
  sketch has Hoot's caption under it, cheerfully wrong; a view still to be had, where Pip can go, is a name in pencil; the rest are bare
  cork. When the rows do not all fit the window, the cork scrolls and follows the chosen place. On a phone the captions do not fit, so
  the chosen sketch is shown large with its own.
  Ten, twenty and thirty sketches each open a page of Hoot's prose in the Field Notes (§9.1).

### 9.1 Hoot's Field Notes

The journal (M05, S-037a – S-038b) is **Professor Hoot's Field Notes**: Hoot writes the headings and one cheerfully
wrong margin note per tab and act (`hoot.margin.<tab>.<act>`; in an act without one the last one stays). Two voices are not his: the hints are Shellby's until the Great Tree wakes and **Wenna's** from then on, in her gold
frame, and the Lore tab keeps every line she has said (both below). It is a list of what Pip is doing, has and has heard, never a
checklist the game nags about. Bible: docs/roadmap/bible/systems.md#journal and #hints.

- **Opening it**: the rebindable `journal` action (default **L**; Settings → Controls → Keys), the pause menu's **Field
  Notes** (between Map and Chat log), the map card's **Field Notes** tab (`{tabNext}`, RB on a pad: the journal has no
  pad button of its own), or the touch **Notes** button among the top buttons. It pauses the world like the pause menu.
  `{back}`, Esc, the journal key or pad Start close it and return to where it was opened (play, the pause menu or the
  map card, and from there the way back to the pause menu is kept).
- **Layout**: two paper pages, a list on the left and the selected row's detail on the right with Hoot's margin note at
  its foot, the tab strip on top and the key hints below. The painted cover (`ui_journal_cover`) frames it once loaded,
  otherwise a CSS two-page spread; on a phone (≤ 640 px) the card fills the screen. `{tabPrev}` / `{tabNext}` (R / V, pad
  LB / RB) or a click or tap switch tabs; `{tabPrev}` on the first tab goes back to the map card when the journal came
  from it. Up / down move the row, left / right move between the list and the detail's buttons, `{ok}` picks.
  A detail too long for its page with no button on it is scrolled by left / right, and the hints then say so; Hoot's note
  stands at the foot of the page while there is room under the text, else after it. A page with buttons goes on the same way: right
  from the last of them, and left comes back up first. A list or a detail that goes on past its foot has a small **more ▾** there
  (a click or a tap turns the page) and a ▴ at its head once something is above; at rest neither ends or begins in the middle of a
  line, whatever does not fit whole is left out until it does.
- **Tabs today**: **Quests**, **Items**, **Bestiary**, **Lore** and **Completion**. A tab with nothing to show yet is
  hidden. Where the names do not fit beside the title (a small window, a phone) only the open tab keeps its own; the others
  are their pictures, closer together on the narrowest.
- **Quests**: sections Main, Side (the errands sit here), Activities and Done. Today it lists **The Sneeze** (talk,
  seeds "(n of 3)", bloom, dusk), **Under the Roots** (its six steps, §9b), Clover's and Ribbit's errands with their counts and, after the ending, the activity
  **Sledding with Frostbun** (it starts by itself, with a line in the feed). A row's detail shows the current step
  and the last three done steps struck through.
  - **Track** pins a quest (the `track` flag holds its number); the objective line then shows that quest's step, for
    example "Rainbow shells · 2 of 5", whenever no main quest step is in reach (during Act I the objective line keeps
    its shipped rules). Pressed again it clears.
  - **Show on map** drops the map marker on the step's target. It shows only for a step with a target (Sledding with
    Frostbun's start post).
- **Items**: Tools (ten slots in the order they are earned; an empty slot is a leaf outline), Key items (the Starseeds
  while carried, Frostbun's Tea Tray), Consumables (potions with their count), Upgrades (the sword's level) and
  Keepsakes (shown once one is owned: the Sled Plaque). Picking an owned tool that the `tool` action uses equips it, and the HUD's tool slot changes at once.
  - The first tool is the **Glowbud Lantern** (S-057, from the big chest of Under the Roots). The Tool
    button holds it up or lowers it, and it lights 6 m round Pip. In a dark room and at night it comes up by itself, and
    goes down when the dark ends; pressing Tool in between wins until then. Up, it glows at the lower left of the
    first-person view or in Pip's left hand; down, it hangs on his belt. With it, Use on a dark wall-lantern or on a
    closed glowbud door reads **Kindle**: the lantern stays lit, the bud folds its petals out on the floor, for good.
    Without it they only say they are waiting for a light.
  - The first creature of the dark is the **Dimling** (S-058, in the dark rooms of Under the Roots): a
    shy lilac wisp 0.6 m tall with a round pale face and an unlit wick, floating 0.4-1.2 m up. Outside light it is a quarter
    opaque and the sword goes through it; the first light makes it start back a metre with a squeak, and in light two
    wooden-sword swings poof it. It chimes and brightens for 0.65 s before it bumps, lit or not. As it poofs its wick
    lights gold and floats up: it was only looking for a light. It is made of the dark and afraid of it; nothing the
    player reads calls it a ghost. Its Bestiary page appears once Wenna is awake, or once Pip has seen one.
- **Friends** (S-090): under the Bestiary's guardians, whoever Pip has met who is neither creature nor guardian, with a painted face,
  a card and Hoot's note, and no count. The first is **the Lamp Thief** (chapter 8): after knocking on the
  Lamplighters' Tower's locked door ("Something in there is ticking."), Pip climbs its outside stair, and at the top of the fourth flight the picture goes out
  to the ledge above: a little hooded light, two gold eyes in the dark of a patched cloak, hovers off its edge against the open sky. It starts, flickers and goes
  straight up, out of the picture, and is gone. He is startled, never frightening, and nothing Pip does can hit him. A music box tinkles where he is.
- **What the Lamp Thief leaves behind** (S-090b; no player meets one until the isles after Duskwick open): by each isle's dark beacon a spiral toasted into the ground, where somebody warm sat,
  and on it a scrap lamp, a jam jar with a wire handle, its wick cold and a folded note inside, signed "— M". Clues, never a threat: nothing burns, nothing moves, and the jar glints a little until its note is read.
  The notes follow the number of beacons that burn again, not the isle, so they read in order whichever isle Pip sails to first: with none lit the first, with one the second (the first before it, had he
  walked past it). None can be missed: an unread one waits in every lamp. After both the jar is empty, and "still a little warm". A third hangs on the door of the Tower's lamp room (S-163).
- **Lore**: The Myth (each of Elder Shellby's instalments once he has told it), Wenna said (every line she has said at the
  pedestal, S-065), Keepsakes (the four landmark keepsakes,
  then those of each land Pip has been to: a found one shows its lines word for word in the letter frame with its landmark or land; an unfound one only "Keepsake n ·
  ???"), Bottles (the twelve letters of the Bottle Chain: a found one names its writer, an unfound one only its number), Notes signed M (S-090b: what the Lamp Thief wrote and Pip has read, with Hoot's word on each; headed "Mote" once he has said his name), Hoot's Sketchbook (S-076, once there is a sketch: each one large with Hoot's caption, then his page for every ten, with his
  note on it in the margin) and Scenes (every scene seen: the three handovers, Wenna Wakes). **Watch again** replays a scene: the journal closes,
  note on it in the margin) and Scenes (every scene seen: the three Catchers' handovers and Sir Rollo's, Wenna Wakes, the Mayor's speech, and
  the four of Under the Roots). **Watch again** replays a scene: the journal closes,
  is not calm (a fight, enemies near) the button is disabled with "Not right now. Somewhere quieter?", and anywhere but in
  the land it happened in with "This one plays again where it happened: <the land>."
- **The Bottle Chain** (S-075a; bible: docs/roadmap/bible/lore.md#bottles) is twelve letters "to whoever finds this", one a
  century. The keepsake bottle by the lighthouse is the twelfth, found with its shipped lines and toast; nobody signed it, so its
  writer is "?". The other eleven come with their lands. Such a bottle glints every 2.5 s and clinks once as Pip comes within 15 m,
  bobbing at the waterline or lying on the sand: **Open · A bottle** unfolds the letter on a sheet of old paper in the
  middle of the screen, in its writer's own hand; folded up, "✿ A letter in a bottle! (n/N)" counts it. **Read again** in the
  Lore tab opens it as often as one likes.
- **Lamp Logs** are thirty pages of the Lamplighters' Book, in small stone niches with a spiral on the keystone. A waiting
  page's spiral glows, and brightens with a soft light, a few sparks and three soft notes as Pip comes within 8 m: **Read · Lamp Log**, a ruled page in plain print. The
  first ones are on Duskwick (S-086b, S-091), the very first from Granny Wick's own hands, which is also in the Items tab, to **Read again**; until Pip can sail there the Lore tab does not mention them.
- **Completion** (S-074): what is left, land by land. The line on top is the whole percentage, the one the tracker (§10)
  shows. Under it a heading for each land that is out, with its share, then **Whole game**; a pick on a heading folds or
  unfolds it (the land Pip is in and Whole game start unfolded). A land's rows, each "found/total" with its picture:
  Chests (the gem pouches in thornvine and a dungeon's treasure chests too), Keepsakes, Acorns, Hollows, Vistas, Regions,
  Benches, Tool finds, and at home Guardians and Errands. The whole game's: Story, Hearts (all Pip has, of all there are),
  Side stories, Activities (each at its top prize), Plushies, Rematches, Dreams, Bestiary, Bottles, Lamp Logs, Fish. A row
  of nothing is not shown, and neither is anything in a place the player cannot get into yet; a land Pip has not been to
  says "Not yet visited" and counts all the same. The detail says what counts for a row, and of a land how many of each kind are
  still to go, never where. The tab opens on the land Pip is in: chosen, its rows in view, its page beside it. A page is as large as the window lets it be and never cut off by the note. A land unfolded at the foot of
  the list comes into view. A full row or land has a ✓ as well as its green.
- **Ask the Tree**: every quest not done has the button in its detail. The first press drops a leaf card (a 0.8 s
  flutter, none with Motion comfort) with the nudge; the button then reads **Ask again**, and the second press adds the
  plain answer and drops the map marker on the step's target when it has one. It is free: nothing is counted or saved,
  and the reveal resets when the step changes, a dungeon has its next puzzle for him, or a save is loaded. The voice is Elder Shellby's ("Hmm, let me think,
  dear...") until Wenna wakes, then hers ("My roots reach a long way, little sprout."), on a card in her gold frame and with her
  tune until the notes close (S-065). With no quest to help with he says "There's still plenty asleep on Starseed
  Isle, dear.", or names another land Pip has been to when that one is the emptiest, and once all of it is complete "The
  isle is all yours, dear. Go and enjoy it."; she says the same without his "dear". A nudge names a place or
  a person, never a button; only the answer may.
- **The Errands chip** on the completion tracker stays as shipped: errands done out of two.

## 9a. Act I

Act I deepened (milestone M02, S-008 – S-014) makes the first act read as a story. Every beat is keyed to save state
(`S.seeds`, `S.bosses`, `S.flags`), works in any guardian order and comes back as it was on Continue. Text is in
`js/data.js`; the timings are in the modules named below.

- **Reasons** (S-004, §8): one kind reason per Catcher beside its arena (the three unlit night-lights, the spyglass and
  door tally, the scarf and snow cradle), read with `Look`, nothing set. The night-lights stay unlit through Act I; they
  light in side story ss-11 (S-195).
- **Handovers** (S-005, S-006, §8): the first win is a sit-down, three lines and the item-get; it sets `calm:<id>` (1–3
  in calming order) and `handover:<id>`. The Catcher then sits 3 m from its arena centre, and Talk says its two `before`
  lines in turn until its seed is placed, then its one `placed` line (`CATCHER_TALK`). At the bloom the three watch from
  the plaza, then nap for the rematches.
- **Shellby's instalments** (S-008, `INSTALMENTS`): the intro has 4 boxes (the fourth: "The guardians are older than
  they look…"; `tests/opening.mjs` allows 4 pages, reconciliation R9). Then the myth comes in three boxes keyed to how
  many seeds are home, never which: `inst:1` once 1 is placed, `inst:2` once 2 are, `inst:3` once all 3 are carried or
  placed but fewer than 3 placed. One box per Talk, before his usual lines, flagged `inst:<n>` when the Talk ends. After
  the bloom any unheard one is told in order, `inst:3` with its post-bloom wording ("...Well. Never mind me.").
- **Boughs** (S-009, module `act1`, `Scenery.buildBoughs`): four boughs ring the Great Tree's crown; one blossoms per
  Starseed placed: north (Woods, pink `#ffb0c8`), east (Peaks, ice `#dff2ff`), south (Shores, coral `#ffb2a2`); the west
  bough (Meadow) stays in leaf until side story 14 (S-291). Each bough is a curved branch with 14 crossed card pairs in a
  1.4 m ball; all four share 2 instanced meshes, leaf and blossom. Blossoming takes 1.5 s with 12 petals; the boughs are
  hidden past about 90 m from the trunk. `G.debug.tree.boughs()` reads them.
- **Music layers** (S-010, `js/audio.js`): the village theme gains one layer per seed placed, at the next bar line:
  level 1 the comp stabs, 2 a harp arpeggio (`arp2`), 3 the flute counter-melody (`counter`) and the sparkle. The level
  is the seeds placed (0–3) and 3 for good after the bloom (`game.updateMusic`, refreshed on the Place beat;
  `G.audio.layer()`). Other tracks have no `layers` and play as before.
- **Healed regions** (S-011, module `act1`): each region heals for good when its seed is placed, with its sound once
  (`glowUp`, `lampOn`, `springBubble`) and no camera.
  - Woods: the fairy rings' glow eases from 0.15 to 1.6 over 3 s, and glow-moss covers Grumble's Crown.
  - Shores: the lighthouse lamp burns by day too (easing over 1.5 s) and its beam sweeps by day, until `nellHome`
    (I.6, S-066) brings back the night-only lamp.
  - Peaks: a warm spring with steam grows in over 1.5 s by the Peaks arena (≥ 20 m from it; `home:heal-spring`), and at
    night (night amount > 0.5) the Summit Cairn crystal pulses 0.7–1.0 at 0.25 Hz and hums every 4 s within 40 m.
  `G.debug.heal()` reads them.
- **The isles on the horizon** (S-064, `js/sky-home.js` `SKY_HOME`): six painted isles stand at their true compass bearings, the
  same ones the chart and the story use: Pinewhistle (north-north-west), Archwater and Kettle Isle (east), Duskwick (south-south-east),
  Saltglass Flats (south-south-west) and Threemills (west). At night the four near ones have lit windows: the old pine, the arch,
  Duskwick's Tower and village, the three mills. They go out when Wenna wakes (I.6) and come back one isle at a time
  as its beacon is kindled. Kettle Isle and Saltglass Flats are only pale shapes in the mist until Act Two ends; their windows wait for
  their Stair Stones. The scene I.6 (§9, Wenna wakes) is the first to point at them. From another isle the sky shows what lies round that one (`SKY_TABLES`, S-091): from Duskwick the Great Tree's isle, north-north-west, with
  Archwater in the north-east and Threemills in the west-north-west; their windows burn by the same rule, and the Tree's crown glows at night once its first lantern hangs in it.
- **The sky-isle light** (S-011b, `js/sky-home.js`): a small moving light on the sky isle on night 0 and every third
  night, 21:00–04:00, counted by the `clock.day` flag (+1 at 05:00 of the running clock). Once a seed is home, a Talk
  with Hoot at night starts with his star line, once (`seen:hoot.star`). Nothing explains it in Act I.
- **Memory lines** (S-012, `MEMORY_LINES`): once per act each of the six villagers names one specific thing this player
  did: the first row of their list that holds (Shellby: which guardian was calmed first; Ribbit: Clover's errand or two
  keepsakes; Miso: a plushie or the Shiny Sword; Clover: her errand or Pinch beaten; Hoot: Grumble beaten or two
  keepsakes; Digby: a keepsake or Frostbun beaten; each list ends with a line that always holds). It is offered only once
  at least one guardian is calmed, as one box before the villager's lines, flagged `mem:<npc>:1`; an instalment or the
  star line on the same Talk goes first and the memory line waits for the next Talk. `wennaAwake` ends Act I's lines.
- **Thornvine** (S-013, `js/gates.js` `GATES.thornvine`, `THORNS`): four purple thornvine rings (outer radius 1.9 m,
  1.1 m high, solid), one each in the Woods, Peaks, Shores and Meadow, guard a 15-gem pouch. The starter sword
  bounces off ("Too tough for this sword.", in the feed at most every 3 s); the Shiny Sword cuts one in 3 hits (the count
  resets after 4 s without a hit), and it withers over 0.8 s and stops blocking. That sets `gate:home:thorn-<region>`.
  The pouch inside (`Open · Gem pouch`) gives 15 gems once (`S.chests[id]`). In first person a dry rustle plays at the
  nearest uncut ring within 8 m every 5 s, and Miso hints at them while Pip has the Shiny Sword and a ring is uncut
  (after her line about the Lantern too).
  Rings are hidden past 45 m and pouches past 25 m.

## 9b. The acts

The story has four acts and an ending after them, in 22 chapters (bible: docs/roadmap/bible/story.md). Act One, the Interlude and the first chapter of Act Two can be played (about nine hours, by the model of `node tools/hours.mjs`);
the rest is planned, and the table says what each act counts so that nothing built now stands in its way.

| Act | Chapters | What Pip does, and in which order | Counted by | State |
|---|---|---|---|---|
| **One · The Sneeze** | 1-6 | calms three Catchers, **in any order**, and brings their Starseeds home; the Tree blooms, and at dusk she wakes (I.6) | Starseeds home, 0-3 | shipped |
| The Interlude | 7 | goes down **Under the Roots**, gets the Lantern, gets a jetty built | the six steps of its quest | shipped |
| **Two · The Dimming** | 8-12 | Duskwick first, then three isles **in any order**, the Tower last | beacons lit, 0-3 and the Tower | chapter 8 shipped (S-091), 9-12 to come |
| **Three · The Remembering** | 13-18 | the Rootdeep and the reef, then three Stair Stones **in any order**, then the stair they mend | stones set, 0-3 | to come |
| **Four · The Lantern Sky** | 19-21 | one climb, from the Starmeadow up the Ladder of Lights | nothing: it is one road | to come |

- **Plot is keyed to counts, lines to places.** What happens because *one more* thing is done asks only how many are: the first Starseed home brings the first
  layer of music and Shellby's first instalment, whichever Catcher had it. What belongs to a place stays with it: Grumble talks of his night-lights whether he is met first or last, and his seed
  wakes the bough that faces the Woods. So every order reads as if it had been written that way. A flag that keeps an order keeps its number (`calm:woods` = 2: the second), and nothing needs a list of
  orders. Two chapter tests play the orders the chapters themselves do not (`act1-orders`), so that each Catcher comes first, second and third once.
- **Act One turns twice.** The bloom is its end on the card, and its last word is a question ("...the lights are going out..."). The evening after, I.6 (§9, Wenna wakes) answers it with somebody to help: the Tree speaks,
  the four near isles go dark one by one, Nell comes home and a door opens. A player cannot miss it, only put it off, because the compass and the journal ask for it until it has played.
- **The Interlude** lies between the acts so that Act Two starts with what it needs: the light that will wake the beacons, a reason, and a boat. It ends with the Mayor's speech on the beach, and chapter 8
  begins with the next step Pip takes. Where the story waits for a land that is not built yet, it says so openly: "To be continued ✿".
- **Act cards.** An act ends with the card that has ended the game since its first version: painted art, a title, "End of Act One · The Sneeze", a last line, "Press any button to continue."
  (`js/content/cards.js`). A card ships only together with the content behind it; the one of Act One came with chapter 7. After a card the island is the player's again.
- **Chapter banners.** From chapter 7 on a chapter opens with three quiet seconds under the compass, "Chapter 7 / Under the Roots", once, when nothing else is going on. Act One has none: its
  region cards do that, and its order is the player's.
- **A quest may grow.** A chapter can ship in parts. Its quest names what the whole of it leaves behind (`doneWhen`; for chapter 7 the flag `ch7`), and a save that had finished the steps there were goes on
  at the first new one, on the next Continue. Nothing is played twice and nobody has to start over. New steps go after the ones players already have, since a save holds the step's number; whatever
  else waits for a step asks for it by name.
- **Which act it is** (`js/cond.js`) is worked out from the flags, never stored: Hoot's margin notes turn to Act Two when chapter 7 is done, the villagers' memory lines as soon as Pip has the Lantern.

### Act Two: The Dimming

Its first land and its first chapter can be played (M12); the rest is the plan (bible: docs/roadmap/bible/story.md#act-II), kept here so that Duskwick reads as the start of something.

**The question of the act** is *who is taking the lights, and why?* Its feeling is worry, worn in sunshine. Each isle beyond home had a beacon that burned with a share of the Great Tree's light, and somebody has gathered them up.

**The order.** Duskwick first: there Pip learns what a beacon is, gets the sea chart and sees who takes them. Then Pinewhistle, Archwater and Threemills **in any order**, a chapter each: the people, a dungeon with its tool, its Warden, and the beacon kindled. The Lamplighters' Tower last: three lights are
enough to wake its old lamp. What comes with *one more* beacon is counted; what belongs to an isle stays there (above).

**How a land is dim.** Never by its colours: a dim isle is sunny by day, and its people are tired, not hurt. It lacks a glow, a sound and a rhythm, and gets them back for good when its beacon burns:

| Isle | The glow that is out | The sound that is missing | The rhythm that has stopped |
|---|---|---|---|
| **Duskwick** (built) | the Tower's lamp and window; two lanterns in three over the walks | the marimba of the land's own tune; most of the moths' rustle | the town's day: its people stand drowsy at every hour |
| Pinewhistle | the knot-holes of the Whistling Pine | the song of the pine | the saws of the mill; the squirrels cannot sleep |
| Archwater | the lamp in the Great Arch | the sea is hushed, nothing spouts | the tide, stuck at low water with a village of rafts aground |
| Threemills | the lamp in the granary's cupola | the fiddle, and the creak of the mills | the sails stand still |

On Duskwick the Lamp Round (§9) already wakes the moths, before any beacon: small lights are Pip's to give from the start, and what the Tower brings back in chapter 12 is the rest.

**The Lamp Thief** is met in steps, and is somebody a little sadder at each. He is never fought: nothing Pip does can hit him, and he takes nothing from Pip.

1. *Duskwick* (chapter 8, built): something ticks behind the Tower's locked door, and a small hooded light looks down at Pip from the ledge, starts, and goes straight up (§9.1).
2. *Each of the three isles* (to come): by the dark beacon a spiral toasted into the ground where somebody warm sat, and a jam jar with a note signed "M" (S-090b); on the first night a moving light high on the isle's landmark, gone when Pip comes near.
3. *The second beacon* (to come): he comes down to it, cross and flickering, and says his name. From then on the game calls him by it.
4. *The Tower* (chapter 12, to come): he asks for the last flame, is told no, takes it, and cries sparks. "Lost children do."

**Between the beats** home goes on: the villagers, Nell and Wenna have a line for each of them, the isles on the horizon light their windows again one by one, and Kinako's bazaar is in another harbour every day once there are two.

## 9c. Collectibles, hearts and completion

Small things to find, each kind with one job, one cue and one place where it can be seen again (bible:
docs/roadmap/bible/systems.md#collectibles). The kinds were built before the lands that hold most of them (M10), so the table says how many there are
**now** and in the finished game. Three rules hold for all of them:

- **A sound and a glint.** Pip's eye is 0.9 m up and the player may be looking elsewhere, so every hidden thing is heard as well as seen, once each time he comes near. What is never hidden (a view, a shop shelf) has no sound.
- **"(n/N)" counts what is in the game so far.** N is the number the player could find today, in every land that is open to him, and it grows as lands open: Duskwick's count from the end of chapter 7 on, when Pip can sail there. The table's last column is the plan.
- **Nothing is needed for the story.** Neither ending asks for a full row, no villager nags, and a missing thing is counted, never pointed at.

| Kind | Job | Cue, and its twin for the eye | Picked up by | The words | Where it lives after | Now / finished |
|---|---|---|---|---|---|---|
| **Story tokens** | carry the plot | the compass | scenes and the pedestal | each beat's own | the pedestal's sockets, later the crown's lanterns | 3 / 11 |
| **Keepsakes** (§9) | a small story behind every landmark, 25 gems | a faint twinkle within 6 m, no sound yet | `Look · Something glowing`, `Open · A bottle` | "Secret found 1/4" | the Keepsake Hollow's niches in Pip's Nook; four of a land bring a fifth line | 8 / 44 |
| **The Bottle Chain** (§9.1) | twelve letters, one a century | a glassy clink within 15 m; a glint every 2.5 s, on the water or the sand | `Open · A bottle` | "✿ A letter in a bottle! (n/N)" | the shelf in the lighthouse's Lamp Room, and the Lore tab | 2 / 12 |
| **Lamp Logs** (§9.1) | thirty pages of the Lamplighters' Book | three soft notes within 8 m; the niche's spiral brightens and sparks | `Read · Lamp Log` | "✿ Lamp Log 4 (n/N)" | the Lore tab, later Granny Wick's Library | 4 / 30 |
| **Heart petals** (below) | six make a heart | a bright chime within 8 m; a pink glint, again every few seconds | walking, rolling or swinging into it | "Heart petal 3/6"; at the sixth "✿ Your max hearts grew by one!" | the ring beside the hearts, then a heart | 3 / 24 |
| **Hollows** (§11a) | a puzzle in two stages, or three rooms of them, a petal or 60 gems | a low hum as the lit Lantern comes within 6 m; the spiral on the door glows | solving it and taking the prize | the Hollow's name as he comes in; the prize's own box | a gold spiral on its door and on the map | 4 / 24 |
| **Hoot's vistas** (§9) | a view worth stopping for, 5 gems | none: the easel with the owl stands in plain sight | `Sketch · <the view's name>` | "✿ Sketched: … (n/N) · +5 gems" | the easel, Hoot's Board in the plaza, the Lore tab | 5 / 30 |
| **Plushies** (§9) | a use for gems, a souvenir of a fight | Miso says when one is in | bought from her | the shop's line | her counter; later a shelf in the Nook | 4 / 16 |
| **The Bestiary** (§9.1) | what Pip has met | comes by itself at first sight | seeing it, poofing or calming it | "✿ New page in Hoot's Field Notes!" | the Bestiary tab | 13 / 53 |
| *Sleeping Acorns* | to come, with the Sunglass | a tiny snore within 10 m; a golden "z" | `Wake · Sleeping Acorn` | "✿ An acorn woke up! (n/N)" | a sapling where it slept | 6, asleep / 100 |
| *Fish* | to come, with Nell's rod | a plip within 12 m; ripples | `Fish` | "✿ New fish: …! (n/N)" | Nell's tank | 0 / 24 |

A thing is found once, for good, and in the save the moment it is, before its toast: a player who quits with the letter still open has it. Six petals are any six, wherever they come from.

**Hearts.** Pip starts with 3 and the finished game takes him to **14**: four heart chests and Miso's Heart Container (8), Kinako's, once he can sail to Duskwick (9, all that can be had now but for petals), a chest in the Lamplighters' Tower, and four
out of the 24 petals. A new heart comes full and fills all the others. A petal floats 0.6 m over its spot, turning. Taking it is an item-get with one line, "You found a heart petal! Six petals make a whole heart."; it is taken on his feet, never
in the middle of a hop, a line or a dizzy spell. The **petal ring**, a six-petal flower right of the last heart, has a petal filled for each one held; it is hidden with none, so a player without petals never sees it, and empties as the
sixth becomes a heart. Hearts stand in rows of seven. A hit costs half a heart in every land: later lands are harder by how things move, never by how hard they hit.

**Completion.** The rows are §9.1's, the percentage §10's. What decides the count:

1. **Only what exists counts.** The totals are read off the generated lands (`js/realms/stats.js`, checked by a test), never typed in; a land that is still hidden adds nothing, and one that opens makes the percentage smaller.
2. **A thing is counted in the land where it lies**: a dungeon's and a Hollow's finds belong to the land their door is in. What belongs to no land (hearts, plushies, bottles …) is under *Whole game*.
3. **A thing in two rows is one thing**: a heart chest is a chest and a heart, the bottle by the lighthouse a keepsake and a letter, and each adds one to the percentage.
4. **100 % means every row is full.** Until then it stops at 99, however little is missing.
5. **It never says where.** A land unfolded says how many of each kind are still to go. (Once a row is three quarters full, a later step names the region, never the spot.)

## 9d. Travel

Getting about is meant to be a pleasure once and a convenience after that: the first way to a place is walked or sailed, and every way back is short. Nothing here costs anything, and nobody is ever stranded.

- **On foot.** Every land is walked whole. What cannot be reached yet shows what will reach it, and that it can wait.
- **Lamplighter benches** (§11c) are the land's own net: five at home, five on Duskwick, each with a view. Sitting down finds a bench, fills the hearts, saves and offers the found ones; the map offers them too, from anywhere outdoors in the same land. The Great Tree (at home) or the
  land's jetty is always on the list. Finding a bench means having walked there. Not from indoors, in the air or with something on Pip's heels. After the main ending the list grows by the other lands' benches.
- **Where Pip wakes** after a dizzy spell is the last bench he sat on in that land, else its jetty; at home always the Great Tree.
- **The Lamplighter's Chart** (§9, §10) is the map card's World tab, from the evening Nell's Jetty is built: at first a sketch, then the painted chart. It shows where there is to go, how much of a land has been found and whether a bench is lit there, and lays fog over what is not open, with a line that
  says so. What nobody has spoken of has no name on it.
- **Sailing** on the *Dandelion* (§9) is how one gets to another isle, and home again: from the bollard at any jetty, at any hour, without a price. The crossing is one painted card of four to six seconds with Nell's tune; behind it the other land is made ready. Whoever is on another isle finds Nell and
  her boat waiting at its jetty.
- **The compass** leads across the sea too: to the jetty here while the goal is on another isle, out of a house or a cave first.
- **To come**: root-gates (S-182), the leaf glider, and the *Dandelion* sailed by hand in the Glassway (Act Three).

*Now:* all of the above is open to players. The sketch hangs on the map from the evening the jetty is built; from chapter 8 on (S-091) the *Dandelion* sails to Duskwick and home again, with five benches at either end. The other isles are still in the fog.

## 10. HUD and menus

The HUD is HTML over the canvas in a cream-and-brown storybook style (Fredoka, rounded panels, soft shadows), with
generated icons that each have a drawn fallback.

- **Crosshair** (dot, dot + ring or off; three sizes; cream or yellow): a ring on a target, coral petals with an enemy in
  reach, cream ticks on a hit, a gold star on a kill. The prompt pill sits under it in first person and above the target's
  head in third person (never on Pip).
- **Top left**: hearts in rows of seven, so the 14 of the whole game make two rows (rows of four on a narrow window); the petal
  ring, a six-petal flower right of the last heart with a petal filled for each one held, hidden with none; then gems, potions and
  the pickup feed.
- **Top centre**: a compass ribbon (the next guardian — by way of its bridge while the river lies between — or the altar
  while you carry a Starseed, with its distance; the
  Great Tree, the shop, landmarks and your map marker; the goal, the marker and the tree stay pinned at its edge when
  behind you), the seed tray and the objective line, the boss bar during fights, the region card on arrival.
- **Top right** (desktop): a minimap that turns with you, or north-up, or off. Phones show the compass only. Its markers
  don't rely on colour alone: each kind has its own shape (the Great Tree a big disc, a guardian a triangle and a beaten
  one a ring, the shop a square, the altar a four-point sparkle, a landmark a plus, your marker a star), so the minimap
  reads the same in greyscale; the colours stay as a second cue.
- **Danger and targets**: damage petals point at whoever hit Pip; coral chevrons at the screen edge warn of wind-ups off
  screen, with a "look up" caret for threats above; gold corners frame the locked enemy (off screen: a reticle at the
  edge with an arrow the way to turn); small heart pips show the health of the locked, aimed or last-hit enemy. At low
  health a rose vignette and the hearts beat together on one 0.9 s clock, with a soft heartbeat sound.
- **Boss**: a lower-third name card during the intro (in third person it moves aside if Pip stands under it; in first
  person the sword is lowered out of the shot; a pause holds the card with the intro), then the boss bar with its "Now!"
  tag. The region card and the boss card never share the screen.
- **Hints**: first-run coach marks (look around, walk, then swing, hop or roll) advance when you do the thing, in any
  order (a step already done is skipped); later hints (for example how to beat a ring) queue one at a time. In a boss
  fight only the fight's own hints show (on a phone in first person at the top, under the boss bar); others wait.
- **Dialogue**: a box at the bottom with a typewriter, a name tag and, when it applies, a portrait.
- **Menus** (the world pauses and the mouse is released): Pause (Resume, Settings, Controls, Map, Field Notes, Chat log, Save & Quit);
  Settings (tabs View, Controls, Sound, Comfort, built from the settings list; the device in use first); a controls
  reference per device; a parchment map where a click or tap drops a marker the compass follows; the shop over a dimmed
  backdrop. Everything works with mouse, keyboard, gamepad and touch.
- **The map card's tabs** (S-080). Until Nell's Jetty is built it is one map beside the Field Notes. From then on it has
  **World**, **This land** and Field Notes. World is a sketch of home and Duskwick ("Nell knows the way to Duskwick.") until Pip has the
  Lamplighter's Chart, then a painted sea chart: a small round picture for each land he has heard of, a ring that fills with what he
  has found there, a little bench beside a land where he has found one, and a fog bank over every land nobody can sail to yet ("Nell won't
  risk the fog yet."). An isle nobody has spoken of lies wholly under its bank, with no name; only the sky isle floats in the clear, unnamed. On This land, the
  benches he has found show as little benches; choosing one offers **Travel**.
- **Completion tracker** (pause menu under the seed row, map card under the legend): a row of chips, each an icon and
  found / total, for chests opened, heart containers (the heart chests plus Miso's shop heart), guardians beaten, regions
  visited, Starseeds home, errands done (an errand counts once, not its shells), Miso's guardian plushies bought,
  guardian rematches won and landmark secrets found (0/4; shown from the start, like the errands, so ★ 100% means
  everything), then the overall percentage. The chips are the island's, and the same wherever he pauses, in the Nook or a
  dungeon too. A full chip turns green and gets a
  ✓ badge, and the finished tally reads ★ 100%, so completion never rests on colour alone. It is read-only over the save
  (`js/completion.js`, a pure module): the chips' totals come from the generated island and `data.js`, and save keys for
  things this island does not have are not counted. It is filled each time the card opens.
- **The percentage** (S-074) is the whole game's, the same in every land: distinct things done of all there are in every
  realm that is out, rounded down, and 99 at most until every row of the Field Notes' Completion tab (§9.1) is full. So it
  can be short of 100 with all nine chips full, and it goes down when a new land opens. A thing that fills two rows counts once
  (a heart chest, the keepsake bottle, a calmed guardian). A guardian calmed before the Bestiary was there (an older save) is done
  in both rows, though his Bestiary page stays "???" until Pip meets him again.
- **Title and loading**: painted key art, a loading card with rotating tips, an ending card over its own art.
- **Phones**: fixed layouts for landscape (first person) and portrait (third person, controls in a deck at the bottom),
  within the safe-area insets.

## 11. The island

A deterministic 360 m island (seed 7151 by default) in a turquoise sea. Every important place can be reached on foot;
the world generator checks it.

| Region | Where | Ground and dressing | Enemies | Landmark |
|---|---|---|---|---|
| Sprout Village | centre | paved plaza (16 m) with the Great Tree (19.8 m) and the pedestal, cottages and Miso's shop with lit windows, a well with a frog, lamps, bunting, a signpost that reads from every side | none (safe) | the Great Tree, the tallest thing on the isle |
| Whispering Woods | north | forest floor, dense trees, three clearings joined to the path by winding trails, a fairy ring of glowing mushrooms | slime, mushroom, bat | Grumble's Crown, a giant purple mushroom (21 m) behind the woods arena |
| Frostcap Peaks | east, over the river | snowy hills, rock and cliffs, snowy pines, boulders | snowpuff | Summit Crystal Cairn (15 m) on the highest point |
| Sunny Shores | south | beaches, shallows, palms, shells, islets with bridges | crab | Pinch's Lighthouse (18 m), striped, on the beach by his cove |
| Bloom Meadow | west | meadow, flowers, bushes, ponds, a sunflower ring | bee, slime | Meadow Windmill (15 m), sails turning |

Dirt paths run from the plaza to each arena and into the meadow, with waymarker posts every 30 m, edge stones near the
village and lamps along the first stretch. A river runs down the east side to the sea, crossed by wooden bridges.

**House doors.** Knock on a house door and it says its line. A door can also lead inside (S-054): once its owner lets Pip
in, the first knock still says that line, and from then on the prompt is `Enter · <the house's name>`. Inside is a small
furnished room or two: a fire, windows that show day or night by the clock, a quiet harp tune, no enemies, time still
passing. The door leads back out to its own doorstep at once. No door opens yet in this build: each opens with its
resident's story. A hidden test cottage stands behind the debug sandbox's house front.

**Pip's Nook** (S-056a; open from I.6 on, S-066). Once Wenna wakes, a little leaf-green door shows in the roots on the
Great Tree's north side: `Enter · Pip's Nook`. Inside is Pip's own room, all root ribs and warm earth, with his bed ("Not
sleepy. Too much to do."), a desk, an empty cabinet, hooks and frames waiting for what he will bring home, two knot-hole
windows on the Woods path (one painting by day, one by night) and glowroot lights. A door leads on to the Keepsake Hollow,
shut until he has the Lantern (`Look · Door`: "Shut tight, and so dark behind it. You will want a light first."), and
a stair goes down to **Under the Roots**, the first dungeon (§11a). Before Wenna wakes there is no door
and nothing to notice.

**The Keepsake Hollow** (S-056b) has a shelf for each of the eleven lands, carved into the roots: four round niches over a brass
plaque. A keepsake Pip has found stands in its niche (home's are the four landmark secrets, the bottle opened); an empty
niche shows a faint dotted ring. Until he comes back from the bottom of Under the Roots (S-067) they are all empty, whatever he has found. A plaque carries its land's name only once Pip has been there; until then it is blank brass and
offers nothing. `Look · Plaque` counts: "Starseed Isle · 2 of 4" (just the name while what he has found is not home yet). With all four the plaque lights up as he walks in, and
`Read · Plaque` shows the land's fifth line on letter paper; Starseed Isle's is "Something kept awake, something carried up,
something written down, something planted. That is how a home is kept."

**Pinch's Lighthouse** (S-075b; open from the moment chapter 7 gives the Lantern, S-067). Once Pip has it, the striped lighthouse's blue door reads
`Enter · Pinch's Lighthouse` ("Mind the stairs"); until then it only has Pinch's chalk marks (still there to read afterwards: look up at them). Inside is his round Keeper's Room:
a hammock ("A hammock with a crab-shaped dent in it. Pinch naps here between shifts."), a tiny ship in a bottle, a coil of rope,
his table under a ship's lantern and a porthole. `Climb · Stairs` fades up the spiral stair to the Lamp Room. The great lamp there burns when it does
outside: at night, and by day too until Nell is home; lit, it turns and fills the room with light. On the wall behind it is the
**bottle shelf**: twelve niches in two rows of six, one for each letter of the Bottle Chain. A bottle Pip has found stands in its
own niche, and `Read · Bottle 12` opens its letter again; an empty niche says nothing. Shellby's is the last one.

## 11a. Dungeons

A dungeon is a small world of its own under an isle: rooms joined by doors, no sky, its own music, and in every room one thing to
work out or see off. The first, **Under the Roots**, is chapter 7 (S-067), open from the evening Wenna wakes on (I.6), as Pip's Nook over it is. Ten more lie on the story's way and four off it, all still to come.

**What is in one**

- **Rooms and doors.** A door shows what it wants. A plain one opens by what Pip does in the room (a lantern lit, a plate held
  down, the critters seen off), a locked one takes a **small key**, a closed flower bud takes light, and the big door with the
  spiral lock takes the **Root Key**. A door opened by a key, by light or by a cleared room stays open for good; one a plate
  holds falls shut again when the plate comes up. Where the reason is not in sight, a shut door answers `Look`.
- **Things to work.** Crystals that ring when he swings at them, carved blocks he pushes by leaning on them, plates that sink
  under Pip or only under a block (the square mark), wall-lanterns, root bridges that grow across a pit, stairs between floors.
- **Chests.** A small one holds 40 gems, the **dungeon map** or the **Chime Stone**; a big one the dungeon's tool or
  the Root Key. Until he finds the map, the map card and the minimap draw only the rooms he has been in, and with it all of them, and the
  locks and buds still shut in their own colours; the
  Chime Stone adds the unopened chests as little stars, the Root Key as a gold dot and the boss's hall as a spiral.
- **The tool.** About halfway a big chest holds something new, and the second half needs it, as does the short way back to the start. It is
  Pip's to keep: Under the Roots gives him the Glowbud Lantern (§9.1).
- **The wheel.** Once in each dungeon one wheel, pump or lever changes rooms he has already solved, and he walks back through them in
  their new state. A line says so, and the change is shown as he comes in, not while he is away.
- **The boss** waits behind the big door in a hall at least 30 m across; behind him are the heart of the place and the way home.

**What Pip can count on**, in every dungeon:

1. **In and out.** `Enter · <the dungeon's name>`; the name card shows on the first visit only. He may leave by the way he came whenever he
   likes, and all he solved, opened and lit is as he left it, after Continue too (which puts him at the entrance). There is no
   bench inside and no quick way out but the lift at the end.
2. **Falling costs nothing.** A pit or deep water fades the screen for a moment and puts him back on the last firm floor, hearts untouched:
   "Whoops! Pip climbed back out." There is no fall damage. A hop clears one tile (2 m) of pit, whatever he does before it: a
   roll off the edge carries no further than a sprint. After a hop let go of too soon the game says to hold it.
3. **Dizzy is not losing.** Out of hearts, "Pip woke up at the entrance.", hearts full, every door, key, block and lantern as it was. A boss is
   back at full health, asleep, until Pip walks in again.
4. **Enemies once a visit.** They come as he steps into their room, at most four about and two attacking, and never follow him out of
   it. Glowing vines close the doors that wait for them. Seen off, they stay away until he has been out of the dungeon.
5. **Dark is cosy.** Some rooms are dark: warm amber lamps, soft drips, never pitch black (he can always make out the room from its door),
   no sudden noise and nothing that jumps out. What Pip lights stays lit and shows from right across the room. Once he has the Lantern
   it lifts itself as he walks in.
6. **Cause and effect are in sight.** What he works and what it does can be seen from one another, or a vein of gold light or a pipe along the
   floor runs between them; every door, bridge, key and lantern has its own sound as it answers.
7. **He cannot get stuck.** A solver proves for every dungeon that whatever he does first, every chest and the way out stay within reach,
   on this visit and on the next. A block never leaves its room, and a lever there puts it back.
8. **There is always a way on.** The compass, the minimap and the map card show the way out of the room he is in, in a Hollow too. **Ask the Tree** has a nudge and a
   plain answer for each puzzle, and picks the one for the room Pip is in.
9. **Nothing there is dead, cursed or haunted.** Critters poof, the boss is thanked, and Dimlings are only shy.

**Under the Roots** in one paragraph (S-059 - S-062). A warm cellar of packed earth and roots beneath the Great Tree, planned as an hour's play: nine rooms
on one floor and the Lamplighters' two cellars under them. It teaches one thing, light. The first five rooms are lit, and the big chest in
the Bud Chamber gives Pip the **Glowbud Lantern**; from there the way leads through the dark, buds and hatches open to his light, shy Dimlings
come to look at it, and the Wick Wheel in the cellar sends the oil round another way. With the Root Key he walks into the Rolling Hall
of **Sir Rollo** (§8), who has rolled the tunnels flat for forty years because nobody told him to stop; Pip does. Behind his hall stand the glowing Heartwood
and a root lift up to Pip's Nook. Three gem chests, the map, the Chime Stone, two small keys.

*The way through.* The Root Stair has a sign ("Lanterns by the Lamplighters. If one goes out, please light it again."). In the
Drip Hall two Dozy Bats sleep head down until Pip comes near, and a crystal stands on a raised root: hop up, swing, and two
lanterns light and the bud door between them opens. In the Rolled Tunnel two Jelly Slimes come first; then the carved block goes
south three times onto the square plate and a small key pops up. The key opens the Echo Gallery, where every sound comes back
once: a crystal on each side of a one-tile trench lights the three lanterns of the last door. Behind it, in the Bud Chamber,
the big chest holds the **Glowbud Lantern**.

Two root hatches lie in rooms he has solved, and the Lantern is what they wait for. The one in the Echo Gallery leans toward the light: held up
beside it (or by Kindle), the Lantern opens it for good, and a stair goes down to the Lamplighters' cellars. In the dark Wick Room three
Dimlings, two lanterns and a hidden bridge stand between Pip and the **Wick Wheel**. He turns it, by hand or with a whack, it goes round with a long rumble, and
"Oil gurgles off through the old pipes, somewhere back the way you came." As he walks back into the Drip Hall its two lanterns go out and the bud to the
Rolled Tunnel folds shut; the crystal lights nothing now, so he kindles both himself. In the tunnel oil trickles into the lantern by the
bud, dry until now; lit, it sends a gold vein along a brass pipe to the second hatch. Below it, in the Oil Cellar, a block goes three
tiles east and one south onto its plate, two lanterns light, a bridge grows, and the big chest holds the **Root Key**. A lever puts the
block back if it gets stuck. Pip may do this before the rooms below or after them.

With the Lantern the bud beside the chest opens too, and the second half begins. The Dark Root Run is dark: the Lantern goes up by itself,
three Dimlings come to look, and when they have gone a small key stands in the middle; two chests hold the Chime Stone and gems, and a
bud in the north wall opens the short way back to the Drip Hall. Behind the locked door the Glow Pit splits its room. Four wall-lanterns
hang round it, two of them on islands one hop out; each one Pip kindles sends a gold vein along the floor to a pair of root ends, and
the fourth raises a bridge of root planks in a second. A lit lantern shows from right across the dark, an unlit one is a pale shape. On
the far side are gems and the big door to Sir Rollo's Rolling Hall, with its three round grates. That door has two bars: the Root Key, and a
stone one that only lifts while the carved block on the lit side stands on the square plate, three pushes north; a clunk, and "The stone bar lifts off the big door.", tell him when it does. Past it stands the
heartwood, a knot of roots in the shape of a heart, its amber veins glowing slowly in and out, and a root lift goes up to the Nook.

*The look.* Its walls are packed brown earth threaded with roots (S-062; the Nook's are the same), and the Bud Chamber's and the Heartwood's have veins of
soft gold light. Roots hang from the ceilings of four rooms and sway a little, in the Drip Hall the sleeping bats among them; somewhere in every room a
drop falls now and then and leaves a small gold ring. One thick root comes down behind the Lantern's chest and lies over its lid; another leaves the
heartwood's foot, runs along the floor and goes out through the wall under a carved spiral (S-067: Wenna's light runs along both). A bud door is a round root door with a closed flower on it, in two halves that
swing aside.

**Puddle's Grotto** (S-077; the first side story, for whoever has the Lantern at the end of chapter 7's dungeon). The frog in the well has waved since the first day. Now a tiny *plip* and a ring on the water come from the well every 20 s,
and `Peek · Well` says "Puddle waves. Then he points down, very seriously." (by night the lily pad is empty: "A tiny light glows far below."). A bucket rope hangs in the well from then on: `Enter · The well`; who looks down into the water can still Peek.
Below it is a small wet cave of blue-grey rock in three rooms, dark until it is lit. A curtain of sleeping glowbuds wakes when the lit Lantern comes near. Four wall-lanterns want kindling, two in the Bucket Landing and two by the Lily Pond; a
room whose two are lit is dark no more. Two shy little lights drift over the pond, the only ones down here. Both pond lanterns lit, six **shy stones** with sleepy faces come up out of the water, side by side with moss between them, and stay; whoever steps in it instead comes out dripping at the
north door, unhurt. On the far side lies Puddle's lost lily pad (`Pick up · Lily pad`). **Puddle**, 12 cm of frog in an acorn cap, sits on a mushroom by his pool: "(tiny voice) Oh! Hello. You waved back, once. ...Nobody waves back." (That comes first, even when Pip has the pad with him already.) `Give · Lily pad`, and he
croaks, to his own surprise: 30 gems, and a shaft of light falls on him and his leaf. From then on the well's water glows gold by night, he waves twice, and Mayor Ribbit, his uncle, tells it once: "My nephew croaked! A real croak! He gets it from me." Behind the pool is his treasure box: "one shiny
pebble, a beetle wing, and a very small spoon."

**The fairy rings and their Hollows** (S-073; built, for whoever has the Lantern). Two of the three fairy rings in the Whispering Woods have a round-topped
panel of bark in the side of their stump, with a spiral carved in it. `Look · Spiral panel` says "A spiral, carved deep in the bark. The little mushrooms all lean
in, as if they were waiting for some lantern light." Bring the lit Lantern within 6 m and the spiral glows; within 3 m the panel sinks into the stump and
stays open: `Enter · Fairy ring`. Behind each is a **Hollow**, one dark room with a puzzle in two stages and a heart petal in sight on the far side of a pit too wide to hop.
In **the Glow-Ring Hollow** two shy little lights drift about; kindle the four wall-lanterns and a bridge of roots grows across. In **the Moonring Hollow** a
carved stone goes four times east and twice south onto a square plate, and the bridge stands only while it lies there; the lever puts the stone back.
The petal itself is in a cage of four curved roots with gold buds (S-093b): `Look · Root cage` tells what it waits for. In the Glow-Ring that is a second stone, pushed four times east along the far bank onto its square plate (a lever by the way in puts it back); in the
Moonring two more lanterns, one on either side of the cage. Then the roots fold back like a flower, with five notes going up. In both a gold light
runs along the floor from each lit lantern (from the plate) to the pit, and on over the bridge once it is up, and stays, so that he sees it whichever way he was looking. Taking the petal
solves a Hollow: its spiral shines gold in the open stump from then on, a gold spiral marks it on the map, and inside the bridge stays up and the lights stay lit.
The third ring is just a ring.

## 11b. Duskwick

The first land beyond home, open from the end of chapter 7. What a stranger should take home from it: a sunny isle of black sand and pink coral with a sleepy town on stilts, and one lamp that is out.

| Region | Card | Ground and danger | Landmark | What waits there |
|---|---|---|---|---|
| **Wickhaven** | "Stilts, moths and lamplight" | decks over the lagoon; no creature comes near | the **Wick Mast**, 16 m | the people, the Long House, the bazaar pier, the Lamp Round; a keepsake, a bench, a chest under water |
| **Tower Head** | "The last light" | a headland over the sea, by Candle Knoll; beetles and monkeys, but none on the Tower's stair | the **Lamplighters' Tower**, 28 m | the locked door, the stair, the Lamp Thief; the chest in the kerb ring, two benches, an easel on the balcony, a Lamp Log, the root-gate, the Vault door |
| **Coral Steps** | "Mind the coral" | four terraces down to a reef; monkeys, some beetles | the **Old Fan**, 15 m | the sea cave, the Coral Shelf Hollow, tide pools, the star door, a keepsake, a bench |
| **Ember Sands** | "Black sand, warm toes" | dunes and six hot pools; beetles, some monkeys | the **Three Chimneys**, 18 m | the Black Cove, the dark Tube, the Ember-Sand Hollow, an easel, a Lamp Log, a letter on the beach, a keepsake, a bench |

**What each tool opens there.** An isle is worth coming back to, and says so from the first visit: what waits for a later tool is in plain sight.

| With | In the game | Pip gets |
|---|---|---|
| what he comes with | now | 2 chests, 4 keepsakes, 5 benches, 2 vistas, the bottle, Lamp Logs 4 and 9, Lamp Log 1 from Granny Wick's hands |
| the **Glowbud Lantern** (he has it) | now | the Lamp Round, 2 chests in the dark, both Hollows with a petal, 60 gems and Lamp Log 10 |
| the Tide Bell | chapter 10 | the chest on the lagoon's bed |
| the Leaf Glider | chapter 9 | the chest on the Lantern Stack |
| the Thistle Hook | chapter 11 | the chest on Gull Stack |
| the Sunglass | the end of Act Two | 6 Sleeping Acorns |
| the Digging Paws | Act Three | 2 buried chests, and the root-gate |
| the Starsong; the Starsteel Sword | Act Three | the star door; the chest in the coral heap |

The same as a count: 10 chests (4 can be opened now), 4 keepsakes, 6 acorns, 2 Hollows, 2 vistas, 4 regions, 5 benches, a bottle and 4 Lamp Logs. No 40 × 40 m of the isle is without something to find, to see or to walk to: a test holds it (73 cells of land; 106 points of interest, where 68 were asked for).

Its story is chapter 8 and the Lamp Round (§9); its creatures are in §7, its Bestiary's Lamp Thief in §9.1.

**Duskwick** (S-083: the first land beyond home, open from the end of chapter 7, S-091). A palm isle round a lagoon that opens to
the south. Pip lands on the jetty of **Wickhaven** ("Stilts, moths and lamplight"), a town of planks and rope rails over the water: a
wide square, boardwalks to three shores, eight house decks, a Long House and a pier. Three paths lead out. North, over Candle Knoll
and a saddle, to **Tower Head** ("The last light"), a headland with cliffs into the sea; a lattice gate shuts the stair down its
north face. East to the **Coral Steps** ("Mind the coral"), four terraces that fall in cliffs to a reef dotted with tide pools; three ramps
cut through the cliffs, and at their ends and toward the lagoon the terraces run out in a slope one can walk. West to the **Ember Sands** ("Black sand, warm toes"): black dunes, six hot pools on small terraces, three basalt
stacks and a dark tube of rock. A fainter path, the old night round, follows the north coast. All round the lagoon the water is
shallow enough to wade, in under the boardwalks and out again; under the town itself, and before the jetty's end, it is too deep. Bare rock
sounds like stone underfoot, and the hot pools splash. Its ground is painted (S-085): palm grass with fallen fronds, a shady floor of ferns and coconut husks, turf with
coral and gold blossoms, black sand with gold in its ripples, pale coral rubble, red earth, purple-brown rock with gold lichen, and
cliffs banded in gold with hanging vines; palm sprouts, beach grass and coral flowers grow on it. Steam rises from the hot pools and the
Chimneys. At night cream moths flutter over the planks and rings of teal light drift on the lagoon. A light tune in B flat plays, and
something is missing from it: until the Tower's lamp burns again (chapter 12) it has no marimba, and fewer moths rustle in the town. The
map card shows a painted map that lies true to the land. Palms with teal leaves stand all over the isle (S-084a), thickest round the lagoon, with bushes in coral
blossom and black boulders between them. The terraces and the reef grow coral in three pinks, in knobbly bushes and small fans. Bleached logs and shells lie on the
beaches, a ring of black stones with a way in goes round each hot pool, fourteen palms make the Coco Grove, and three neat piles of coconuts show that somebody counts
them. Along the lip of the top terrace runs a row of empty brass lamp hooks. The jetty and the pier stand on roped pilings, and there are pots to break by the house decks.
From wherever a player enters a region, the view to its landmark is kept clear of trees. Each region has one (S-084b), and from the jetty two are in sight at once: straight ahead the
**Wick Mast** on the town's square, three lashed driftwood poles with strings of moth-shaped paper lanterns fanning down to the rail, and to its right, over the knoll,
the **Lamplighters' Tower**: 28 m of stacked stone with a slate cap and a glass lamp room, both dark. A wooden stair climbs its west side in six flights to a balcony
under the round window, 18 m up, from where the whole isle lies open; its door has a brass gear with a moth's face for a lock (`Knock · Tower Door`: "Locked. From the inside. Something in there is
ticking."). In the west the **Three Chimneys**, bundles of black basalt columns banded in gold, steam in the surf; in the east the **Old Fan**, a sea-fan coral 15 m tall, stands
high and dry on the top terrace. On the town's decks stand eight round-shouldered houses, thatched, with two curled feelers on each roof and a round teal door, and Granny Wick's Long House, two storeys with red
shutters painted with books, a loft with a crooked chimney and a great round window that faces the Tower. Lanterns hang along every walk. At night the windows glow, but only one lantern in three burns until the
Tower's lamp does; then all of them light down from the top of the mast. A ring of old kerb stones lies on Candle Knoll, half an arch stands by the path to the Tower, and a round stone door carved with a
hundred dark lamps shows at the foot of the north cliff. Rock closes over the Tube and the sea cave in the reef's cliff, so both are dark inside.

**The people of Wickhaven** (S-088; bible: docs/roadmap/bible/cast.md#granny-wick, #flick, #the-wicklings) are moon moths: round and fluffy, with a thick ruff, two feathers for feelers and wings for arms. Since the Tower went dark they are drowsy in broad daylight. **Granny Wick**, 112 years old and the
last Lamplighter, stands at the door of the Long House, her mint wings folded round her like a cloak, in a plum shawl and round spectacles, with a brass pole taller than she is and a small lamp on its hook, at night the warmest light in the town. Every half minute she pinches out her candle and lights it again: a match, a soft
*fwup*, and her lamp brightens. "Hm. Hm. ...There. Lit again." From six to nine in the evening she stands at the foot of the Tower and looks up at its dark window. **Flick**, her great-grandchild, is wide awake: half as tall as Pip, under a lamplighter's cap far too big for her, with a paper lantern on a toy pole and wings
that never keep still. "Can I light it?" Until their stilt lamps burn (the Lamp Round, section 9b) six Wicklings stand about with their eyes half shut and their wings hanging, sway a little, and yawn: Taper with her oil can on the square, Dimmity with a rumour behind her paw, Mallow leaning on his punt pole on the north boardwalk, one on each of the other two walks,
and one soaking in the largest hot pool. When one stirs, dust glints off her wings. At each of the eight houses Pip can knock (`Knock · Door`): a sleepy voice, a note, a sign, and other words once Act Two is over.

**Kinako's Floating Bazaar** (S-092; bible: docs/roadmap/bible/cast.md#kinako). A brass bell clangs over the lagoon every 20 s, twice, and the flags on a mast snap in the wind with it: Miso's twin brother has tied up at Wickhaven's bazaar pier. His boat is a round-bellied plum-coloured
barge with a striped awning, bunting, a counter full of jars, hats and one spoon on a cushion, and a board he painted himself: "Kinako's Floating Bazaar — limited edition!!" He is Miso's shape in sandy beige, wide awake where she is half asleep, in a purple waistcoat covered in pins, a teal neckerchief and
a captain's cap, and he holds that spoon up to the light. "A CUSTOMER!!" (`!!` is his alone, as `~` is hers.) "You've met Miso? Don't tell her where I am!! ...Actually, do. No. Don't!!" `Shop · Kinako` opens the same counter as Miso's, with his name, his face and his words: a **Potion** (30, dearer than hers), a
**Heart Container** (300, one whole heart more) and, for whoever has the Lantern, the **Bright Wick** (400): its light, and with it the reach in which a Dimling can be hit, goes from 6 to 9 m. Swift Fluff for the Leaf Glider and the quick-draw for the Sling come in stock with their tools. He stays at this pier
until there is a second land to sail to; from then on he is in another one every day. Neither his counter nor Miso's sells before it has been left alone for 0.6 s: whoever hurries through the last line buys nothing by mistake. The rules: `js/shops.js`.

**What to find there** (S-086a, S-086b). Five Lamplighter benches, each looking at its region's landmark: Jetty Bench on the town's square, Knoll, Tower, Pool and Fan Bench.
Ten chests with brass corners and a spiral lock plate, 30 gems in each but three. Two can be opened at once: one in the Black Cove behind the Chimneys, one in the middle of the ring on Candle Knoll. Two stand in the
dark, in the Tube and in the sea cave; without the Lantern they are only `Look · Something in the dark`, hardly lighter than the rock round them, and the Lantern raises itself in there by day too. The other six are promises, seen long before they can be reached: one lies under
clear water on the lagoon's bed beside the Long House, to be seen from its deck and from the walk before it (the Tide Bell), one stands on Gull Stack under a giant thistle (the Thistle Hook), one on the Lantern Stack beside a leaf-flag (the Leaf Glider, from the Tower's
balcony), two lie under twinkling mounds of soft earth (the Digging Paws), and one shines out of a heap of old coral (the Starsteel Sword). Behind the four landmarks lie four keepsakes, 25 gems each: a coil of candle-wick, a paper
lantern folded from sums, a warm pebble with a map on it and a lamp hook grown into the coral. All four together light Duskwick's shelf in the Nook, and its plaque reads their fifth line.
A round Spiral door is set in a bank of the dunes and another in the cliff of the third terrace, each the way into a Hollow (S-093, above). On the north plain one of the Great Tree's roots breaks out of the ground in an arch
that points toward home, with a little door packed shut with earth. A basalt stone with a wave carved on it stands by the mouth of the lagoon, and on the reef a door with a moon and seven stars closes an alcove.

Six **Sleeping Acorns** lie about the isle, a hand high, breathing, their eyes shut: by an old palm's stump on Candle Knoll, between warm stones at the hot pools, in a box
of flowers on a house's deck, on a terrace, under the great root's arch and by the half arch. Within 10 m one hears a soft snore every four seconds and sees a golden "z" of cloud drift up. Nothing wakes them
yet: that is the Sunglass's (Act II's end). Two of Hoot's easels: **The Last Light** on the Tower's balcony, over the whole isle as far as the town (up there the haze clears), and **Steam and Stacks** on a dune before the Three Chimneys. Oona's
letter, the first of the Bottle Chain, lies on the west beach. Three pages of the Lamplighters' Book: "The Firstlight" in the wall of the Tower, behind its stair; "The Spiral" in a bit of old wall between
the hot pools; "Wickhaven" pinned to a stone in the Ember-Sand Hollow's Reading Nook (above; the alcove behind the star door is empty until S-208 puts something there). And small things to look at, for no reward: empty lamp-stands along the Old Shore Walk, a chalk moth, piles
of counted coconuts, a kite stuck in a palm, signs, tide pools, driftwood, a stack of stones. They stand so that no 40 × 40 m of the isle is without something to find, to see or to walk to.

**Duskwick's Hollows** (S-093, open with the isle). Its two round Spiral doors answer whoever carries the Lantern: `Enter · Spiral door`. In **the Ember-Sand Hollow**, behind the bank in the dunes, black sand glitters between walls of root and it
is dark. Three unlit lanterns stand on crooked posts of driftwood, one by the way in and two beyond a pair of low walls that he walks round and looks over, and two shy lights drift between them; kindle all three and the bridge grows to a door. It is the first **Deep Hollow** (S-093b), three rooms in a row. In **the Wax Cellar**, dark too, a stone goes four times east onto a square plate, and two wall-lanterns are lit: the bridge there stands
while the stone holds it, and for good once Pip has been over. Behind the next door is **the Reading Nook**, lit by torches, with a rug: the heart petal, a page of the Lamplighters' Book pinned to a stone (Lamp Log 10), a jam jar with a folded note (`Read · Note`: "Practised here first. Small lights.
Jam jars are very forgiving. — M"; kept in the Lore tab), and a way out of its own to the same Spiral door. **The Coral Shelf Hollow**, behind
the cliff of the third terrace, is light, black rock over pale coral sand: two carved stones and two square plates. Each stone goes one step toward the middle and twice south, and the bridge stands only while both lie on their plates; across it
waits a bag of 60 gems in a root cage. As the bridge rises two shy lights rise beside the cage, solid only in the Lantern's light though the cave is bright, and on a root in the corner, a hop up, stands a crystal: with both lights gone and the crystal struck the cage opens. The lever puts both stones back. Roots cross the floor round that lever and inside the door, and no stone slides over them, so nobody can shut himself out. A solved Hollow lights the little lamp over its door and has its gold spiral on the map.

## 11c. What stands on every land

**Prize chests** (S-086a). In each land of Acts II and III three chests hold one thing found nowhere else instead of gems: a furnishing for the Nook, a trim for Pip's hood and a sticker for Hoot's Field Notes. Pip
holds it up: "You found Candle Gold!" All three are listed under Keepsakes in the Field Notes; a sticker also sits in the corner of its land's map. Duskwick's are the Wickhaven Lantern String, Candle Gold
and "Lit Tower". (The Nook shows furnishings from S-302a on, and the hood wears its trim from S-303.)

**Lamplighter benches** (S-080, S-082a). Five old limestone benches stand on the island, with moth-wing armrests and a gold spiral
pierced through the back: Shellby's Bench on the plaza, facing the Great Tree, and one each in the Woods (by Hoot, over the
path), the Peaks (over the river), on the Shores (by the root of Nell's Jetty, looking down it over the sea) and in the Meadow (before the windmill). `Sit · Bench`: Pip climbs up and sits on its edge, his boots dangling, his
hearts fill (the potions stay as they are) and the game saves. The first time "✿ Bench found" and a soft chime, and the spiral fills
with light from its middle out; a found bench glows from then on. From the seat, or from the map
anywhere outdoors in the same land, he can go to any bench he has found there, and to the Great Tree (another land: its jetty):
one second of drifting leaves. Not while something is chasing him (a creature that has noticed him, or one right beside him; those that potter about farther off do not matter), not from indoors, not mid-hop. On the other lands the last bench
he sat on is also where he wakes up when he gets dizzy; at home that is always the Great Tree.

**Lamplighter beacons** (S-082a). One on every isle; Duskwick's is the great lamp of the Tower, 2.4 times as large as the others, and dark until chapter 12. An eight-sided brass cage with round smoky
panes, a pointed cap and a little spiral on it, on a stone plinth. Kindled, its panes light one after the other, then a warm glow
opens round it and slowly breathes. A jetty has a small one on a post, which comes on at dusk; Wickhaven has eight more of these, its stilt lamps, which Pip lights in the Lamp Round (§9).

**What else the Lamplighters left** (S-082b; on Duskwick now, on the other isles as they open). All of it in the same pale stone,
with the gold spiral that means "this leads somewhere" on everything that does:
- **Ruins**: fluted pillars snapped at three heights, half an arch, a waist-high lamp-stand with an empty hook, and a ring of leaning
  kerb stones round a cracked slab, which Pip can walk over. Some can be looked at: a **curio** says `Look` or `Read` and what it is, gives a
  line or two and nothing else, as often as he likes.
- **A log niche**: a small stone arch in a wall with a candle stub and a rolled page. Its spiral glows faintly until the page is read.
- **A Hollow's door**: a round stone door with the spiral across all of it and a brass moth for a knocker. The little lamp over it burns once
  the Hollow behind it is done.
- **A root-gate**: one of Wenna's great roots, twelve metres long, breaks out of the ground in an arch that Pip, and
  whatever is after him, can walk under, and points the way home. In the knot at one end is a bark door, packed shut with earth. Open, amber
  light shows in its seams and along the root.
- **A star door**: dark blue stone with a moon and seven stars, dull by day ("The stars on it are asleep.") and twinkling at night. Shut for now.

## 12. Atmosphere and sound

- A day lasts 8 real minutes; a new game starts mid-morning. Sun, sky, fog and light colours change through dawn, day,
  dusk and night (never too dark). At night: the moon low over the horizon, stars, lamp pools, a soft light around Pip,
  fireflies, glowing windows and mushrooms, the lighthouse beam.
- The sky is painted: billboard clouds, sun and moon, horizon isles and a floating sky isle. Fog takes the sky's colour,
  differs per region (thicker in the woods, closer in boss arenas) and never hides the Great Tree or the landmarks.
- Ambience per region around the camera: falling leaves and morning light shafts in the woods, snowfall and breath puffs
  in the peaks, butterflies and pollen in the meadow, sea sparkles and gulls on the shores, dandelion fluff in the village.
  Water has shore foam, glints and wading ripples; feet leave prints in sand and snow.
- Sound is positional (direction, distance and a muffled sound behind you), with footsteps per surface, three swing
  sounds, a wind-up cue for every enemy and boss attack, region ambience beds, music per region and for bosses, music
  ducking in dialogue and the shop, and separate music, effects and ambience volumes.

## 13. Accessibility and comfort

| Setting (Settings tab) | What it does |
|---|---|
| Field of view, first and third person (View) | 80–115° and 75–100° horizontal |
| Third-person shoulder (View) | right, left or centre (X swaps) |
| Crosshair, size, colour; HUD size; minimap (View) | dot / dot + ring / off; small / medium / large; cream / bright yellow; 80–120 %; turns with you / north up / off |
| Graphics quality; dynamic resolution (View) | auto / low / high (low: lower resolution, no near grass, smaller shadow map, smaller textures); on / off |
| Mouse sensitivity, invert, raw input (Controls) | 0.25–4 ×; up / down and left / right, each on its own switch; pointer lock without OS acceleration |
| Arrow keys look around (Controls) | the arrow keys turn the view (WASD still walks); hidden on a touch-only screen |
| Controller look speed, invert, stick response (Controls) | 0.5–2 ×; up / down and left / right, each on its own switch (the arrow keys follow them when they look); linear / smooth / precise |
| Buttons (Controls · Controller) | the controller button of each gameplay action: Hop, Roll (hold: sprint), Swing, Use, Potion, View, Swap shoulder, Lock on, Lock on while held, Sprint on / off, Map. Confirm a row, then press a button; B / Start / Esc cancel (B binds instead while no action has it); Start and Home can't be bound; a button in use swaps the two. RT, D-pad ↓ / ↑ / → stay extra buttons of Swing, Potion, View and Swap shoulder only while those keep their default. Menus, dialogue, the shop and the map keep the standard layout (A confirm, B back, LB / RB tabs, D-pad / stick move). Always listed, so a pad can be set up before it is in use; Reset restores the defaults |
| Touch look sensitivity, left-handed buttons (Controls) | 0.5–2 ×; mirrors the stick and buttons |
| Swing assist, lock-on button, lock-on turns the camera, lock on to bosses by itself (Controls · Sword) | magnetism off / low / high / auto; press or hold; on / off; auto (pad and touch) / on / off |
| Camera drifts behind Pip, Pip faces where you look (Controls · Third person) | with a pad or touch the camera eases behind Pip while he runs (never near enemies); Pip strafes instead of turning |
| Music, effects, ambience; mute (Sound) | 0–100 % each |
| Motion comfort (Comfort) | one switch for a calm camera: no head bob, no roll, no FOV pulses or speed lines, no dizzy wobble; shake × 0.25, dips smaller. The full-screen hurt and white flashes stay at or under 20 % opacity (the low-health tint is steady and stays), and nothing in the scene flickers faster than 3 times a second: Pip's invulnerability shimmer (hands in first person, rim in third), the enemies' and guardians' wind-up glow and a guardian's dying flicker hold a steady glow instead; the Lamp Thief's flicker is one slow dip, and the picture of him does not ease in. On by default when the system asks for reduced motion; while the system asks, the HUD's part (no bobbing, the capped flashes) stays calm even with the switch off |
| Head bob, camera shake, speed effects, camera roll (Comfort) | each 0–100 % (roll on / off) |
| Look at whoever is talking; text speed (Comfort) | the view eases to the speaker in first person, and to Wenna's face at the pedestal in both cameras; slow / normal / fast typewriter |

Settings are stored per device, separate from the save, and survive a new game.

## 14. Performance budgets

| Budget (1920×1080, integrated GPU of the development laptop) | Target | WP7 sweep (before M01) | Checkpoint 1 (S-047, 2026-12-12) | Checkpoint 2 (S-087, 2026-12-24): home after chapter 7; Duskwick |
|---|---|---|---|---|
| Frame rate, worst eye-level view | ≥ 60 fps | 60 fps in all 72 sweep views (36 per view mode) | 59-62 fps in all 72 sweep views (rAF in headless Chromium on the iGPU) | 60-61 fps in all 72 sweep views |
| Main-pass GPU time | ≤ 8.5 ms median, ≤ 11 ms 90th percentile | median view 5.6 ms (first person) / 6.2 ms (third person); worst view 7.9 ms, worst 90th percentile 8.8 ms | median view 5.3 ms (first person) / 5.8 ms (third person); worst view 7.3 ms (`woods-S`, both cameras), worst 90th percentile 9.1 ms (TP `arena-peaks-N`); each view's best of two or three sweeps | home: median view 5.2 ms (first person) / 5.5 ms (third person), worst 7.9 ms (`woods-S`, both cameras), worst 90th percentile 8.4 ms (FP `meadow-E`), each view's best of three sweeps; Duskwick 4.2-6.2 ms, worst 90th percentile 9.4 ms (across the lagoon, one run) |
| Draw calls, main pass | ≤ 200 | - | ≤ 200: worst TP `arena-woods-S` 200, FP `arena-woods-S` 196; the boss fights' worst frame 199 (TP Frostbun; Captain Pinch's bubble volley was 205 before projectiles were instanced) | home 188 (TP, the evening village from its north side, back past the Tree; 219 there before the step's last fixes), no view of a grid over the island over 191; Duskwick 109 (TP, across the lagoon) |
| Draw calls (+ viewmodel + shadow) | ≤ 300 (hard 350) | ≤ 223 in the sweep; ≤ 231 in the M01 arena views during a fight (`docs/roadmap/progress.md`) | ≤ 230 (`arena-woods-S`); fights ≤ 224 | home 242, Duskwick 134 |
| Triangles | ≤ 1.3 M | ≤ 1.19 M | ≤ 1.09 M total, ≤ 0.96 M main pass (`arena-woods-S`) | home 1.27 M total (from the Woods, east over the island; 1.24 before), 1.06 M in the village; Duskwick 0.45 M |
| HUD CPU per frame | ≤ 0.3 ms (95th percentile) | in-page test `wp6` | 0.2 ms with the journal open on each tab (`wp6-heavy`), no long tasks | 0.2-0.3 ms with the journal open on each tab, no long tasks |
| Viewmodel pass GPU | ≤ 0.3 ms at rest and swinging | in-page test `wp2-heavy` | not re-measured | **0.35-0.36 ms**, over by 0.05 in both of two runs on a machine others were using; to be measured again on a calm one |
| First-sight shader hitches | none: every shader is compiled before the title | in-page test `wp7-hitch` | not re-measured | none: no new program at the first night, creatures, view switches or boss |

A dungeon room or a house has budgets of its own: ≤ 120 draw calls and ≤ 150 k triangles in any view, no shadow pass, 120 m of far plane, and at
most 150 ms to generate. Under the Roots draws at most 87 calls and 86 k triangles in its four fixed views, 104 and 89 k once Pip has his Lantern and has lit the lamps, 89 and 88 k with Sir Rollo busy in his hall; the
Nook at most 59 and 83 k (both cameras). On the island the evening village after chapter 7 is the fullest view, seen from its north side back over it: 188 main-pass calls in third person where it was 219 (S-087 draws far ground four chunks at a time, the six buildings as one, and whoever stands more than 30 m off in one
piece; ink that has faded out not at all). A test in `collect` holds the five fullest views to 200. A step that adds something to the village measures a grid of views again, since another one may have become the fullest. The Hollows, Duskwick's too, draw at most 52 calls and 59 k
triangles, the lighthouse 47 and 68 k, Puddle's Grotto 57 and 71 k.

**Duskwick with everybody in it** (S-094: the eight moths, Kinako and his boat, the stilt lamps lit, creatures about; the table's column is the land alone): its four fixed views draw at most 127 calls in the main pass and 165 in all, 0.48 M triangles, in 3.5 to 5.8 ms; the fullest place in the town, on a grid of views at
22:00, is the jetty's head with 146 and 185. Tests hold both: the town in `duskwick`, the four views in `realm`.

Checkpoint 1 was measured on hardware WebGL (`INPAGE_GPU=1`, Radeon RENOIR through ANGLE) with dynamic resolution
off and no menu open. Every checkpoint's full numbers are in `docs/roadmap/progress.md`.

A land has budgets of its own beside the views: at most 1.2 s to generate (Duskwick 0.63-0.78), 2.5 MB of art in its bundle (1.96), 24 kinds of instanced prop (23), and from an interior back to the island under 0.1 s (36-49 ms at the
lighthouse, 65-88 before S-087). From one land to another is 1.5 s of work at most: 0.6-0.7 to Duskwick, 0.8-0.9 the first time in a page (S-087b; until then 1.4 and 2.3, over the limit), and 1.3-1.5 home again. A painted card covers it for four seconds, and what a new land needs beyond that is made while Pip walks up the jetty, in slices of under 10 ms (one frame of 33 ms lost on 24 walks), and in the first second of the sea chart. The first download holds what the island needs, so that it plays offline from then on, and nothing else: **28.4 MB** of the charter's 30 (33.4 before S-087 left out the in-page tests and the spare art). Each land's art comes when the player first finds the way there.

How it holds: a 300 m far plane with fog full before it, distance culling and tree LOD, a near-grass radius of 20 m, one
2048² shadow map in a box ahead of the eye, point lights only at night, a device-pixel-ratio cap per quality (auto 1.5,
low 1.0, high 2.0) and dynamic resolution of the main pass between 0.70 and 1.0. No post-processing.

## 15. Save

One save slot in the browser (`starseed-isle-save-v2`): autosave every 30 s outside fights and at key moments (seeds,
chests, purchases, defeats). It keeps the island seed, Pip's place and look, hearts, gems, potions, sword, Starseeds
(found and placed), chests, defeated bosses, the shop heart, the ending, the time of day, visited regions, errands
(started or done) and their items found (rainbow shells picked up, parade lanterns lit), Miso's guardian plushies bought,
the guardian rematches won, the landmark secrets found, the story flags (`flags`, below) and your map marker. A save made mid-fight (a first fight or a rematch) resumes outside the
arena. Continue resumes there; Save & Quit returns to the title.

The schema lives in `js/save.js` (pure, unit-tested in `tests/save.test.js`). Every save carries a `v` field,
`SAVE_VERSION` (currently 9); the version comes from `v`, not from the storage key, which stays
`starseed-isle-save-v2`. Loading runs `loadSave(raw, seed)`: `migrate` applies the `MIGRATIONS[n]` steps
(version n → n + 1) up to `SAVE_VERSION` and rejects non-objects, saves without `seed`, saves newer than
`SAVE_VERSION` or with no migration path; then `normalize` fills missing fields from `freshState` and
clamps or coerces the rest (hp 1..maxHp, maxHp ≤ `CFG.maxHp`, potions ≤ `CFG.potionMax`, coins ≥ 0,
swordLevel 1 or 2, map fields always plain objects, position finite or null). A rejected save is treated
as no save. To change the layout: bump `SAVE_VERSION`, add a `MIGRATIONS[old]` step and a test for it.
`MIGRATIONS[2]` (v2 → v3, Clover's errand) is the first step: it keeps every v2 field and adds `errands: {}` (errand id →
1 started, 2 done) and `shells: {}` (rainbow shell id → true); `normalize` clamps errand states to 1 or 2 (0 and junk
dropped) and turns shells into flags. A build from before v3 treats a v3 save as newer, so as no save: if this ever has
to be reverted after release, ship a build that accepts v3 and ignores its extra fields rather than a plain revert.
Mayor Ribbit's parade needs no new version: its state is `errands.ribbit` and each lit lantern a flag in the same
`shells` map (the errand item flags: `lantern1`…`lantern4` beside `shell1`…`shell5`), so any v3 build loads it.
`MIGRATIONS[3]` (v3 → v4, Miso's guardian plushies) keeps every v3 field and adds `plushies: {}` (guardian id → true);
`normalize` keeps only guardian ids (`BOSSES` keys) set to `true`. As with v3, a build from before v4 treats a v4 save
as newer, so as no save. `MIGRATIONS[4]` (v4 → v5, guardian rematches) keeps every v4 field and adds `rematches: {}`
(guardian id → true once its rematch is won); `normalize` keeps only guardian ids, as flags. A build from before v5
treats a v5 save as newer: to roll the rematches back, keep the v4 → v5 step and drop only the gameplay.
`MIGRATIONS[5]` (v5 → v6, the landmark secrets) keeps every v5 field and adds `secrets: {}` (keepsake id → true once
found); `normalize` keeps only `SECRETS` ids set to `true`. A build from before v6 treats a v6 save as newer, so as no
save: to roll the secrets back, keep the v5 → v6 step and drop only the gameplay.
`MIGRATIONS[6]` (v6 → v7, the story flags) keeps every v6 field and adds `flags` (key → `true` or a finite number):
`bloom` when the ending was seen, and `calm:<id>` (1, 2, 3 in `SEED_ORDER` order) plus `handover:<id>` for each guardian
already beaten. `normalize` keeps a flag only when its key matches `FLAG_KEY` (`/^[A-Za-z0-9:_.-]{1,48}$/`, upper
case allowed for camelCase story flags) and its value is `true` or a finite number (0 kept); anything else is dropped.
The flags map is the one store every later story beat, seen line, gate and choice writes into, so they need no version
bump of their own; so far the game sets `calm:<id>` and `handover:<id>` at each handover (§8), `bloom` when the ending
finishes, and the Act I beats of §9a: `inst:1`–`inst:3`, `mem:<npc>:1`, `seen:hoot.star`, the counter `clock.day` and
`gate:home:thorn-<region>`. The Interlude (M09) lives in flags, items and quests alone, so it needed no new version either: `bloomDusk`, `wennaAwake`, `nellHome`, `lanternGot`, `rolloCalm`, `jettyOpen`, `ch7`,
`scene:<id>` for each scene played, `met:nell`, `seen:wenna.w<n>` and the counter `wennaLine`; the quest `mq-ch7`; the item `lantern`. Before migrating an older save, Continue copies its raw string, byte for byte, to a second key,
`starseed-isle-save-v2-bak` (overwriting any older backup), so a bad migration never loses the only copy; nothing reads
the backup yet. A build from before v7 treats a v7 save as newer, so as no save: do not revert v7 once released, ship
a fix forward.
`MIGRATIONS[7]` (v7 → v8, S-024; docs/roadmap/bible/systems.md#save-v8) keeps every v7 field and adds the realm Pip
is in, `realm: { id: 'home', spawn: null }` (`px`/`pz`/`facing` belong to `realm.id`), and the generic content
containers every later system stores its state in: `items` (id → count 1-999), `quests` (id → step 0-63 or `'done'`),
`abilities` (id → true), `travel` (`bench:<realm>:<id>`, `gate:<realm>`, `chart:<realm>` → true), `bestiary` (id →
times 0-9999) and `dungeons` (id → `{ keys, bigKey, map, compass, done, open, lit, blocks, state, rooms }`, R12 of
`docs/roadmap/steps/M05-M08.md`, S-052; a dungeon's opened chests are kept in `chests` as `'<dungeon>:<entity>'`).
`normalize` checks only shapes: every key matching `ID_RE` (`/^[a-z0-9_-]+(:[a-z0-9_.-]+)*$/`, at most 64 characters)
is kept, whether or not this build knows the id, so an unknown, renamed or lazily loaded id never deletes progress; it
never consults the content registries (`js/content/registry.js`, which serve the content lint). `bosses`, `plushies`,
`rematches` and `secrets` accept any `ID_RE` key beside the bare v6 ids; `visited` keeps `"0"`-`"4"` and
`"<realm>:<regionId>"`. A malformed realm becomes home with no saved spot (Pip lands at the Tree). Players reach
home, Cloudbell Gardens and, once Wenna is awake, Pip's Nook and Under the Roots, with the Lantern also Pinch's Lighthouse, home's two Hollows and Puddle's Grotto, and from the end of chapter 7 Duskwick and its two Hollows (the debug realms are entered and Continued in only on a `?debug=1` load; elsewhere
their saves start at the Tree): a save from any other realm (a newer build's) starts at the Tree for that session
and keeps its realm and spot in the save. Do not revert v8 once released either.
`MIGRATIONS[8]` (v8 → v9, S-071; docs/roadmap/bible/systems.md#save-v9) keeps every v8 field and adds `collect`, one map per
collectible kind: `acorn`, `bottle`, `log`, `petal`, `vista`, `hollow` and `dream` (id → true), `fish` (species → times caught,
1-999) and `dash` (course → best time in tenths of a second, 1-36000). The key patterns are `COLLECT` in `js/save.js`;
`normalize` drops any other key, value or kind, and marks the shipped keepsake bottle as number 12 of the Bottle Chain
(`collect.bottle['home:12']`) on every load of a save that has found it. The others the game gives so far are Hoot's
five vistas (S-076, S-086b), the four Hollows (S-073, S-093) and their three petals (S-072), and Duskwick's bottle and the four Lamp Logs (S-086b, S-091, S-093b). The same version widens the heart clamp, `CFG.maxHp`, from 20 to 32 HP (16 hearts): it is headroom, Pip can
still reach only nine hearts in this build. The three petals there are (`collect.petal`) are not yet a heart, and the hearts petals make are `maxHp`: no new version. A build from before v9 treats a v9 save as newer, so as no save, and would otherwise cut its hearts: once released,
v9 is fixed forward, never reverted.

Three optional fields came without a version bump (`normalize` keeps unknown fields). The first-person build added two: `pitch`,
the look angle, which `Game.startSession` restores clamped; and `controlsV`, the version of the controls card the
player has seen. A save whose `controlsV` is older than `CONTROLS_V` (`js/game.js`) shows the controls card once more.
The third is `py`, the height of Pip's feet, saved only in a land with decks (Duskwick, S-084b): Continue puts him back on the floor he was on, up on the Tower's stair or under a boardwalk.
