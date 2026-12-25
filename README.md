# Starseed Isle

A cute, cosy open-world adventure for the browser, played in first person with an over-the-shoulder third-person view
(Three.js r187, vendored). The Great Tree has lost its three Starseeds to three grumpy guardians. Help Pip, a tiny kid in
a leaf-green fox-eared hood, explore Starseed Isle in any order, beat Grumble Shroom, Captain Pinch and Frostbun, and
bring the seeds home so the tree can bloom again.

**Play it:** https://omertekin2002.github.io/game/

## Run it

The game uses native ES modules and must be served over HTTP (opening `index.html` from disk does not work):

```sh
bun run start                 # runs tools/serve.mjs, a zero-dependency static server → http://localhost:8080/
# or
node tools/serve.mjs 8080
# or
python3 -m http.server 8080
```

No build step and no runtime dependencies. It needs a browser with WebGL2.

### Publishing (GitHub Pages)

`.github/workflows/pages.yml` publishes the game to https://omertekin2002.github.io/game/ on every push to `main`
that changes more than Markdown, `docs/` or `tests/` (and on demand from the Actions tab via *Run workflow*). It runs `node tools/build-pages.mjs` (it needs Bun on the PATH),
which copies only the runtime files (`index.html`, `styles.css`, `manifest.webmanifest`, `assets/`) into `_site/`,
bundles the code with `bun build` (minified ESM: `js/main.bundle.js` and its chunks, three.js included, the debug tests a
chunk loaded only with `?debug=1`; the world worker as `js/world-worker.bundle.js`, whose worldgen chunk loads only when
IndexedDB has no cached World; `js/audio.js` minified), points `index.html` at the bundle, and fails if a referenced file
is missing or a path is root-absolute (`/assets/...`); the game is served from the `/game/` subpath, so every path must
stay relative. Neither `js/`'s source modules nor `vendor/three/` ship: `bun run start` keeps serving them unbundled. It then writes the service worker `_site/sw.js` (from
`tools/sw-template.js`, with the core precache list, one bundle per `assets/realms/<realmId>/` directory and a version
hashed from their contents), adds the marker that lets `js/pwa.js` register it to `_site/index.html`, and fails if a
web-manifest icon or a precache entry is missing or root-absolute, a file is in neither core nor exactly one bundle,
core is over 40.0 MB or a bundle over 2.5 MB. It prints core's size (about 28 MB; over 30 it warns) and each bundle's, and what ships but is not downloaded up front (the in-page tests, spare art). A realm's bundle is
cached when the game first sees a portal to it or enters it, not at install. Pull requests run the same build and checks
without deploying. The repo's Pages source must be set to **GitHub Actions**.

### Install / offline

The published game is an installable web app: Chrome, Edge and Android offer *Install*, and Safari offers *Add to
Home Screen*. It opens full screen with the starseed icon (`manifest.webmanifest`; the icons in `assets/ui/app-icon-*.png`
come from `node tools/make-app-icons.mjs`). After one online visit, the home
island is stored in the browser (about 28 MB), so the game loads without a network, `?seed=` and the other URL flags included.
The art of a land or a cave of its own is stored once the game has seen the way there. A new deploy reaches players on
their next load at the latest. Only files that changed are downloaded again, and the old copy is deleted. Only the
Pages build has a service worker: `bun run start` and the tests never register one, so local development never serves
stale files. `?nosw=1` skips the service worker and removes an installed one with its stored files, as an escape hatch
if a bad version is stuck.

## Two views

First person is the default: you see through Pip's eyes, with his hands and sword at the lower right. Press **V** (pad
**RB**, touch **View**) at any time but in the middle of a story scene to switch to the third-person view over Pip's shoulder, and back. The view is a
setting, so it is remembered on this device; phones held upright start in third person. In third person, **X** swaps the
shoulder and the mouse wheel moves the camera closer or further.

Click the game to capture the mouse; **Esc** releases it and opens the pause menu, and Resume captures it again (when the
browser wants one more click, a "Click to play" veil asks for it). Without pointer lock (some browsers, `?nolock=1`),
hold the right mouse button and drag to look. Every on-screen hint shows the keys of
the device you used last.

## Controls

| Action | Keyboard + mouse | Gamepad | Touch |
| --- | --- | --- | --- |
| Look | mouse | right stick | drag the screen |
| Move | W A S D / arrow keys | left stick | floating stick on the left (right when left-handed) |
| Swing (3-hit combo, the third is a big chop) | left click / J | X / RT | Swing |
| Hop | Space | A | Hop |
| Roll · keep holding to sprint | Shift / K | B (L3 toggles sprint) | Roll (hold) |
| Talk / read / open (look at it first) | E / F / Enter | Y | Use (shows the verb) or a quick tap |
| Lock on | Q / middle click, or hold the right button | R3, or hold LT | Lock (near enemies) |
| Potion | R | LB / D-pad ↓ | Potion |
| First ↔ third person | V | RB | View |
| Shoulder swap · camera distance (third person) | X · mouse wheel | D-pad ← → | — |
| Map (click it to drop a marker for the compass) | M / Tab | Back | Map |
| Tool (use the equipped tool, shown in the slot at the bottom right) | T | D-pad ↑ | Tool (once you have a tool) |
| Hoot's Field Notes (the journal: Quests, with Track, Show on map and Ask the Tree for a nudge, then the plain answer; Items, where picking a tool equips it) | L | on the map card, RB | Notes |
| Pause (Resume, Settings, Controls, Map, Field Notes, Chat log, Save & Quit) | Esc / P | Start | Pause |
| Menus | ↑↓ choose · ←→ change · Enter / E / Space confirm · Esc back | stick / D-pad · A · B · LB / RB tabs | tap |

The keyboard keys above are the defaults. **Settings → Controls → Keys** rebinds the key of every action except Pause:
confirm a row, then press the new key (Esc cancels; a key another action uses swaps the two). The arrow keys, Enter, Esc /
P and the mouse buttons always keep working; K, F, Tab and Right Shift work only while their action keeps its default
key. Hints, prompts and the controls card show the keys you chose, and Reset on the Controls tab restores the defaults.

The gamepad buttons above are the defaults too. **Settings → Controls → Buttons** rebinds the button of every gameplay
action (Hop, Roll, Swing, Use, Potion, View, Swap shoulder, Lock on, Lock on while held, Sprint on / off, Map, Tool): confirm a
row, then press the new button (B or Start cancels, and so does Esc; a button another action uses swaps the two, so to
put an action on B, rebind the action that has B now; once no action has B, B simply binds). Start always pauses, and the menus, dialogue, the shop and the
map keep the standard layout whatever you bind: stick / D-pad move, A confirms, B goes back, LB / RB switch tabs. RT,
D-pad ↓ and D-pad → work only while Swing, Potion and Swap shoulder keep their default button; D-pad ↑ is the Tool, and
becomes View's second button again if you move the Tool elsewhere. Reset on the Controls tab restores the default buttons
as well.

The compass at the top points at the next guardian (over the bridge first while the river lies between, or at the altar
by the Great Tree while you carry a Starseed), with the distance; that goal, your map marker and the Great Tree stay pinned at its edge while they are behind you. Red
chevrons at the screen edge warn of an attack winding up off screen. On touch the controls step aside during dialogue,
menus and cutscenes, and a tap anywhere continues.

## After the bloom

Act One now ends at the bloom, with a question on its last card: far across the water, the lights are going out. At
dusk the Great Tree wakes. She remembers her name, asks Pip to find out who is putting the lights out, and opens a green
door in her roots, on the north side. Behind it lies chapter 7, **Under the Roots**: Pip's own room, a stair down into the
first dungeon with its keys, blocks and shy creatures of the dark, a big chest with the **Glowbud Lantern** in it, and Sir
Rollo, who has rolled the tunnels flat for forty years because nobody told him to stop. Nell Pelliwick is home from past the
reef, and Mayor Ribbit has a speech to make about her jetty. An island that has already bloomed goes on from there: come to Sprout
Village in the evening. With the Lantern in hand, look again at the door of Pinch's Lighthouse, at the fairy rings in the Woods and down the
village well. Then ask Nell about **Duskwick**, chapter 8: the *Dandelion* takes Pip over the water to a sleepy town of moths on stilts, whose eight lamps want relighting before anybody wakes, to old
Granny Wick and her chart of the Wide Blue, past the Floating Bazaar of Miso's twin brother ("limited edition!!"), and up the outside of a tower whose door is locked from the inside. To be continued ✿

There is more to find on the way. Behind each fairy ring's door is a **Hollow**, a small dark puzzle in two parts with a **heart petal** at its
end (six petals make a heart). Under the well lives Puddle, the smallest frog on the isle, who has lost something. Up in the lighthouse a shelf waits
for twelve bottles. The Field Notes' **Completion** tab lists what is left, land by land, and never says where.

## Fly with Nori

After Shellby’s welcome, look for the **Sky ride** bell to the right of the Great Tree as you face it from the plaza.
Use the bell to board Nori, the blue sky ray. Nori flies the Bellwind circuit on her own. You can enjoy the scenery
or steer through the golden rings to play a melody. Look out for the koi airship off the west coast.

| In the air | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Steer left or right, climb or dive | A / D, W / S | Left stick | Floating stick |
| Boost | Hold Space | Hold A | Hold Boost |
| Land early | E | Y | Land |

The ride uses your Move, Hop and Use bindings. Ring **all 18 chimes in one lap** to earn a permanent crown for Nori.
Only completed laps count towards your best score. Landing early or choosing Save & Quit mid-flight brings Pip back
to the bell with the previous record intact. The ride is optional and has no effect on story completion.

### Cloudbell Gardens

Finishing any lap, perfect or not, earns a boarding pass. After that, the village bell offers a direct trip to
Cloudbell Gardens: five floating islands joined by bridges. Ring the Peach, Iris and Mint flower bells, then play the
star harp in the central observatory to call Luma, the sky whale, for a short song. You can skip it. The reward is saved
as soon as the song starts. It gives Nori a star-patterned mantle and unlocks a flower crown for Pip. The gardens have
their own sky chart on the map. Board Nori at the return dock to fly home with your village waypoint and Starseed
progress unchanged.

### Sledding with Frostbun

After the ending, a post with a rack of tea trays stands outside Frostbun's arena in the Frostcap Peaks, and a Sledding
Times board goes up on the plaza. **Use** the post to ride down through eight flag gates against Frostbun's time.

| On the tray | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Steer | A / D | Left stick | Floating stick |
| Push off (as often as you like) | Shift | B | Boost |
| Hop off | E | Y | Off |

A missed gate adds two seconds. Your best time and the three rewards are saved; hopping off or quitting half-way costs
nothing. The post at the bottom takes Pip back to the top.

### Hoot's vistas

Three little easels with an owl on top stand where a view opens: past the Peaks bridge, on the first islet off the Shores and by the
pond in the Woods. Stand by one, look past it at the view and press **Use** (E, gamepad Y, touch Use) to sketch it: five gems, once
each. Every sketch is pinned to Hoot's Board at the edge of the plaza, with his caption, and kept in the Field Notes' Lore tab.

### Sprout Village market

Two finches keep stalls beside the plaza. Fig gives Pip a sunpear once per in-game day, which restores one heart. If
your hearts are full, Fig keeps it for later. Tansy runs a fitting room where you can turn Pip around and try flower
crowns. Luma's starlight crown unlocks after the harp. Your chosen crown also appears on Pip's wrist in first person,
and it is saved with your game.

## Settings worth knowing

Open Settings from the pause menu or the title.

- **View**: first or third person, field of view for each (first person 100°, third person 90° by default), crosshair
  style, HUD size, minimap (turns with you, north up, off), graphics quality and dynamic resolution.
- **Controls**: mouse, controller and touch sensitivity, mouse and controller inversion (up / down and left / right),
  "Arrow keys look around", the keyboard keys of every action (Keys), the controller buttons of every action (Buttons), left-handed touch
  buttons, swing assist, lock-on as press or hold, "Lock-on turns the camera", "Lock on to bosses by itself", and for
  third person "Camera drifts behind Pip" and "Pip faces where you look".
- **Sound**: music, effects and ambience volumes, mute.
- **Comfort**: "Motion comfort" (one switch for a calm camera: no head bob, roll or speed effects, softer shake, and
  dimmer full-screen flashes; the fast flickers in the scene, such as the invulnerability shimmer and the enemies'
  wind-up glow, hold steady instead; on by default when your system asks for reduced motion), head bob, camera shake, speed
  effects, camera roll, "Look at whoever is talking", text speed.

## What's in the box

- A deterministic 360 m island: Sprout Village with the 19.8 m Great Tree, Whispering Woods (north), Frostcap Peaks
  (east), Sunny Shores (south) and Bloom Meadow (west), each with a landmark you can see over the trees.
- Seven enemy types that always telegraph their attacks, four boss fights, seven villagers and a small frog in the well, a dungeon, a shop, 14 chests (4 heart
  containers), a day / night cycle, positional sound, autosave.
- Two villager errands: once Captain Pinch is beaten, Clover asks Pip to find five rainbow shells on the Sunny Shores, and
  rewards him when he brings them back; after the bloom, Mayor Ribbit's parade has Pip lead him around Sprout Village
  past four paper lanterns, which light up as they pass and stay lit.
- Something to spend spare gems on: once the Heart Container and the Shiny Sword are sold, Miso stocks a plushie of each
  guardian Pip has beaten (80 gems each), and every one bought sits on her counter.
- The Catchers' handover: the first win over each guardian (Grumble Shroom, Captain Pinch, Frostbun) ends with it
  sitting down, dizzy, to say why it kept its Starseed and hand it over (the seed item-get follows). Each stays sitting in
  its open arena until the bloom, with `Talk` for a word or two; the scene can be skipped by holding Use (on a touch screen, a finger anywhere). At the bloom
  the three stand at the plaza edge and watch the Great Tree flower, then nap in their arenas for the rematches.
- Guardian rematches after the bloom: the three guardians nap in their arenas again. Walking in wakes nobody; aim at one
  and press Use (`Wake`) for a friendly but harder rematch: 1.25× HP, enraged sooner, the same moves. The first win
  against each gives 40 gems; no Starseed drops.
- Four landmark secrets: a small keepsake is tucked against each region landmark (a glowing acorn at Grumble's Crown, a
  humming crystal stone below the Summit Crystal Cairn, a message in a bottle at Pinch's Lighthouse, a seed pouch at the
  Meadow Windmill), on the side away from its path. Nothing points at them: each twinkles faintly only within 6 m. Use
  reads it like a sign and gives 25 gems, once. Digby drops a hint once the first Starseed is home.
- The guardians' kind reasons, seen before each fight: three little unlit night-lights in a row by the Woods arena sign,
  a brass spyglass on the lighthouse gallery pointing out to sea and a chalk tally of nights on its door, a tiny knitted
  scarf on a rock and a snow cradle near the Peaks arena. Look (Use) at the night-lights, the chalk marks or the snow
  cradle for one line each; reading gives nothing and sets nothing.
- Thornvine: four knee-high rings of purple bramble, one in each wild region, each closed round a little gem pouch on a
  stump. The starter sword bounces off ("Too tough for this sword."); the Shiny Sword cuts one in three hits and it
  withers away for good. Walk in and Use the pouch for 15 gems, once. A dry rustle plays when one is near, and Miso drops
  a hint once you own the Shiny Sword.
- Healed regions: each Starseed placed on the pedestal changes its region for good, with a soft sound and no camera.
  The Woods' three fairy rings glow bright and glow-moss covers Grumble's Crown; Pinch's Lighthouse lamp burns and its
  beam sweeps by day as well as by night; a warm spring steams beside the Peaks arena, and at night the Summit Cairn's
  crystal pulses and hums when Pip is near.
- A completion tracker on the pause menu and the map card: chests opened, heart containers (the four heart chests and
  Miso's shop heart), guardians beaten, regions visited, Starseeds home, errands done, Miso's guardian plushies bought, guardian rematches won and landmark secrets found (0/4), each as found /
  total with a ✓ when full,
  plus the whole game's percentage (★ 100% when everything is found). The Field Notes' Completion tab lists what is left land
  by land, from totals generated out of every realm (`js/realms/stats.js`; run `node tools/realm-stats.mjs` after a change
  that adds something to find).
- Art: 2D sprites and painted cards in `assets/`, GLB models listed in `assets/manifest.js`; anything missing falls back
  to a procedural version.

Design: `docs/DESIGN.md`. Code contract: `docs/ARCHITECTURE.md`, with per-area detail in `docs/wp/`.
Roadmap and game bible: docs/roadmap/README.md.

## Tests

```sh
bun install
bun test             # unit tests: world generation, content tables, shop stock, the gem ledger (prints what the game pays against what it sells), the playtime model (`node tools/hours.mjs` prints the hours, `--planned` for the whole roadmap), save schema, completion tally and the generated totals (`js/realms/stats.js`), settings, key bindings, dynamic resolution, music track validation
bun run test:smoke   # headless Chromium: New Game, completion tracker, Continue a v2 save (migration + untouched backup) and a v8 save in Pip's Nook, stored settings, no service worker; fails on any error
bun run test:skyride # keyboard and touch flight, pause, landing, Save & Quit, perfect lap and persistent crown
bun run test:pwa     # headless Chromium on the Pages build under /game/: install, offline play, an update, ?nosw=1
bun run test:opening # headless Chromium, real input only: New Game, Shellby's intro, then look, walk and swing until the first-run coach marks are done; desktop (keyboard + mouse) and a portrait phone (taps, swipe, stick, Swing); checks the portrait objective line keeps "N m" whole; fails on any error
bun run test:playthrough  # headless Chromium: New Game → three guardians (Clover's shell errand after Captain Pinch) → Starseeds on the pedestal → ending → free roam → Ribbit's lantern parade → Miso's plushies bought through the shop → a guardian rematch (Wake with Use, win) → the four landmark keepsakes (one before the bloom) → Save & Quit, reload and Continue; fails on any error
bun run test:inpage [suite[:k/n] …]  # headless Chromium: the in-page suites (next section) by name (optional :k/n shard; --list prints the tests instead), or every non-heavy one with no names; one line per test, fails on any failing test or error
bun run test:chapter <id> | --group <g> [--shard k/n] | --record  # headless Chromium: a chapter played from its start save (tests/fixtures/chapters/<id>.json), or every chapter of a CI group; --record writes the chain of saves anew; ch0 is test:playthrough
```

`tests/assets.test.js` audits `assets/manifest.js` in pure JS (no Python/Pillow required): every key's files exist and
stay within their size limits, atlas JSON cells fit their images, realm tags match the files' folders, and every key has
a fallback in `js/realms/fallbacks.js`. `SMOKE_QUERY='noassets=all' bun run test:smoke` is the smoke test with no art.
The browser tests need Playwright's Chromium once: `bunx playwright install chromium`. On failure they save a
screenshot to `test-results/` (the PWA test builds its site into `test-results/pwa-site/`). CI
(`.github/workflows/ci.yml`) runs 33 jobs on pushes to `main` and pull requests (not for changes to Markdown or `docs/`
only): `unit`, six `e2e` jobs (`smoke`, `opening`, `skyride`, and `chapters` in three), `pwa`, `playthrough`, and 24 `inpage` jobs (`core-wp1-wp3`,
`wp4-wp7`, `wp8-wp9-act1`, `bosses`, `story-species-journal` plus `journal-layout` again at `390x844` with
`?noassets=all` and at `667x375` (four of its tests at two sizes more), `realm` in three shards, `tools`, `dungeons` in four, `act-home`, `duskwick` in four, `travel` with `travel-layout` at two sizes (the shops' counters at two more), `collect` at `1920x1080` and at `390x844`, and `wenna` in three shards
with `wenna-layout`, the latter again on the same two phones); heavy suites stay out of CI. Shards are balanced
by the tests' measured times (`tests/inpage-times.json`; `node tests/inpage-times.mjs <CI log>` rewrites it). Software WebGL's time is
mostly pixels, so all but `e2e` and the `wp` jobs set `TEST_DPR=0.5`, which draws the 3D canvas (and the map card) at half its resolution.
The push of a PR's merge commit to `main` runs only `unit`
(the PR's run covered the merge); Playwright's Chromium is cached between runs.

Chapters (`tests/chapter.mjs`, S-030): each chapter is a spec in `tests/fixtures/chapters/<id>.json` (`id`, `start` (a
save fixture), `realm`, `spawn`, `steps`, `expect`). The runner loads the start save, Continues, runs the steps (`talk`,
`use`, `sail`, `lamps`, `warpTo`, `realm`, `killBoss`, `flag`, `wait`, `scene.skip`, `card`, `see`, `assert`) through the real frame loop, and compares
`expect` with the saved end state; a mismatch prints one line per field. A passing run writes its end save to
`test-results/chapters/<id>-end.json` and holds it (all but Pip's place, his look and the clocks) to the committed `tests/fixtures/chapters/<id>-end.json`, which `bun test`
(`tests/chapters.test.js`) checks against the next chapter's start (`ORDER.json` order) on flags, items, quests, seeds,
collect and realm. A change that is meant to move them writes the chain anew with `--record`. Today there are the `sandbox` chapter (what it plays, a realm swap and the walk-in portal home, is the `realm` in-page
suite's too), Act I as `ch1` (New Game and Shellby's intro), `ch2`-`ch4` (a Catcher each, in the order Woods, Frost, Sea), `ch5` (the bloom and its card) and
`ch6` (I.6 at dusk), `act1-orders` (the other two orders in which each Catcher comes first once), and `ch7`, the whole of chapter 7: its banner, the Nook, the Lantern, Sir Rollo, the Heartwood, the root lift, Nell, Mayor Ribbit's speech and the sea chart. `ch8` is the first of Act Two: the crossing, Flick, the Lamp Round, Granny Wick, the Tower's door and stair, and her report. CI's three `chapters` jobs run
them all (`node tests/chapter.mjs --group act1 --shard 1/2` and `2/2`, `--group act2a`).

`test:inpage` runs the in-page tests described in the next section, which also run by hand from the browser console.

## Debug and in-page tests

Add `?debug=1` to the URL (for example `http://localhost:8080/?debug=1`). Then <kbd>`</kbd> toggles the overlay (FPS,
draw calls, triangles, position, view), and while it is on: `1`–`5` teleport (village / woods / peaks / shores /
meadow), `G` +100 gems, `H` heal, `B` jump to the nearest unbeaten boss arena, `N` +3 hours, `C` collider gizmos.
Without `?debug=1` these keys do nothing.

| URL flag | Effect |
| --- | --- |
| `?debug=1` | debug overlay, debug keys, in-page tests |
| `?view=fp` / `?view=tp` | start in that view for this page load |
| `?seed=1234` | generate another island |
| `?nolock=1` | no pointer lock: drag to look |
| `?fixed=1` | manual clock: frames advance only through the debug API |
| `?noaudio=1` | silence every audio call |
| `?noassets=textures,models,hd,…` | pretend art is missing (sections, `hd`, `all` or single keys) |
| `?atmofog=0` | three.js's plain fog instead of the sky-coloured fog (comparison only) |
| `?nosw=1` | published build only: no service worker; removes an installed one and its stored files |

Console helpers live on `G.debug` (full list in `docs/ARCHITECTURE.md` §17), for example `teleport(x, z, yaw?, pitch?)`,
`pose('woods')`, `spawn('slime', 4, 0)`, `setTime(21)`, `toBoss('peaks')`, `killBoss()`, `giveSeeds()`,
`setView('tp')`, `cutscene('ending')`, `hud(false)`, `await perf()`, `info()`, `give('lantern')`, `items()`, `equip('lantern')`. To test the landmark secrets,
`standAt('secret', i)` puts Pip in front of keepsake `i` of `G.world.secrets` (0 acorn, 1 stone, 2 bottle, 3 pouch) aimed
at it, so Use reads it; `G.game.S.secrets` holds the ones found (the tracker's Secrets chip counts them).
`standAt('reason', id)` does the same for a guardian's reason (`G.world.reasons`, e.g. `'home:reason-grumble-2'`).
`collect.place('bottle', 1, x, z)` or `collect.place('log', 4, x, z)` puts a Bottle Chain letter or a Lamp Log there to be found.
`thorns()` lists each thornvine ring of `G.world.thorns` (cut, hits, blocking, pouch opened, position).
To write a dungeon or a house interior, follow `docs/ARCHITECTURE.md` §9b.10.
In a dungeon (`G.debug.realm('sandbox_dungeon')`), `dungeon.state()` shows its keys, doors, plates and chests,
`dungeon.press('r2:P1', true)` holds a plate down (`null` lets go), `dungeon.open(id)` opens a door for good,
`dungeon.give('key')` / `give('bigKey')` puts a small key or the Root Key in Pip's pocket and `dungeon.warp('r3')` puts
Pip in a room. `dungeon.waves()` shows the room waves alive this visit, the rooms cleared and the doors sealed.
`dungeon.push('r2:b1', 'S')` pushes a block one tile (false when it can't move) and `dungeon.hit('r1:s1')` hits a switch.
`G.debug.realm('sandbox_dark')` is a second one with wall-lanterns, glowbud doors and dark rooms: `give('lantern')` first,
then T raises and lowers it (or `lantern(true)` / `lantern(false)`), and `dungeon.kindle('r1:l1')` lights one from anywhere.
`dungeon.species('dimling')` before entering makes its wave a Dimling, which only light makes solid (`null` puts the map's own
species back).
Sir Rollo waits in Under the Roots: `G.debug.realm('under_roots')`, `dungeon.open('r7:B1')`, `dungeon.warp('r8')`; in the fight
`G.debug.actors.boss('roll')`, `('pebbles')` or `('sulk')` picks his next move, and `G.debug.killBoss()` ends it. Leave the dungeon after his
handover and come back, and he naps: Use wakes him for his rematch.
`G.debug.gates()` lists a land's tool gates, `G.debug.prizes()` the 24 things its prize chests hold (S-086a),
`G.debug.acorns()` its Sleeping Acorns and whether they are near, awake or snoring (S-086b); `G.debug.vistas.go('duskwick:v1')` stands Pip at an easel.
`G.debug.actors.spawn('sizzle_beetle')` and `spawn('coco_clonk')` put Duskwick's two creatures 4 m ahead of Pip anywhere (the
`sandbox` has the room for a charge). `G.debug.mote.place('cloaked')` puts the Lamp Thief 3 m ahead (`'open'`, `'bright'` for his other forms; `.pose('startle')`
on what it returns makes him jump, `G.debug.mote.clear()` takes him away). `G.debug.mote.trace(x, z)` lays one of his traces there, a scrap lamp on a toasted spiral; `mote.traces()` says which note each holds,
`flags.set('beacon:archwater', 1)` moves on to the next, `mote.untrace()` clears them.
`G.debug.realm('sandbox_cottage')` goes inside the test cottage (a home interior); its door is the house front in
`G.debug.realm('sandbox', 'cottage')`. `G.debug.flags.set('wennaAwake', true)` shows the root door on the Great
Tree's north side (`G.debug.realm('home', 'nook_door')` stands before it) and wakes her: Talk at the pedestal, Ask the Tree in her
voice, her hum near by (`G.debug.wenna()` reads the state; `lanternGot` and `ch8` move her lines on). To see her wake (I.6), stand in the village on a bloomed
save and `G.debug.setTime(17.3)`: the first dusk comes a moment later (`G.debug.scene.skip()` skips it, the Lore tab plays it again). `G.debug.flags.set('nellHome', true)` brings Nell to her door
(`G.debug.standAt('nell')`; `G.debug.give('lantern')` and `G.debug.quest.set('mq-ch7', 4)` give her something to look at). One step on (`quest.set('mq-ch7', 5)`) Mayor Ribbit
calls Pip to the beach, and `G.debug.warpTo('jetty')` starts his speech; `G.debug.flags.set('jettyOpen', true)` puts up Nell's Jetty without it (`G.debug.jetty()` reads what is in the picture,
`G.debug.realm('home', 'jetty_end')` stands at its end, by the mooring post that opens the sea chart); `G.debug.realm('nook')` goes straight into Pip's Nook;
`G.debug.flags.set('lanternGot', true)` opens the Keepsake Hollow beside it and the lighthouse's door on the Sunny Shores
(`G.debug.realm('home', 'lighthouse_door')` stands before it, `G.debug.realm('lighthouse')` goes in: up the stair is the bottle
shelf, filled from `G.game.S.collect.bottle`), and the open stair (or
`G.debug.realm('under_roots')`, `?debug=1&realm=under_roots`) leads into the first dungeon, Under the Roots: `G.debug.give('lantern')`, then
`G.debug.dungeon.warp('r7')` stands Pip in the Glow Pit, and `G.debug.dungeon.open('r8:D1')` opens the door its boss will.
`await G.debug.dungeon.solve('under_roots', { to: 'r10:s1' })` plays the solution up to the Wick Wheel, for a look at what it does (leave `to` out for all of it).
`G.debug.travel.sit('b1')` sits Pip on Shellby's Bench, `b2` to `b5` on the other four Lamplighter benches of the island (from where he
stands), and `.go('b2')` travels to a found one. `G.debug.realm('sandbox')` has two more, and a beacon: `G.debug.kit.beacon(true)` kindles it, `false`
puts it out. Along its shore stand one of each other piece of the kit, a curio to Look at and a practice keepsake; `G.debug.kit.open(true)` opens the
root-gate, `.read(true)` takes the page from the log niche. `G.debug.flags.set('jettyOpen', true)` puts the World tab on the map card, `G.debug.give('chart')`
its painted chart, and the flags `ch7`, `ch8`, `ch13`, `ch14` list the lands on it. `G.debug.chart.open('sandbox')` (or `'duskwick'`) opens a hidden land on the sea chart for this
page, so that **Sail · the Dandelion** at the end of the jetty goes there; `await G.debug.chart.sail('sandbox')` sails at once, and the bollard on the other side leads home.
What only the first voyage to a land in a page costs is made ready while Pip walks up the jetty and under the chart (S-087b): that voyage is 0.8 s of work under its card, later ones 0.6, of the 1.5 s allowed. `G.debug.chart.ahead()` shows how far it is and its
longest slice.
With the Lantern (`G.debug.give('lantern')`) two fairy rings in the Woods have a door in their stump: `G.debug.realm('home', 'hollow_1')` stands before the
first, and the lit Lantern opens it. `G.debug.realm('hollow_home_1')` and `'hollow_home_2'` go straight into the Hollows; `G.debug.hollow.state()` shows their
doors and the prize. Duskwick's two are behind its round Spiral doors, at `G.debug.realm('duskwick', 'hollow_1')` and `'hollow_2'`, or straight in with `G.debug.realm('hollow_duskwick_1')` and `'hollow_duskwick_2'`.
`G.debug.flags.set('ss07.peeked', true)` hangs the rope in the village well, and `G.debug.realm('puddles_grotto')` goes straight down into Puddle's Grotto (S-077; with the Lantern); `G.debug.grotto()` shows what his story has changed there and in the well.

In-page tests (`docs/ARCHITECTURE.md` §18) run in the page itself, with `?debug=1`, from the browser console:

```js
await G.debug.test.run('all')       // every regular suite; returns { pass, fail, ms, results }
await G.debug.test.run('wp6')       // one suite
await G.debug.test.list()           // suite names, test counts, which are heavy
```

`'all'` runs `smoke`, `look`, `feel-basic`, `save-migrate`, `wp1` … `wp9`, `act1`, `story`, `journal`, `realm`, `species`, `bosses`,
`tools`, `dungeons`, `act-home`, `duskwick`, `travel`, `collect`, `wenna` and `wenna-layout`. Heavy /
opt-in suites run only by name: `journal-layout`, `travel-layout`, `wp1-heavy`, `wp2-heavy`, `wp3-heavy`, `wp4-matrix`, `wp5-heavy`,
`wp6-heavy`, `wp7-hitch` (first thing in a fresh page), `wp7-sweep`, `wp8-perf`, `wp9-heavy`, `bosses-perf`, `bosses-heavy` (Sir Rollo's balance: 50 fights by bots); the GPU
ones are meant for a 1920×1080 window. The tests restore your save and settings when they finish. A few timing checks
(`wp7-hitch`, the viewmodel GPU time) can fail on a busy machine; rerun them on an idle one. A perf checkpoint runs them
headless on the machine's GPU: `INPAGE_GPU=1 INPAGE_VIEWPORT=1920x1080 INPAGE_JSON=1 node tests/inpage.mjs wp7-sweep`
(`INPAGE_GPU=1` asks Chromium for hardware WebGL, `INPAGE_JSON=1` keeps the full results in `test-results/` on a pass,
`INPAGE_OPTS='{"modes":["tp"]}'` passes a heavy suite its options; CI never sets them).
