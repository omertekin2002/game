# Starseed Isle — architecture

The code contract of the game as it is now: how a frame runs, which object owns what, and the interfaces a change has
to respect. Each section links to a detail file in `docs/wp/` that holds the measurements, tuning history and edge cases
of that area; this file states what is true and where to look. When you change an interface, update its section here
and the detail file.

Starseed Isle is a first-person game with an over-the-shoulder third-person view. FP below means first person (the
camera at Pip's eye), TP third person (the camera on a spring arm behind Pip's shoulder).

- Plain ES modules, no build step, no runtime dependencies. Three.js r187 is vendored in `vendor/three/` and loaded
  through the import map in `index.html` (`three`, `three/addons/`). The `devDependencies` in `package.json` are only
  for the art tools in `tools/`.
- Two classic scripts load first: `assets/manifest.js` sets `window.ASSET_MANIFEST`; `js/audio.js` sets `G.audio`.
  Then the module `js/main.js` boots the game.
- `window.G` is the shared namespace (`js/core.js`): `G.game, G.player, G.view (= G.cam), G.camera, G.renderer, G.scene,
  G.world, G.scenery, G.sky, G.fx, G.ui, G.input, G.lock, G.clock, G.events, G.settings, G.assets, G.audio, G.debug,
  G.THREE`, plus the flags `G.debugAllowed` and `G.debugOn` (§17).

Detail files: [WP1](wp/WP1.md) camera feel and cinematics · [WP2](wp/WP2.md) hands, swords and Pip's body ·
[WP3](wp/WP3.md) movement and collision · [WP4](wp/WP4.md) combat, lock-on, interaction, spawning ·
[WP5](wp/WP5.md) enemies, bosses, NPCs, audio · [WP6](wp/WP6.md) HUD, menus, touch, settings card ·
[WP7](wp/WP7.md) rendering core and performance · [WP8](wp/WP8.md) sky, fog, terrain, water, shadows, ambience ·
[WP9](wp/WP9.md) world content. The numbering comes from the conversion's work packages (§20); module and test-suite
names use it too.

## 1. Conventions

| Topic | Rule |
|---|---|
| Units | metres, seconds, radians (degrees only in settings, `TUNE` and debug helpers that say so) |
| Yaw | `yaw = atan2(dx, dz)`: 0 looks +Z (south), π looks −Z (north). Turning left increases yaw. `util.wrapAngle` maps to [−π, π) (`wrapAngle(π) = −π`: compare angles with `angDiff`, never with `=== Math.PI`) |
| Vectors | `fwdXZ(yaw) = {x: sin, z: cos}`, `rightXZ(yaw) = {x: −cos, z: sin}`, `yawOf(dx, dz)`, `dir3(yaw, pitch, out)` (`js/util.js`) |
| Pitch | positive looks up. FP ±85°, TP −55° … +50° (`TUNE.view.pitchFP / pitchTPUp / pitchTPDown`); the limits follow the FP ↔ TP blend |
| Three camera | looks down −Z, so the camera quaternion is `Euler(pitch, yaw + π, roll, 'YXZ')` |
| Bearings | relative bearings (`EV.HURT.rel`, debug `relDeg`) are + = left of the look |
| Feet | `player.pos` is the feet in the simulation; `player.root.position` is the render-interpolated feet |
| Layers | `LAYER = { WORLD: 0, BODY: 1, PRESENT: 2, DEBUG: 3 }` (`PRESENT` is unused now); scatter's `LAYER_SHADOW = 4` (shadow-only casters); layer 30 only during the boot warm-up. Layers are not inherited: `setLayer(obj, layer, skip)` sets every descendant |
| FOV | settings store horizontal degrees at 16:9; the camera uses vertical degrees, Hor+ (`vFovFor(hDeg, aspect)`); a narrow screen keeps ≥ 70° horizontal up to a 100° vertical cap |
| Tunables | new numbers go into `js/tune.js` (`TUNE`, §16), never into `CFG` (`js/data.js` keeps the original game constants and content) |
| Storage | only through `store.get / set / del` (`core.js`, wrapped in try/catch). Keys: save `starseed-isle-save-v2` (and its pre-migration backup `starseed-isle-save-v2-bak`, which `Game.backupOldSave` writes raw through `localStorage` because the copy must stay byte-identical), settings `starseed-isle-settings-v1` (object-valued `keys` and `pad` inside it), HUD memory `starseed-isle-hud-v1`, mute `starseed-isle-muted` |

Grep rules (must stay empty): `grep -rnE "\.yawTarget|cam\.bias|cam\.yaw" js` and
`grep -rnE "player\.facing\s*=|pl\.facing\s*=" js` (the body facing is written only inside `player.js`, or through
`player.turnTo`).

## 2. File map

| File | Contents | Detail |
|---|---|---|
| `js/main.js` | boot (renderer, assets, world, scene, warm-up, title), the frame loop `runFrame` | §3 |
| `js/clock.js`, `js/events.js` | fixed-step clock and hit-stop; event bus and `EV` names | §4, §5 |
| `js/modules.js` | the module registry | §6 |
| `js/core.js`, `js/util.js` | `G`, guarded audio calls, `store`, `spriteUrl`; maths, RNG, noise, easing, conventions, `LAYER` | §1 |
| `js/tune.js`, `js/settings.js` | `TUNE` groups; settings schema and persistence | §16, §12 |
| `js/game.js` | session, save, transitions, input routing, step and render orchestration, module host | §3, §6 |
| `js/save.js` | save schema: `SAVE_VERSION`, `FLAG_KEY`, `ID_RE`, `TRAVEL_KEY`, `COLLECT` / `isCollect` (the collect maps' keys and values), `freshState`, `migrate`, `v7Flags`, `v8Fields`, `v9Fields`, `normalize`, `loadSave` (pure; unit-tested in `tests/save.test.js`) | §12 |
| `js/content/registry.js` | the content id sets (`ITEM_IDS`, `QUEST_IDS`, `ABILITY_IDS`, `DUNGEON_IDS`, `SECRET_IDS`, `BOSS_KEYS`, `PLUSH_IDS`) the content lint validates against; pure, and never imported by `js/save.js` | §12 |
| `js/content/collect.js` | the collectibles in the save (S-071; every kind and what it takes to add one: §10.11): `has(S, kind, key)`, `count(S, kind)`, `mark(S, kind, key, v = true)` over `S.collect`; the hearts (S-072): `PETALS_PER_HEART` 6, `HEART_GOAL` 14, `PETALS` (the 24 petal keys), `HEARTS` (every source of a heart, what is still to be built marked with its step), `givePetal(S, key)` → `{ key, n, heart }` or null, `petalsHeld(S)`, `addHeart(S)` (pure; unit-tested in `tests/save.test.js` and `tests/collect.test.js`) | §12, §10.9 |
| `js/collect-mod.js` | module `collect` (S-072): the finds of `W.pickups`, today the heart petals | §10.9 |
| `js/content/economy.js`, `js/content/prizes.js` | the gem ledger (S-078, `docs/roadmap/bible/systems.md#economy`): `shippedSources(stats)` and `shippedSinks(S)`, derived from the content tables, `SELLERS` (every shop's rows with their stock rule), `PLANNED`, `RULES`, `byKind`, `byAct`; the 24 prize chests `CHEST_PRIZES` and `prizeIn(chestId)`. Pure, and no game module imports the ledger: `tests/economy.test.js` does | §12b |
| `tools/hours.mjs` (no game module) | the playtime model (S-078b, CANON §11): `model({ planned })` → minutes per bucket, act and milestone, from the content tables and `PLANNED_HOURS`; `RATES`; `docs/roadmap/hours.json` is its output, INDEX.md's play columns come from there | §12c |
| `js/content/vistas.js`, `js/vistas.js`, `js/vistas-mod.js`, `js/vista-models.js`, `js/hud/sketches.js` | Hoot's vistas (S-076): the table `VISTAS` with what a sketch pays and opens; the rules `sketch`, `inView`, `tally`, `pages`, `marginNote` (pure; unit-tested in `tests/vistas.test.js`); module `vistas` (`game.vistas`): the easels, the Board, sketching; their models and the sheet they share; the sketch card, the Board's card, `sketchHtml` | §10.10 |
| `js/content/letters.js`, `js/letters-mod.js`, `js/hud/letter.js` | the Bottle Chain and the Lamp Logs (S-075a, `docs/roadmap/bible/lore.md#bottles`, `#lamp-logs`): the tables `BOTTLES` and `LOGS`, their texts, writers and counts (pure; `tests/letters.test.js`); module `letters` draws a world's `W.bottles` and `W.logs`, their cues, and opens one; the letter card | §15h |
| `js/cond.js` | the condition and effect language every content table uses (S-025, `docs/roadmap/bible/systems.md#conditions`): `test(S, cond, ctx)`, `apply(S, effects, ctx)` → events (`give:` also `{ ev: 'ITEM_BEAT', id }` for a new item whose `beat` is on), `parse` / `parseEffect` for the lint, the derived counts (`lanterns`, `act`, `storyAct`, `todBand`); no effect clears a flag (pure; unit-tested in `tests/cond.test.js`) | §12 |
| `js/items.js` | items and tools (S-035a, `docs/roadmap/bible/systems.md#items-tools`): the `ITEMS` registry (`addItems` also fills `ITEM_IDS`; this build registers the Glowbud Lantern and the view items potion, sword and the three Starseeds), `KINDS`, `TOOL_ORDER`, `EQUIPPABLE`; `give` / `take` / `has` / `count` / `owned` over the v8 container `S.items`, `equip` / `equipped` (the rewritable choice flag `equip` = the tool's number). A `view` item mirrors a v6 field (`S.potions`, `S.swordLevel`, a carried `S.seeds[id]`) and is never stored; the stack cap applies when read or given, never by rewriting the save; only `consumable` and `delivery` items are ever taken. `js/cond.js` `give:` / `take:` call it (pure; unit-tested in `tests/items.test.js`) | §15d |
| `js/tool-run.js` | the tool action and the item-get beat (S-035b, Game mixin `ToolMixin`): `TOOL_USE` / `registerTool(id, { use, hold?, release? })`; `useTool()` on a press of `tool` uses the context tool (`game.toolTarget.needs`, owned; S-048's gates fill it) else the equipped one, and emits `EV.TOOL { id }` (no tool or no handler: nothing happens); `toolFrame(input, dt)` runs `hold` while the button stays down and `release` once; `itemGetFor(id)` is the shipped item-get for any registered item (`builtFor(id)`: `ITEM_MODELS`, else a gift box; lines `item.get.<id>.1/.2`, else its name and description); `itemBeats(evs)` plays the `ITEM_BEAT`s and new heart petals `cond.apply` returns, one at a time (the scene runner and a Talk's effects call it); `givePetal(key)` (S-072) | §11, §15d |
| `js/dialogue.js` | data-driven dialogue (S-032b, `docs/roadmap/bible/systems.md#dialogue`): `addDialogue` / `entriesFor`, `pick(npcId, S, ctx)` by the `PRI` bands (`once`, line `when`, `prepend` / `append`, the idle day rotation), `talkLines`, `afterTalk`, the `VARS` providers; `talkTo` (`js/interact.js`) uses it for an NPC whose def has `talk` (all six villagers since S-033b), falling back to `lines(S)` when no entry holds (pure; unit-tested in `tests/dialogue.test.js`, content lint rule 7f) | §15b |
| `js/text/index.js`, `js/text/tokens.js`, `js/text/en/*.js` | text tables (S-032a): `t(id, vars)`, `addText`, `has`, `allText`, `loadText`; `KEY_TOKENS`, `TEXT_VARS`, `TEXT_PREFIXES`, `TEXT_ID`; the core tables `home`, `ui`, `quests`, `items`, `lore` (pure; unit-tested in `tests/text.test.js`, content lint rules 7a-7e) | §15a |
| `js/content/cards.js` | the act cards (S-067, `docs/roadmap/bible/story.md#act-cards`): `ACT_CARDS`, what `ui.openEnding(id = 'act1')` shows | §15c |
| `js/realms/route.js` | the way on foot from realm to realm (S-067): `nextRealm`, `wayTo` (pure; unit-tested in `tests/chapter7.test.js`) | §15e |
| `js/dungeon-roots.js` | Wenna's light along a dungeon's roots (S-067): `RootLights` | §9b.8 |
| `js/content/dialogue/<realm>.js`, `js/content/scenes/<realm>.js`, `js/content/quests/<realm>.js` | the content tables: dialogue entries, scene scripts and quests of a realm (home's today), registered by `dialogue.js`, `scenes.js` and `quests.js` at import | §15b, §15c, §15e |
| `js/quests.js`, `js/quests-mod.js` | quests (S-036, `docs/roadmap/bible/systems.md#quests`): `addQuests`, `stepOf`, `advance`, `active`, `objective` / `hudObjective` / `questMarker`, `journalQuests`, `tracked` / `setTracked` (pure; unit-tested in `tests/quests.test.js`); module `quests` advances them on events and emits `EV.QUEST` | §15e |
| `js/hints.js` | Ask the Tree (S-038b, `docs/roadmap/bible/systems.md#hints`): `askHint`, `askCtx`, `registerHintSource`, `HINT_VOICES`, `hintVoice` (pure; unit-tested in `tests/hints.test.js`) | §15f |
| `js/content/wenna.js`, `js/wenna-mod.js` | Wenna awake (S-065, `docs/roadmap/bible/story.md#wenna-lines`): her stages and lines, `wennaPick`, `wennaTold`, `wennaHeard`, `wennaNight`, `wennaName` (pure; unit-tested in `tests/wenna.test.js`); module `wenna`: the glow and the music while she speaks, her hum by the pedestal, `G.debug.wenna` | §15b |
| `js/content/folk.js`, `js/content/looks.js` | the villagers who come later (S-068a, `docs/roadmap/bible/cast.md`): `FOLK`, `personOf(id)`, `personSpot(W, def, S, ctx)`, `PLACES` (where somebody stands instead while a condition holds, S-068b), and the look records `NPC_LOOKS` that `js/models.js` builds from a rig family (pure; unit-tested in `tests/folk.test.js`) | §10.6 |
| `js/lamp-round.js`, `js/lamps-mod.js`, `js/realms/duskwick/stories.js` | the Lamp Round (S-091b, `docs/roadmap/bible/story.md#set-pieces`): the rules (`lightLamp`, `settle`, `nextLamp`, `burnAt`, `LAMP`; pure), module `stiltLamps` (`game.stiltLamps`), and the eight lamps' data | §15c |
| `js/moth.js`, `js/realms/duskwick/people.js` | Wickhaven's people (S-088): `mothParts(look)`, the parts of the `moth` rig family for `js/models.js buildRig`; and where they stand, with the lines' ids of the town's doors (pure data; `tests/wickhaven.test.js`) | §10.6 |
| `js/shops.js`, `js/content/shops/kinako.js` | every shop (S-092, `docs/roadmap/bible/systems.md#economy`): `SHOPS[<seller>]` (title, face, words, `items`, `state`, `buy`), `sellerOf(def)`, `check(seller, row, S)` (pure; `tests/bazaar.test.js`); Kinako's rows. Miso's rules are still `shop` in `js/data.js` | §10.6 |
| `js/cat.js`, `js/content/bazaar.js`, `js/props-bazaar.js`, `js/bazaar-mod.js` | Kinako and his Floating Bazaar (S-092): `catParts(look)`, the `cat` rig family (Miso's own record in it); `DOCKS`, `BELL`; the boat, its painted board and its flags; module `bazaar` (`game.bazaar`, `G.debug.bazaar`) | §10.6 |
| `js/content/jetty.js`, `js/jetty-mod.js`, `js/props-kit.js` | Nell's Jetty (S-068b, `docs/roadmap/bible/atlas-home.md#placeJetty`): its measures and conditions (pure); module `jetty`: the jetty and the *Dandelion* as they are drawn (`js/props.js` `dandelionModel`), the note, `G.debug.jetty`; the jetty kit's pieces | §9.6 |
| `js/chart.js`, `js/hud/chart-card.js` | the sea chart (S-068b, `docs/roadmap/bible/systems.md#chart`): `CHART_NODES`, `chartView(S, REALMS)`, `chartHere`, `chartKnown`, `landProgress`, `darkBeacons` (pure; unit-tested in `tests/chart.test.js`); `ChartCard`, the chart on a canvas | §9.6 |
| `js/hud/portraits.js` | the painted faces of the dialogue box: `FACES`, `isFace`, `faceHtml` (S-062, S-068a) | §15b |
| `js/content/flags.js` | the flag registry `FLAGS` (story milestones, families, counters, toggles, choices, the shipped M01-M02 flags) and `matchFlag(key)`; the content lint (`tests/content.test.js`) checks conditions, effects, code-named flag keys and fixture saves against it | §12 |
| `js/completion.js` | completion tally `completion(W, S)` for the chips of the tracker on the pause menu and map card (`js/hud/tracker.js`): the island's, so in any other realm the pause menu counts `game.homeFinds` (home's chests, kept by `setWorld`); and `completionV2(S, STATS, REALMS)`, the whole game by land (S-074), with `landOf`, `STORY_BEATS` and `openIds(S, STATS, REALMS, kind)`, the ids of one list where the save can go; pure, unit-tested in `tests/completion.test.js` and `tests/completion-v2.test.js` | §12, §15f |
| `js/realms/stats.js`, `tools/realm-stats.mjs` | `STATS`: every find of every land by its save id, generated (S-074); `tests/stats.test.js` regenerates it and fails on a stale file | §15f |
| `js/view/view.js` | `ViewController`: look, camera pose, FOV, near plane, layers, shots | §7, [WP1](wp/WP1.md) |
| `js/view/rig-fp.js`, `rig-tp.js`, `lockon.js`, `shots.js`, `shake.js`, `comfort.js`, `feel.js` | FP eye rig and feel layers, TP spring arm, lock-on camera, cinematics, trauma shake, comfort factors, module `wp1-feel` | §7, [WP1](wp/WP1.md) |
| `js/view/viewmodel.js`, `js/vm/*.js` | module `wp2-viewmodel`: FP hands and swords pass (`anim`, `rig`, `fx`, `boots`, `dither`) | §13, [WP2](wp/WP2.md) |
| `js/player.js`, `js/player-body.js`, `js/player-fx.js`, `js/fx-trail.js` | Pip's simulation and attack chain; body build and TP animation; module `wp3-player-fx` (dust, footprints, sprint toggle, stuck warp); TP slash trail | §8, [WP3](wp/WP3.md), [WP2](wp/WP2.md) |
| `js/phys.js`, `js/world-collide.js` | movement collision; colliders, ground, probes, eye keep-out (World mixin) | §9, [WP3](wp/WP3.md) |
| `js/world.js`, `js/world-const.js`, `js/props.js`, `js/models.js`, `js/world-mod.js` | world generation, prop and character models, module `wp9-world` (landmarks, signs, lamps, animation, culling of world-space meshes) | §9, [WP9](wp/WP9.md) |
| `js/realms/index.js`, `js/realms/world-realm.js`, `js/realms/recipes/*.js` | the realm registry (S-018, `docs/roadmap/bible/systems.md#realm-registry`): `REALMS` (pure data), `generateRealm(id, o)`, `decorateHome`, `RealmWorld` (a `World` built by a recipe pipeline), `RECIPES`; the hidden 96 m debug `sandbox` recipe. Main boots through `generateRealm('home', { seed })` (unit-tested in `tests/realms.test.js`; frozen prints in `tests/fixtures/realm-prints/<id>.json`, written by `tools/realm-print.mjs`) | §9a |
| `js/realms/recipes/lagoon.js`, `js/realms/decks.js`, `js/realms/decks-view.js` | Duskwick's ground (S-083, `docs/roadmap/bible/atlas-isles.md#duskwick-recipe`): `LAGOON` and `TOWN` (every number), `LagoonWorld`; stilt decks as data for any land (`addDeck`, `layRails`, `deckRails`, `deckStilts`, `standStilts`; pure) and their merged meshes, still pools and the lattice gate (`Scenery.buildDecks`) (`tests/realm-duskwick.test.js`) | §9a.8 |
| `js/realms/props/duskwick-tower.js`, `js/realms/props/duskwick-landmarks.js`, `js/realms/lamp-strings.js`, `js/realms/landmarks-view.js`, `js/realms/duskwick/tower.js` | Duskwick's landmarks (S-084b, `docs/roadmap/bible/atlas-isles.md#duskwick-landmarks`): the Tower's model and the numbers of its stair (`TOWER`, `towerDecks`); the mast, chimney, fan and houses (`MODELS`, `SOLID`) with the lantern and the Vault door; strings of lanterns as data (pure); what is no prop: lanterns, cords, the fan's cards, the Tower's glass, rock lids (`landmarkParts` for `Scenery.buildLandmarks`); the Tower door's record (`tests/realm-duskwick.test.js`) | §9a.8 |
| `js/realms/manager.js`, `js/realms/place.js`, `js/realms/dress.js` | the realm swap (S-021, `docs/roadmap/bible/systems.md#realm-swap`): `RealmManager` (`game.realms`, `G.realms`): `enter(id, spawnId, how)` and its refusals, the resident parent, `afterSession`, `homeNow`, `last`; `place.js` (pure, `tests/realm-swap.test.js`): `savedRealm`, `bootRealm`, `realmSave`; `dress.js` (pure; the world worker loads it, so it reads no conditions): `standable`, `walkableNear`, `dressKit` (9a.10) | §9a |
| `js/portals.js`, `js/portals-mod.js`, `js/content/portals.js` | portals (S-026, `docs/roadmap/bible/systems.md#portals`): `portalState(p, S, ctx)` → `hidden` / `locked` / `open`, `portalDest`, the debug force and `showHidden` (pure; unit-tested in `tests/portals.test.js`); module `portals` (the walk-in check each fixed step and first sight each frame, both in `RealmManager`; `G.debug.portals`); `HOME_PORTALS`, the home portal table `placePortals` places (content lint in `tests/content.test.js`) | §9.2, §9a |
| `js/travel.js`, `js/travel-mod.js`, `js/hud/bench-card.js` | the Lamplighter benches and fast travel (S-080, `docs/roadmap/bible/systems.md#benches`, `#travel`): `benchKey`, `foundBenches`, `travelMenu`, `travelBlock` / `canTravel`, `wakeBench` (pure; `tests/travel.test.js`); module `travel` (`game.travel`: sit, get up, travel); the seated card | §9a.9 |
| `js/realms/isle-finds.js`, `js/realms/duskwick/finds.js`, `js/props-finds.js`, `js/finds-mod.js` | a land's finds (S-086a, `docs/roadmap/bible/atlas-isles.md#duskwick-finds`): the passes that place benches, chests, keepsakes, Hollow doors, the root-gate and the tool gates (`isleFinds`, `PASSES`; pure), and S-086b's acorns, vistas, bottle, logs, sites and curios; Duskwick's table of them; the Lamplighters' chest, the gates' stand-ins, the rock of `W.rocks`, Duskwick's keepsakes as models; module `finds` (what earth and rock keep until a tool opens them, `game.keptBy`, `G.debug.prizes`). `tests/isle-finds.test.js` | §9a.11 |
| `js/realms/coverage.js`, `js/acorns-mod.js` | S-086b: the coverage proof (`coverage(W)`, `poiAnchors`, `coverageMap`; pure; `tests/realm-coverage.test.js`, every overworld but home and Cloudbell, which came before the rule; `docs/roadmap/bible/atlas-isles.md#coverage-rule`); module `acorns`: the Sleeping Acorns of `W.acorns`, their snore and its golden z, `G.debug.acorns` | §9a.11 |
| `js/props-kit.js`, `js/kit-mod.js`, `js/content/benches.js` | the Lamplighter kit (S-082a, `docs/roadmap/bible/atlas-isles.md#shared`): the bench, beacon and jetty lamp models as prop types, the drawn Spiral's canvas (its line is `js/spiral.js`'s; `tests/props-kit.test.js`); module `kit` (`game.kit`: the benches' Spirals, the beacons' glass, glow and light, `bindSpiral`); home's five benches as data (`HOME_BENCHES`) | §9a.10 |
| `js/content/keepsakes.js` | the keepsakes of the lands other than home (S-082b): `KEEPSAKES`, `landKeepsake`, `keepsakeRealm`; pure, and what fills `SECRET_IDS` (`tests/secrets.test.js`) | §12 |
| `js/chart.js`, `js/hud/chart-card.js` | the sea chart (S-080; the files S-068b names): `CHART_NODES`, `chartView`, `chartKnown`, `chartHere`, `landProgress` (pure; `tests/chart.test.js`); `ChartCard`, the canvas view the map card's World tab shows | §9a.9, §15 |
| `js/sail-mod.js`, `js/realms/berth.js` | sailing to another land (S-081, `docs/roadmap/bible/systems.md#travel`): module `sail` (`game.sail.go(id)`, the *Dandelion* at a land's bollard, `G.debug.chart`); `addBerth`, a land's own jetty: her berth, her portal, Nell's spot (pure). `sailable`, `portOf` and `forceOpen` are `js/chart.js`'s. `tests/sail.test.js` | §9a.9 |
| `js/land-ahead.js`, `js/world-ask.js`, `js/realms/sample.js` | the first voyage to a land (S-087b): what only its first view in a page costs is made at the jetty, a slice a frame (`LandAhead`: `game.sail.ahead`, `landSteps`); the page's side of the world worker (`askWorker`, `askLand`, `hydrateWorld`: home's World at the boot, a land's under the card); what a land is made of, a row a kind (`sampleOf`, pure). `tests/land-ahead.test.js`, the suite `travel` | §9a.9 |
| `js/realms/dungeon-compile.js`, `js/realms/dungeons/*.js`, `js/realms/hollows/*.js`, `js/realms/recipes/dungeon.js` | dungeons (S-049, S-050, `docs/roadmap/bible/dungeons.md#format`): the text-map compiler `compile` and the lock-and-key solver `solve`, its rules one move at a time (`machine`, `replay`, S-060b), with the reach and push rules the game shares (`reachStep`, `canPush`, `pushTo`, `doorOpen`); one data file per dungeon (`under_roots`, the first; `sandbox_dungeon`, `sandbox_dark`; the Hollows `hollow_home_1`, `hollow_home_2`); the recipe `DungeonWorld`, `DUNGEON_DATA`, the light profile `INTERIOR` / `dungeonPalette` (all pure; `tests/dungeon-compile.test.js`, `dungeon-maps.test.js`, `dungeon-realm.test.js`) | §9b |
| `js/dungeon-mod.js`, `js/dungeon-puzzle.js`, `js/props-interior.js`, `js/window-card.js`, `js/props-dungeon.js` | dungeons at play (S-050 - S-053, S-057, S-060): module `dungeon` (doors, keys, plates, chests, switches, blocks, levers, lanterns, glowbud doors, hidden bridges, stairs and hatches, the flip, waves, pits, dark rooms, `G.debug.dungeon`) over the pure rules and save marks in `dungeon-puzzle.js` (`tests/dungeon-puzzle.test.js`); `dungeon-hints.js`, a dungeon's own hints (S-059, §15f); `dungeon-drips.js`, its drips (S-062, 9b.8); the instanced prop kit (`PIECES`, `layoutDungeon`, `InteriorKit`; `tests/props-interior.test.js`) and the dungeons' own pieces (`DUNGEON_PIECES`); `js/debug/dungeon-solve.js`, `G.debug.dungeon.solve` | §9b |
| `js/hollow-mod.js`, `js/spiral.js` | the Hollows (S-073, Duskwick's S-093, `docs/roadmap/bible/dungeons.md#hollows`): module `hollow` (their doors in the fairy rings of `W.hollowDoors`, the prize on its pedestal, the toast, `G.debug.hollow`); the Lamplighters' Spiral as points and canvas strokes (`tests/hollows.test.js`) | §9b.11 |
| `js/grotto-mod.js`, `js/content/grotto.js`, `js/realms/interiors/puddles_grotto.js`, `js/props-grotto.js`, `js/dungeon-water.js` | Puddle's Grotto and side story 7 (S-077, `docs/roadmap/bible/side-content.md#ss-07`): module `grotto` (the well's rope, plip, empty pad and gold; the light in the cave; `G.debug.grotto`), what a Peek says (`peek`, `frogAway`; pure), the cave's map, its pieces (`GROTTO_PIECES`, `GROTTO_DRESS`); the deep water of any dungeon (`Pond`) (`tests/grotto.test.js`) | §9b.12 |
| `js/realms/recipes/interior.js`, `js/realms/interiors/*.js`, `js/props-interior-home.js`, `js/props-interior-lighthouse.js`, `js/content/nook.js`, `js/content/lighthouse.js`, `js/shelves.js`, `js/shelves-mod.js`, `js/lighthouse-mod.js` | home interiors (S-054, `docs/roadmap/bible/atlas-home.md#interiors`): `InteriorWorld` (a `DungeonWorld` with furniture), `INTERIOR_DATA`, `FURNITURE` (footprints and boxes; pure), `PALETTES.home_interior`; one data file per interior (`sandbox_cottage`, `nook`, `lighthouse`); the house furniture, walls, ceiling and windows the interior kit draws (`HOME_PIECES`); what changes in Pip's Nook (module `shelves`) and in Pinch's Lighthouse (module `lighthouse`) (`tests/interior-realm.test.js`, `nook.test.js`, `lighthouse.test.js`) | §9b.9 |
| `js/realms/palettes.js`, `js/realms/fallbacks.js` | the realm palettes (S-027, `docs/roadmap/bible/art-audio.md#palettes`): `PALETTES`, `paletteOf`, `skyFrom`, `cloudFrom`, `fogOf`, `waterOf`, `HOME_LAYERS` (pure; `tests/palettes.test.js`); every manifest key's fallback code `FALLBACKS` (S-029b; `tests/assets.test.js`) | §9a.7, §14.1 |
| `js/layer-tint.js` | a land's ground before its paintings land (S-083): the palette's `tint` over home's textures: `slotTint` (terrain), `tintOf` (grass cards), `mapColours` (the map), `texAvg` | §9a.7 |
| `js/realms/props/duskwick.js`, `js/realms/scatter-table.js` | what grows and lies on Duskwick (S-084a, `docs/roadmap/bible/atlas-isles.md#duskwick-kit`): its own prop models (`MODELS`, `SOLID`), the shipped props in its colours (`SKINS`, `EXTRAS`), its painted tufts (`CARDS`); `scatterTable`, a land's scatter by a table of densities, and `bareMask` (pure) (`tests/realm-duskwick.test.js`) | §9a.8 |
| `js/realms/duskwick.js`, `js/realms/air-cards.js` | Duskwick's own track and ambience beds (S-085; pure data for its `REALMS` row); what hangs in a land's air (`W.air`: steam, moths, light on the water): `airCards(W)` for `Scenery.buildAir`, `landCard(key)` (a painted card, or its drawing) | §9a.7, §9a.8 |
| `tools/normalize_glb.mjs`, `tools/kit_mesh.mjs` | an owner's GLB made fit for its slot: on its feet, a unit high (most slots); or a kit mesh, its texture baked into its corners (S-094: the slots of the Lamplighter kit and of a land's props). Which one: the slot's brief, `docs/roadmap/briefs/` | §9a.10, §14.1 |
| `tools/quilt_tile.py`, `tools/maps/` | art tools (S-085): a painted swatch re-laid as a seamless tile with no motif repeating inside it; a land's painted map laid out on the land as it is (`geometry.mjs`, one `.py` a land) | §14.1 |
| `js/world-view.js` | the world's GPU view (S-019): `buildWorldView(W, scene)` → `{ terrain, water, scenery }` (main boots through it), `rebuildWorldView(game, o)`: disposes all three (`buildTerrain` / `buildWater` → `{ …, dispose() }`, `Scenery.dispose()`: what each build made, recorded with `own()`; shared materials and cached models stay), builds them again from the same World and hands them to `game.setWorld` (S-020: the core's world-bound state and, unless `o.modules === false`, every module's `onWorld` rebuild), then the WP7 warm-up; `G.debug.world.rebuild(o)` | §9a |
| `js/world-post.js` | `attachPost(W)`: post-pass solids become colliders after generation (`POST_LISTS`), and the parts that come and go with the story, decks among them, are made ready (`W.post`); `syncPost(W, holds)` puts them there while their condition holds | §9.5, §9.6 |
| `js/sled/*.js`, `js/content/activities.js` | Sledding with Frostbun (S-158a): `route.js` (where the run goes) and `ride.js` (the ride, the careful bot, the clock), both pure and unit-tested in `tests/courses.test.js`; `models.js`, `hud.js`, module `sled` (`sled.js`); the activity tiers (`SLED_TIERS`, `tiersFor`, `activityEffects` for the content lint) | §15g |
| `js/gates.js`, `js/gates-mod.js`, `js/abilities.js`, `js/abilities-mod.js`, `js/progress-graph.js` | S-048: `ABILITIES` (one per tool, `from` its item; `items.give` of a tool sets `S.abilities[id]`) and the derived `sword2` / `sword3` / `boat`, `has(S, id)` behind the `ability:<id>` atom; `GATES`, the 17 gate types as frozen rows (`needs`, `size`, `verb` / `toolVerb`, `by`, `name` / `no` text ids, `cue`), `registerGate` / `unregisterGate`, `gateKey(g, realm)` → its flag (`gate:<realm>:<id>`, or the record's own `flag`), the home thornvine rings (`THORNS`, `thornGates` → the `W.gates` records); module `gates` (`gates-mod.js`): `game.openGate(g)` (flag, `GATE_OPEN[type]`, save), the approach line and FP cue, the context tool target (`game.toolTarget.gate`); module `abilities` (`abilities-mod.js`): movement hooks (`MOVE_ABILITIES`, `player.mods` reset each step, `debug_float`), `G.debug.ability`; `progress-graph.js`: `solve(graph)` (soft-lock, sibling-tool and unreachable rules) and `graphFromContent(W)` | §9c |
| `js/combat.js`, `js/targeting.js`, `js/interact.js`, `js/spawn.js` | sword hit test, damage, kills, hurt, dizzy; module `wp4-targeting` (lock-on, aim friction, crosshair interaction); gameplay input, talk, shop, chests, pedestal, sim-time scheduler; spawner | §10, [WP4](wp/WP4.md) |
| `js/entities.js`, `js/ai/`, `js/bosses.js`, `js/boss/`, `js/fight.js`, `js/npcs.js`, `js/fx-ground.js`, `js/actors-mod.js`, `js/lights-mod.js`, `js/audio-bus.js`, `js/audio.js` | enemies and projectiles, enemy archetypes, bosses, the boss framework (S-043), boss fights, villagers, ground telegraphs, module `wp5-actors`, light sources (module `lights`, S-042), event-driven audio, the sound engine | §10, §14.4, [WP5](wp/WP5.md) |
| `js/cutscenes.js` | pedestal and ending cutscenes (the bloom watchers), world anchors, and the scene runtime (S-034, `SceneMixin`): `playScene` / `replayScene` with a queue of 2 that waits for `calm`, the shot presets, `say` boxes (one box per speaker run), poses, fades, `SCENE_EVENTS`, skip to the same save state, `EV.SCENE_END`; the free camera and the sky's, the actors' and the root door's events of I.6 (S-066) | §7.5, §15c, [WP1](wp/WP1.md) |
| `js/scene-fx.js` | what only a scene draws (S-066, `SceneFx`: `game.sceneFx`): `streak(from, to, bright)` and `glint(at)`, lights in the sky placed round the camera at points of `Sky.cardAt`, and `card(key)`, a painted actor that turns to the camera (`CARDS`: `boat_far`); a hidden quad of each kind is there for the warm-up. `tick(dt)` in sim time, `pose(camera, back)` per drawn frame, `clear()` with the scene | §15c |
| `js/story-home.js` | module `story-home` (S-066): `bloomDuskDue(S, hour)` (pure; unit-tested in `tests/story-home.test.js`) and the flag `bloomDusk`, set as the running clock goes into dusk after the bloom, or on Continue at dusk or at night | §15c |
| `js/scenes.js` | scene scripts (S-034, `docs/roadmap/bible/systems.md#scenes`): `addScenes` / `getScene` / `allScenes`, `SceneRun` (step order, `skipRest`, replay drops flags, `after` and save-changing emits), `stepEffects` ('next' numbering), `canStart` (`when` + `calm`), `NO_REPLAY`; the scripts are `js/content/scenes/<realm>.js` (the Catchers' handovers since S-034) (pure; unit-tested in `tests/scenes.test.js`, the scene lint in `tests/content.test.js`) | §15c |
| `js/starkin.js`, `js/scene-spot.js`, `js/content/looks.js`, `js/content/friends.js`, `js/realms/duskwick/tower.js` | S-090: the Starkin, the small lights (Mote, called the Lamp Thief until S-128): `NPC_LOOKS` look records, `js/models.js starkinDef(look)` builds one, class `Starkin` and module `starkin` light, move and voice them (`game.addStarkin`, `game.starkin`); the Friends pages of the Field Notes; the Tower's door (`TOWER_DOOR`) | §15c, §15f |
| `js/mote-traces.js`, `js/content/mote-notes.js`, `js/text/en/mote.js` | S-090b: what the Lamp Thief leaves by each isle's dark beacon: `MOTE_NOTES`, `noteFor(S, traceId)` (pure) and module `mote-traces` (`game.moteTraces`): the scrap lamp, the scorched spiral, Read | §15c |
| `js/act1-mod.js` | module `act1` (Act I deepened): when the Great Tree's seed boughs blossom (S-009; the boughs are built by `Scenery.buildBoughs` in `js/scatter.js`), `G.debug.tree`; the music refresh on the Place beat (S-010); the healed regions (S-011: when each region heals and its sound, the lighthouse lamp's day state until `nellHome`, the Cairn crystal's night pulse and hum; Scenery draws the fairy rings and the warm spring, `Scenery.buildRings` / `buildSpring`, wp9-world the glow-moss, the lamp room's day glow, the day beam and the crystal pulse, `healSet`), `G.debug.heal`; the thornvine rings (S-013: each ring from the save on a session, the first-person rustle cue; `combat.js` `swingThorns` / `cutThorn` cut them, `interact.js` `openPouch` opens the gem pouch, `Scenery.buildThorns` draws them), `G.debug.thorns` | §6 |
| `js/input.js`, `js/input-lock.js`, `js/touch.js`, `js/keybinds.js`, `js/padbinds.js` | input, pointer lock, touch controls; keyboard bindings and controller buttons (pure; unit-tested in `tests/keys.test.js`, `tests/padbinds.test.js`) | §11, [WP6](wp/WP6.md) |
| `js/ui.js`, `js/hud/*.js`, `styles.css`, `index.html` | HUD, menus, dialogue, title, module `wp6-hud` | §15, [WP6](wp/WP6.md) |
| `js/toon.js`, `js/scatter.js`, `js/fx.js`, `js/perf/perf.js`, `js/perf/lod.js`, `js/perf/grass.js` | materials, instanced scenery, particles, module `wp7-perf` (culling, LOD, cutaway, lights, warm-up, resolution), tree proxies, near grass | §14.2, [WP7](wp/WP7.md) |
| `js/perf/dynres.js` | the dynamic-resolution decisions: `dynDecide`, `dynPause`, `titlePace`, `clampDyn` (pure; unit-tested in `tests/dynres.test.js`) | §14.2 |
| `js/perf/locations.js` | `perfLocations(W)`: the perf sweep's nine fixed points on home (pure; `js/debug/debug.js` re-exports it; `REALMS.home.views` are four of them, checked in `tests/realms.test.js`) | §18 |
| `js/sky.js`, `js/terrain.js`, `js/atmo.js`, `js/ambient.js`, `js/assets.js`, `assets/manifest.js` | sky and fog, terrain and water, module `wp8-atmo`, ambient particles, asset loader, manifest | §14, [WP8](wp/WP8.md) |
| `js/debug/debug.js`, `js/debug/gpu-timer.js`, `js/debug/tests.js`, `js/debug/tests/wp1.js … wp9.js`, `act1.js`, `story.js`, `journal.js`, `realm.js` | `G.debug`, GPU timer, test runner and suites | §17, §18 |
| `js/sky-home.js` | what the home sky shows by save and hour: the day counter (`dayIndex`, `rollDay`: `S.flags['clock.day']` +1 at each 05:00 of the running clock) and Mote's light on the sky isle (`moteLightOn`, `MOTE_LIGHT`, `motePos`); the isles on the horizon (S-064): `SKY_HOME` (bearings, widths, window points, conditions), `cardState`, `windowLit`, `windowAlpha` (pure; unit-tested in `tests/sky.test.js` and `tests/sky-home.test.js`) | §14.3 |
| `js/sky-keys.js` | the shipped sky's colours by hour (`KEYS`, `CLOUD`, `WATER`; `sky-home.js` re-exports them). Import-free, so the world worker's bundle does not carry the conditions `sky-home.js` reads | §14.3 |
| `js/pwa.js`, `manifest.webmanifest`, `assets/ui/app-icon-*.png` | service-worker registration for the Pages build only (`swPlan`, `registerServiceWorker`; unit-tested in `tests/pwa.test.js`); the web manifest and its icons | §14.5 |
| `tools/build-pages.mjs`, `tools/sw-template.js`, `tools/make-app-icons.mjs` | the Pages build and its checks (`buildPages`, `checkPwa`), the service worker's code, the icon generator | §14.5 |

## 3. One frame (`main.js` `runFrame(rawDt, force = false, draw = true)`)

```
dt = clock.frame(rawDt, force)            snap near-vsync deltas, clamp 0.1 s, accumulate (not during a hit-stop or while
                                          clock.hold), set clock.steps / clock.alpha
input.update(dt)                          pad poll, press edges, arrow look; mouse / touch deltas were accumulated by events
ui.titleInput(input)                      title only
game.frame(dt, min(rawDt, 0.1))
  ├─ view.lookAllowed / view.assistPaused; view.applyLook(input, dt)   look first (0 frames of latency), aim frozen
  ├─ (not play: drain the wheel, fades, trackModal, return)
  ├─ fades; modal routing: dialogue → ui.updateDialogue | shop → ui.updateShop | menu → ui.menuInput (a press that
  │                        closes the menu is consumed: input.consumeAll)
  │                        | else gameplayInput (not in cutscenes, fades or while dizzy)
  ├─ V view toggle (also in dialogue) / X shoulder swap (TP) / wheel zoom (TP), not under the shop or a menu
  ├─ modules.frameInput(input, dt); debugKeys(input)
  └─ trackModal(): EV.MODAL + modules.onModal on change; input.cursorMenu; touch mode; pointer lock + veil;
                   lock lost while busy → pause once play resumes; clock.hold (menus, shop); crosshair visibility
clock.run()                               for each step: game.step(STEP)
  game.step: (not play, or a menu / the shop open → return) modules.beforeStep → time of day →
  player.update(dt, buildIntent(canAct), canAct) → presses cleared → dizzy → resolveSword (in the hit window, not in
  dialogue) → enemies / projectiles / pickups / fight (settled instead while talking) → NPCs → cutscene → spawning →
  regrowth → region → ambient → autosave → modules.afterStep
renderFrame(alpha, dt, draw)
  game.render(alpha, dt): actors render(alpha) → scenery, seeds → blob shadows → modules.beforeCamera →
    view.update(alpha, dt) [pose mods → FP rig → TP rig → blend → shake → shot → FOV, near, layers, occluder] →
    sky.update(h, feet, camera, lamps, dt, t, view.shadowFocus()) → uPip, frustum → modules.afterCamera (culling, LOD,
    lights, grass, fog and water, viewmodel pose, audio listener …) → game.target = findTarget() → ui.frame(game, dt) →
    debug overlay
  fx.update(dt)
  draw and play only: renderer.info.reset(); renderer.render(scene, camera) → game.afterRender(dt) →
    modules.afterRender (the viewmodel pass; GPU timer poll and dynamic resolution)
```

- `renderer.render` and `renderer.renderBufferDirect` are wrapped by `wp7-perf`: the main pass is GPU-timed, and below
  dynamic-resolution 1 it is drawn into the lower-left part of the canvas and stretched over it (§14.2). Any other code that
  wraps `renderer.render` must call through.
- Opaque draw order: the scatter tree bodies (`renderOrder` −1), everything else (0), then the terrain chunks
  (`renderOrder` 1, so the early depth test skips the splat shader wherever something covers the ground), the scatter
  outline hulls (2), then the sky dome (`renderOrder` 1e6). The sky sprites are the first transparent objects
  (`renderOrder` −9). An opaque object that must draw after the terrain needs `renderOrder` > 1.
- The title draws nothing: its canvas keeps the last boot frame. `game.state` is `'boot'` from the start of the warm-up
  until `showTitle()`, then `'title'`, then `'play'`.
- With the manual clock (`G.debug.manual(true)`, `?fixed=1`) the rAF loop only redraws the last frame; frames run only
  through `G.debug.step / advance` or `game.runFrame(dt, true, draw)`. `G.debug.clock({ redraw: false })` stops that
  redraw as well, so only frames run with a draw reach the GPU (in software WebGL each draw costs a fraction of a second).

## 4. Clock (`js/clock.js`, `G.clock === game.clock`)

`STEP = 1/60`. `stopSteps(sec)` converts the old float hit-stop to whole steps (0.05 → 4, 0.06 → 4, 0.07 → 5).

| Member | Meaning |
|---|---|
| `STEP, MAX_STEPS (6), MAX_DT (0.1)` | a 0.1 s frame still runs real time; below 10 fps only the `MAX_DT` clamp slows the simulation |
| `acc` | accumulator, starts at `STEP/2` (a locked 60 Hz display keeps alpha at 0.5) |
| `timeScale` | opt-in slow motion (hit-stop does not use it) |
| `hitStopT` | real seconds of freeze left (whole steps); look input stays live during a freeze |
| `manual`, `hold` | tests: frames only through `advance` / a forced `frame`; Game sets `hold` while a menu or the shop pauses the world |
| `steps, alpha, dt, simTime, frames, longFrames, frozenFrame` | this frame's values; `frozenFrame` = it began inside a hit-stop |
| `frame(rawDt, force = false) → dt`, `run(stepFn)` | §3; a hit-stop that starts mid-frame defers the remaining steps |
| `hitStop(sec)`, `hitStopFor(steps)` | freeze; simultaneous stops take the max, never the sum |
| `resetPhase()`, `advance(n) → { ran, frozen }`, `info()` | alpha back to 0.5 (session, teleport, respawn); debug ticks + one render; snapshot |

## 5. Events (`js/events.js`, `G.events === game.events`)

`Emitter`: `on(type, fn) → off()`, `once(type, fn)`, `off(type, fn)`, `emit(type, payload = {})` (synchronous; a
throwing listener is caught and logged), `log` (the last 64 `{ n, type, t: simTime, payload }`), `clearLog()`. Events
fire from fixed steps: render-side listeners should record what happened and do the work in their frame hook.

| `EV.` (name) | emitted by | payload |
|---|---|---|
| `SWING` (`swing`) | `player.startAttack` | `{ id, kind: 'A'\|'B'\|'C', level, side: 'R'\|'L'\|'C', aimYaw, aimPitch }` |
| `HIT` (`hit`) | combat, per target | `{ kind: 'enemy'\|'boss'\|'projectile'\|'cut', swing, swingId, x, y, z, dmg, target, killed, contactT }` + `knockX, knockZ, magnet` on enemy and boss hits |
| `CLINK` (`clink`) | combat (crab guard) | `{ x, y, z, target, kind, swingId, contactT }` |
| `KILL` (`kill`) | `killEnemy` | `{ type, x, y, z, swing, target }` |
| `HURT` (`hurt`) | `playerHurt` | `{ dmg, fromX, fromY, fromZ, knock, source: 'enemy'\|'boss'\|'ring'\|'projectile', hurtDir: {x, z}, rel }` |
| `DOWN` / `RESPAWN` | dizzy start / respawn | `{}` |
| `DASH_START` / `DASH_END` | player (any exit from the dash) | `{ dirX, dirZ }` / `{}` |
| `JUMP` / `LAND` | player at take-off / touchdown (not for a TP knockback hop) | `{}` / `{ impact (m/s), surface }` |
| `STEP` | player footstep, grounded only | `{ foot: 'L'\|'R', surface: 'grass'\|'dirt'\|'sand'\|'snow'\|'wood'\|'water'\|'stone', speed }` |
| `COLLECT` / `POTION` | pickups / potion | `{ kind, value }`, a heart petal, a bottle or a Lamp Log `{ kind, key }` (S-072, S-075a) / `{}` |
| `ITEM_GET` / `ITEM_DONE` | item-get start / its dialogue done | the same object `{ built, portrait, kind }` |
| `INTERACT` | `interact` | `{ kind, target }` |
| `TOOL` | `useTool` (S-035b, §15d) | `{ id }`: the tool a press of `tool` used (the context tool, else the equipped one) |
| `QUEST` | module `quests` (S-036, §15e) | `{ id, step, done }`: a quest started (`step: 0`) or moved on (`step`: an integer or `'done'`) |
| `PORTAL_SEEN` | `RealmManager.seePortals` (S-026, §9a.6) | `{ id, bundle, realm }`: an open portal first within 40 m of Pip and in view (once per page session); `bundle` is the record's (or null), `realm` its destination (`portalDest`, S-029a). `RealmManager` caches `bundle \|\| realm` (§14.5) |
| `BENCH` | `travel.rest` (S-080, §9a.9) | `{ id, realm, first }`: Pip sat on a bench; `first`: it was not found before |
| `TALK_START` / `TALK_END` | talk, session intro | `{ npc }` |
| `SHOP_OPEN` / `SHOP_CLOSE` / `CHEST_OPEN` | Miso / chests | `{}` / `{}` / `{ chest }` |
| `CUTSCENE_START` / `CUTSCENE_END` | cutscenes, boss intro, scene scripts | `{ type: 'place'\|'ending'\|'bossIntro'\|'scene', id }` (`id`: the scene's, for `'scene'`) |
| `SCENE_END` | a scene script's end (S-034, §15c), before its `CUTSCENE_END` | `{ id, skipped, replay }` |
| `BOSS_INTRO` / `BOSS_FIGHT` / `BOSS_HIT` / `BOSS_DEFEATED` / `FIGHT_END` | fight, combat | `{ id, boss }` / `{ id }` / `{ id, hp }` / `{ id }` / `{ id, reset }` |
| `TELEGRAPH` | an enemy or boss wind-up | `{ kind, x, y, z, t (s until it can first hurt), source }` + `announce`, `offView`, `ring` (§10.4) |
| `SHOCKWAVE` | `addShockwave` | `{ x, y, z, ring }` |
| `LOCK` | lock-on change | `{ target, prev }` (Enemy, Boss or null) |
| `HINT` | any area asking the HUD for a hint | `{ id, text, life? }` |
| `REGION` / `SAVE` | region change / save | `{ id, first, session }` / `{ quiet }` |
| `VIEW_MODE` / `FOV` | view | `{ mode, prev }` / `{ v, h, px }` |
| `MODAL` | modal tracker | `{ modal: null\|'dlg'\|'shop'\|'pause'\|'settings'\|'controls'\|'map'\|'log'\|'journal'\|'ending', prev }` |
| `POINTER_LOCK` / `DEVICE` / `SETTINGS` | lock / input / settings | `{ locked, fallback? }` / `{ device }` / `{ key, value }` |
| `SESSION` / `TITLE` | session start / title shown | `{ isNew }` / `{}` |

`'unstick'` `{ x, z }` is a plain string event (no `EV` constant) from `wp3-player-fx` after a stuck-recovery warp.

## 6. Module host — adding a feature without editing `game.js`

A feature lives in a module: a plain object listed in `js/modules.js`. Every hook is optional:

```js
export default {
  name: 'my-feature',
  attach(game) {},              // end of the Game constructor (G.debug exists; register debug helpers here)
  onSession(isNew) {},          // end of startSession
  onTitle() {},                 // title shown (boot, Save & Quit)
  onModal(modal, prev) {},      // modal tracker change (also EV.MODAL)
  onResize(w, h) {},            // after view.onResize
  frameInput(input, dt) {},     // after modal routing, before the steps
  beforeStep(dt) {}, afterStep(dt) {},          // each fixed step while the world runs
  intent(it, canAct) {},        // each step, after Game built the player intent (§8): adjust it
  beforeCamera(alpha, dt) {}, afterCamera(alpha, dt) {},   // render side, around view.update (play only)
  afterRender(renderer, dt) {}, // after the main pass (play only)
  onWorld(W, prev) {},          // S-020: game.setWorld (a rebuild, later the realm swap): rebuild what binds to the world
};
```

The registry, in call order: `wp1-feel` (`view/feel.js`), `wp2-viewmodel` (`view/viewmodel.js`), `wp3-player-fx`
(`player-fx.js`), `wp4-targeting` (`targeting.js`), `wp5-actors` (`actors-mod.js`), `wp6-hud` (`hud/hud.js`), `wp7-perf`
(`perf/perf.js`), `wp8-atmo` (`atmo.js`), `wp9-world` (`world-mod.js`), `act1` (`act1-mod.js`), `quests` (`quests-mod.js`, §15e),
`portals` (`portals-mod.js`), `lights` (`lights-mod.js`, S-042 light sources), `bestiary` (`bestiary-mod.js`, S-046:
the Bestiary's records, §15f), `abilities` (`abilities-mod.js`, S-048 movement hooks), `gates` (`gates-mod.js`, S-048
gate objects, §9c), `dungeon` (`dungeon-mod.js`, S-050, §9b), `shelves` (`shelves-mod.js`, S-056b, §9b.9), `lantern` (`tools/lantern.js`, S-057, §15d),
`sled` (`sled/sled.js`, S-158a, §15g), `travel` (`travel-mod.js`, S-080, §9a.9), `kit` (`kit-mod.js`, S-082a, §9a.10), `starkin` (`starkin.js`, S-090, §15c), `mote-traces` (`mote-traces.js`, S-090b, §15c), `finds` (`finds-mod.js`, S-086a, §9a.11), `acorns` (`acorns-mod.js`, S-086b, §9a.11),
`collect` (`collect-mod.js`, S-072, §10.9), `vistas` (`vistas-mod.js`, S-076, §10.10),
`letters` (`letters-mod.js`, S-075a, §15h), `lighthouse` (`lighthouse-mod.js`, S-075b, §9b.9: after `dungeon`,
whose kit it draws with), `hollow` (`hollow-mod.js`, S-073, §9b.11: after `dungeon` and `collect`), `grotto` (`grotto-mod.js`, S-077, §9b.12: after `wp9-world`, whose frog it moves), `wenna` (`wenna-mod.js`, S-065, §15b), `story-home` (`story-home.js`, S-066, §15c),
`jetty` (`jetty-mod.js`, S-068b, §9.6), `sail` (`sail-mod.js`, S-081, §9a.9).

- World-bound state (S-020): a module that builds from the world (meshes from `W`, lists or references into
  `game.scenery`) builds it in `onWorld(W, prev)`, disposing its old build first, and calls `this.onWorld(game.world,
  null)` from `attach`. `game.setWorld(W, parts)` points `game.world` / `G.world`, `game.scenery` / `G.scenery`,
  `game.terrain`, `game.water` and `game.waterMat` at the new build, rebuilds the core's own world-bound state
  (`rebuildWorldState`: tree colliders, cut hash, seeds, vine walls, lamp halos, villagers; with a session running, what
  the view shows of the save comes back through `applyWorldState`) and then calls every module's `onWorld`. Today:
  `wp7-perf` (near grass, culler rescan), `wp8-atmo` (water, gulls, light shafts, fog caps), `wp9-world` (everything it
  builds) and `act1` (the Scenery's petals fx, boughs, healed states, cut rings; nothing outside home).
- `game._call(hook, a, b, c)` wraps every call in try/catch; errors are counted in `game.modErrs` (`'name.hook'`) and the
  first 5 per hook are logged while `G.debugOn`. A broken module never stops the loop. `game.addModule(m)` adds one at
  runtime.
- Debug helpers: `game.registerDebug('ns', obj)` → `G.debug.ns`. An existing namespace is never lost: an object merges
  into it (so `G.debug.cam()` stays callable and gains `cam.*`); a function takes the old members over.
- Sounds: `sfx('name', opts)` (§14.4); an unknown name is a silent no-op.

| Need | Extension point |
|---|---|
| change the player's step intent (sprint toggle, lock-on strafing, body facing) | the `intent(it, canAct)` hook; `it.bodyYaw` is reset to null every step, so a module holds it by setting it each step (§8) |
| scale or replace look deltas (aim friction, lock-on ease, TP auto-recentre, dialogue soft limits) | `view.addLookMod(fn)` (§7). Current order: lock flick switch, `wp1-feel` look, viewmodel sway observer, aim friction |
| camera offsets (bob, dips, kicks, FOV channels, roll) | `view.addPoseMod(fn)` (§7); `view.feel.kick / fovPunch / lockOn` |
| blob shadows | each actor's `blob(out)` (§10) |
| Pip fading as the TP camera closes in | `view.bodyFade` (§7); `player-body.js` applies it |
| FP eye kept out of geometry | `W.eyeKeepOut(eye, feet)` (§9) |
| a prop's collider | `W.addProp(type, x, z, { collider })` (§9) |
| culling of an object you add | `userData.cull = { dist, fade }` (§14.2) |
| item presentation in FP | the viewmodel (`game.heldItem`, `EV.ITEM_GET`, `vm.present`, §13) |
| per-frame HUD rules | `ui.frame(game, dt)` (§15) |
| tutorial text | emit `EV.HINT`; only the HUD draws hints |
| pedestal / ending staging | `startPlace` / `startEnding` in `cutscenes.js` |

Screen overlays from a module: create an absolutely positioned element with `pointer-events: none` inside `#ui`
(`G.ui.root`). `#ui` children have no z-index and stack in DOM order: `#hud` (holding `#speedfx`, `#tl` hearts,
counters and `#feed`, `#tc` compass, objective line, seed tray, boss bar and region banner, `#minimap`, `#keyhints`, `#toolslot` (the equipped tool, S-035b),
petals and world marks, then `#coach` over them), `#prompt`, floaters, `#bosscard`, `#vignette`, `#dizzy`, `#flash`, `#dialogue`,
`#shopwrap`, `#pause`, `#settings`, `#controls`, `#chatlog`, `#mapview`, `#ending`, `#fade`, `#title`, `#crosshair`,
`#wp1-eyelids`, `#veil`, `#loading`, `#debug`, `#touch`. Insert HUD-like elements with
`G.ui.root.insertBefore(el, G.ui.dlgEl)` (under dialogue, menus, fade and title); append only full-screen effects that
must cover everything.

## 7. View system (`js/view/*`, `G.view === G.cam === game.view`) — detail: [WP1](wp/WP1.md)

`ViewController` (`view.js`) owns the look yaw / pitch, the camera transform, FOV, near plane and `camera.layers`. Only
`js/view/*` writes yaw and pitch. The render pose is: FP eye ↔ TP boom (a position blend at identical orientation), then
the trauma shake, then the cinematic shot blend.

State (read-only outside `js/view/`): `mode` (`'fp'|'tp'`), `yaw`, `pitch`, `roll`, `blend` (0 FP … 1 TP), `shotW` (eased
shot weight), `eye` (interpolated FP eye), `armLen`, `fovV`, `fovH`, `px` (pixels per unit at depth 1), `near`,
`bodyOut` (camera out of Pip's head), `bodyFade` (how much of Pip to draw), `bodyVisible`, `lookAllowed`, `assistPaused`,
`lockTarget`, `speedFx` (0…1, dash / sprint intensity for the HUD's speed lines), sub-objects `fp` (RigFP), `tp`
(RigTP), `shots` (Shots), `shk` (Shake), `feel` (the `wp1-feel` module), and `lookMods`, `poseMods`.

| Method | |
|---|---|
| `applyLook(input, dt)` | before the steps. Mouse `0.0022 × sens` rad per count (no smoothing; `invertY`, `invertX`); touch `0.0050 / 0.0042 × touchSens` rad per px × (1 + smoothstep(400, 1600, finger px/s)); pad stick 200 / 140 °/s × `padSens` (yaw boosts to 320 °/s after 0.12 s at full deflection; `padInvertY`, `padInvertX`, which the arrow keys follow when they look: they feed the same stick). Drained while not allowed (scripted assists still run); then the look mods; then the aim is frozen for this frame's steps |
| `update(alpha, dt)` | render pose (above), FOV, near plane, layers, `bodyFade`, the TP occluder uniforms |
| `snap()` | reset smoothing (teleport, respawn, session); also cuts a shot that is only blending out |
| `forward()`, `right()`, `aim(out)`, `aimYaw / aimPitch / lookYaw / lookPitch` | the look basis and sword aim frozen for this frame. FP aim = the eye ray. TP aim = from Pip's eye toward the crosshair ray at `TUNE.combat.tpConverge` (3 m) past his shoulder plane, the ray at `tp.pivot.y + tp.lift − tp.drop` |
| `simEye(out)`, `selfAnchor(kind, out)`, `shadowFocus()` | sim feet + eye height; where self-centred effects spawn (`'chest'\|'head'\|'hand'`: in front of the eye in FP, on Pip otherwise); eye xz + view forward (the sun's shadow box centres on it) |
| `worldToScreen(v, out)` | CSS px; never NaN (`behind` when clip w ≤ 0.05). Reads the window size per call: the HUD uses its own projector instead (§15) |
| `setLook(yaw, pitch)`, `lookAtPoint(x, y, z, maxPitch)` | instant, clamped, cancels assists |
| `faceTo(x, y, z, { dur, pitch, lock, hold, max, give })` (max: its steepest pitch, 0.6 rad), `retarget(x, y, z)`, `setLookLimit(center, half)` | eased look assist (real look input cancels it unless `lock`; with `give` rad it takes the input along and ends once that is past `give`); move its point; a soft yaw range |
| `lockOn(target \| null)` | stores `lockTarget` (chosen by `targeting.js`) and calls `view.feel.lockOn` |
| `shake(amount, src)`, `kick(pitchDeg, yawDeg, rollDeg)`, `fovPunch(dV, in, hold, out)` | trauma (+0.75·amount, falloff from `src {x, z}`); spring kick and FOV punch through `view.feel` |
| `addLookMod(fn) → off`, `addPoseMod(fn) → off` | `fn(L, view)`: `L = { dyaw, dpitch, mouse, touch, pad, dt, inDyaw, inDpitch }` (the last two: this frame's raw input, set by `wp1-feel`). `fn(M, view, alpha, dt)`: `M = { eye, pos, pitch, yaw, roll, fov }`, zeroed each frame; a non-finite `M` is dropped. A throwing modifier is counted in `game.modErrs`, never fatal |
| `setShot({ pos, look \| quat, fov, speed, cut, priority, snapIn }) → token`, `clearShot(token, { face, speed })` | cinematic shot (0 = refused: a higher priority is active); hand-back faces `face` first; stale tokens are ignored |
| `setMode(mode, { instant })`, `toggleMode()`, `swapShoulder()`, `zoom(wheelDy)`, `shoulderSide()` | V / X / wheel; toggle and swap persist the setting; `EV.VIEW_MODE` |
| `baseFov(aspect)`, `applyFov(force, v, near)`, `onResize(w, h)`, `info()` | the only writer of `camera.fov / near`; rescales particles and halos; `EV.FOV` |

Exported: `vFovFor(hDeg16x9, aspect)`, `hFovOf(vDeg, aspect)`, `MOUSE_K`.

**7.1 Mode switch.** V (pad RB, touch View) blends the camera position over `TUNE.view.modeBlend` (0.35 s) at identical
orientation; the FOV eases between the two settings; the near plane is 0.08 m in FP and 0.12 m in TP (switching at the
blend's middle). The view mode is a setting (`view`), not part of the save. `?view=fp|tp` overrides it for one page load.

**7.2 FP rig and feel** (`rig-fp.js`). `RigFP.update(feet, dt, frozen, grounded, off, W, simT)`: eye = interpolated feet +
`TUNE.view.eyeH` (0.88 m). While grounded the eye height follows a critically damped spring (ω `eyeW` 14) that smooths
the terrain's kinks; airborne it is exact and it is re-seeded at touchdown; x and z are never smoothed. Then `off` (the
pose mods' `M.eye`) and `W.eyeKeepOut`. `FeelFP` adds, in this order, head bob, strafe roll, landing spring
(`EV.LAND.impact`), dash dip / lean / nod, hurt kick (away from `EV.HURT.rel`), one punch per sword contact (`EV.HIT`;
A/B yaw 0.6°, C pitch −1.2°, bosses 0.9°, with small FOV punches), sprint FOV +4 and context FOV channels (dialogue −6,
item −8, boss intro −10, pedestal −6, boss fight +3, ending +8, vertical degrees). Roll is capped at 6°. None of them
change the look or the aim. Everything is scaled by `Comfort` (`comfort.js`, from the settings `headBob, shake, speedFx,
cameraRoll, reduceMotion, dialogueLookAt, lockTurnsCamera`); motion comfort removes bob, roll, FOV pulses and the dizzy
wobble, and scales shake × 0.25 and eye dips × 0.35. The trauma shake (`shake.js`) is rotation only in FP (max pitch /
yaw / roll 2.2° / 1.6° / 2.4°, decay 1.5/s, 20 Hz).

**7.3 TP rig** (`rig-tp.js`). From `TUNE.view`: pivot `tpPivot` 1.12 m above the feet (1.45 centred), shoulder offset
`tpShoulder` 0.80 m to the right (X swaps; the setting of the same name also offers centre), boom `tpBoom` 2.6 m (wheel
1.8–4.5), default pitch `tpPitch` −4°.
The orientation is exactly the look. Every frame, the spring arm: follows the feet with a ramp-exact pivot filter; pulls
the shoulder leg in on a spring when a slope or collider crowds it; slides the shoulder offset sideways (further out, or
over the other shoulder, never to the centre) when a collider nears the boom; treats low colliders the camera can ride
over as floor and the rest as walls (the arm stops at their face); lets thin trunks and posts cross the boom (the
occluder dither shows Pip through them); keeps the camera out of tree crowns and pine skirts; keeps it inside a boss
arena while the vine gate stands; comes in until it sees Pip; shrinks the shoulder offset with a short arm; drops the
camera point (≤ 0.55 m) on a short arm so Pip's feet stay on screen; and shortens the boom on narrow screens (≥ 1.8 m).
Pip dithers out below 0.9 m of arm and hides below 0.45 m (`RigTP.bodyFade`); his shadow stays. `view.bodyFade` takes the
real camera-to-head distance in every pose, so the V blend and shots fade him too. Probes go through `W.probeSegment`
(§9). Debug: `G.debug.armProbe`, `G.debug.cam.framing()`.

**7.4 Lock-on camera** (`lockon.js`, `LockCam`). The target comes from `targeting.js` (§10.2); the lock point is a
regular enemy's hurt-volume centre or a boss at 0.45 of its height. FP is a soft lock: the view eases toward the target
only after 0.15 s without any look input (≤ 240 °/s, 4° dead zone); any look input wins, and a look more than 40° off the
target is left alone (targeting then releases the lock). TP frames the target: the yaw puts it on the crosshair ray, the
pitch follows its elevation, the boom grows (+0.6 m for enemies, 4.2 m with a raised pivot for bosses, +2.0 m and a
higher pitch cap while a boss is airborne), and mouse or stick deltas no longer turn the camera (flicks switch targets).
Neither view frames or eases while the world is not playing (dialogue, menus, cutscenes). The setting "Lock-on turns the
camera" off disables all of it.

**7.5 Cinematics** (`shots.js`: `Shots`, `Cine`, `Lids`; `cutscenes.js`). TP shot FOVs are stored as horizontal degrees
at 16:9 and converted like gameplay FOVs; `Cine.fitShot` backs a shot off until its subjects fit, keeps it out of
terrain and colliders, and widens the FOV only when it must.

| Beat | FP | TP |
|---|---|---|
| new game / respawn | eyelids (`#wp1-eyelids`) open as the fade clears, the view eases down from the tree | same |
| dialogue | the view eases onto the speaker's face (above the dialogue box), FOV −6, soft look limits, the camera backs off to ≥ 1.8 m; the portrait hides (it stays for a speaker more than 3.5 m away: the opening) | a fitted two-shot (or over the shoulder) that sees the speaker's face, past Pip too; the portrait shows |
| item-get | the item is presented in Pip's paws (§13), FOV −8 | a front three-quarter shot of Pip holding it up |
| boss intro (2.4 s) | the view tracks the boss (look locked), FOV −10, the sword lowered out of the shot | a moving over-the-shoulder push-in, then the hand-back facing the boss |
| pedestal | the view locks onto the slab; the seeds arc into their sockets | a fitted shot from the altar toward Pip |
| ending | look up the trunk (FOV +8), the tree blooms, a crane up and around the tree, the card at 6.5 s | the look-up starts from a short shot beside Pip |
| dizzy | wobble, topple and sink, then the lids close with the respawn fade | the pivot drops, a slow orbit |

World anchors are read once per cutscene by `anchors(game)`: `W.pedestal`, `W.greatTree`, `W.shots.place`,
`W.shots.endingCrane`, with fallbacks.

**7.6 TP extras** (`feel.js`). Setting "Camera drifts behind Pip" (`tpAutoRecenter`): with a pad or touch, after 2.5 s
without look input while Pip runs, the yaw eases toward his travel at ≤ 40 °/s (a quarter of that running sideways);
never while locked, with an enemy within 10 m, in dialogue or shots, or backpedalling. Setting "Pip faces where you look"
(`tpBodyFacesCamera`): the body faces the look and movement strafes.

## 8. Player (`js/player.js`, `G.player === game.player`) — detail: [WP3](wp/WP3.md), body: [WP2](wp/WP2.md)

`player.update(dt, intent, canAct)`. The player never reads input or the camera: Game builds one intent per step
(`game.buildIntent(canAct)`) and modules may change it in their `intent` hook:
`{ mx, mz, ml (world wish, |m| ≤ 1), lookYaw, lookPitch, mode, attack, dash, jump (press edges), jumpHeld, sprint
(roll button held), sprintToggle (pad L3 latch), faceYaw, facePitch (TP sword aim or null), bodyYaw (null unless a
module holds it), bodyShown (camera out of the head) }`.

- Facing: FP = the look yaw every step. TP = turn toward movement (λ 12), or `bodyYaw` while a module holds it (lock-on,
  "Pip faces where you look"); attacks snap to `faceYaw` in TP. `player.turnTo(yaw)` is the only external write.
- Movement (`TUNE.move`): run 4.4 m/s; in FP strafe × 0.95 and backpedal × 0.80 of the look direction; wading × 0.62;
  vector acceleration 38 / 30 m/s². Sprint 5.8 m/s while the roll button is still held when the roll ends (pad L3
  toggles), only within ±50° of the look.
- Jump: v0 6.12 m/s, gravity 22 rising / 32 falling, early release halves vy once; apex 0.85 m, airtime ≈ 0.52 s; coyote
  0.10 s, buffer 0.12 s; air acceleration 14 m/s², air speed cap 6.2 m/s. Airborne movement keeps every wall and the
  walkability test: a jump reaches nothing a walk can't, except the tops of stumps and rocks ≤ 0.75 m and bridge decks
  (`TUNE.move.standOnProps`). Steps up and down ≤ 0.35 m per step; deeper is a fall; no fall damage.
- Dash-roll (`CFG`): 0.2 s at 13 m/s, cooldown 0.55 s, i-frames for its length. With no direction held in FP it is a
  backstep. A jump in its first 0.10 s keeps the speed.
- Attack chain (`TUNE.combat`): A forehand → B backhand → C overhead chop. A / B last 0.30 s, C 0.40 s; hit windows A/B
  36–186 ms, C 80–200 ms; a buffered press starts the next swing from attackT 0.255; the chain lapses 0.25 s after a
  swing ends; after C no new swing for 0.12 s. Pip moves at 55 % while swinging, with a short lunge. A jump cancels a
  swing from attackT 0.20. `EV.SWING` fires at each start.
- Hurt: 1 s of i-frames (`CFG.hurtIframes`) and a knockback away from the source; in TP also a small hop (no
  `EV.LAND` at its touchdown); in FP no hop.
- Stuck recovery: inside a body collider or off the walkable area for > 0.5 s → `player.stuck`; `wp3-player-fx` fades out,
  warps to the last safe spot and fades in.

States: `'normal'|'attack'|'dash'|'hurt'|'dizzy'|'frozen'|'item'|'sled'|'sit'` (`sled`: S-158a; `sit`: on a bench, §9a.9, `player.sit` / `rise`). Fields include `pos, prev, vel (Vector2), facing,
vy, grounded, alt (getter: feet above the ground), sprint, sprintMode, wading, surface, combo, attackT, swingId, chainT,
swingYaw, swingPitch, walkPhase, iframes, hurtDir, reach, swordLevel, r`; getters `attacking`, `attackActive`,
`invulnerable`. Methods: `place(x, z, facing)`, `warp(x, z)`, `resync()` (after any external move of `pos`), `turnTo`,
`setSword(level)`, `startAttack`, `endSwing()`, `startDash`, `hurt(dmg, fx, fz, knock) → bool`, `canJump()`,
`unstick()`, `blob(out)`, `render(alpha, dt, time)`.

Pip's body (`player-body.js`) is always animated (in FP you see its shadow): waddle, strafe, backpedal, air and landing
poses, swings synced to the sword's sweep, a cream rim shimmer during i-frames (`player.blinkOff` is always false), a
Bayer dither by `view.bodyFade` on his own materials and ink hull, the TP rim × 1.6. His meshes and the TP slash trail are
on `LAYER.BODY`: the FP camera skips them, the sun's shadow camera draws them. `player.stride` (an interpolated stride
phase owned by the viewmodel module) drives the legs, the hands' bob and the FP boots.

## 9. World: generation, anchors, colliders (`js/world.js`, `js/world-collide.js`, `js/phys.js`) — detail: [WP9](wp/WP9.md), [WP3](wp/WP3.md)

**9.1 Generation.** `generateWorld(seed)` is deterministic per seed (default `CFG.seed` 7151; `?seed=N`; a save keeps its
seed). The grid is 360 × 360 m (`world-const.js`). Order: layout, terrain, flatten, paths, water, regions, path field,
village, arenas, special spots (heart-chest nooks), landmarks, woods clearings and trails, arena edge rings, scatter,
skyline landmarks, coin chests, path dressing, reachability, splat, collider hash, anchors. Reachability is a BFS on 1 m
cells from the spawn (`W.reach`); anything important it cannot reach gets a corridor carved (`W.carved`), and
`W.unreachable` must stay empty (asserted under `?debug=1`). Placement avoids carving (the peaks heart-chest nook is
placed only where `W.nookOk(p, side)` keeps the path open; coin chests go only into pockets Pip can already reach), and
no tested seed carves today. Landmarks, woods clearings, coin chests and path dressing draw from their own random
streams, so the main stream (and with it the scatter) of a seed stays stable.

**9.2 Anchors other code reads** (never hard-code these positions):

| Field | Meaning |
|---|---|
| `W.spawn`, `W.plaza { x, z, r (16), h }`, `W.plazaMask` | spawn (0, 13) facing the Great Tree; the paved plaza |
| `W.greatTree { x, z, y, height, scaleHeight }` | 19.8 m (`TUNE.world.treeH`) |
| `W.pedestal { x, z, y, top, tilt, r, sockets }` | the altar at (0, 7.3); socket surface 1.05 m up |
| `W.landmarks [{ id, name, region, x, z, y, height, rot, prop? }]` | `great_tree`, `woods` (giant mushroom, 21 m), `peaks` (crystal cairn, 15 m), `shores` (lighthouse, 18 m), `meadow` (windmill, 15 m) |
| `W.shots.{ place, ending, endingCrane, spawn, bossIntro.{woods, peaks, shores} }` | camera hints `{ pos, look }` |
| `W.arenas[id] { x, z, r, h, entAng, entrance, outside, ring }` | the three boss arenas (r 14 m) and their edge rings |
| `W.paths`, `W.pathF / pathFAt`, `W.woodsGaps`, `W.signpost`, `W.waymarkers`, `W.lamps`, `W.chests`, `W.houses`, `W.shop`, `W.npcSpots`, `W.interact` | paths and dressing, interactables |
| `W.shells [{ id: 'shell1'…'shell5', kind: 'shell', x, y, z, at }]` | Clover's rainbow shells (`at`: `lighthouse`, `islet1`, `islet2`, `cove`, `path`). `placeShells()` runs after everything else in `generate()` on its own RNG (`seed × 41 + 29`), adds nothing to any other list and restores `W.walk` / `W.reach`, so no existing placement moves on any seed (`tests/world.test.js` compares with `tests/fixtures/world-prints.json`). Each spot is dry Shores sand (an islet counts as Shores), flat, ≥ 3 m off the path, clear of solids, colliders, reservations (bar the islets' own), bridges, chests and NPC spots, outside the arena ring and reachable. A spot is tried 160 times at random in its ring, then the whole ring is scanned every 0.5 m, so the shell is where Clover says (seeds 1–300 checked; `tests/world.test.js` checks 1–40); only then does it widen. `generateWorld(seed, { shells: false })` skips the pass. Not in `W.interact`: `interactables()` (`js/targeting.js`) offers the ones that are out |
| `W.lanterns [{ id: 'lantern1'…'lantern4', kind: 'lantern', x, y, z, rot, paper: { x, y, z }, at }]` | Mayor Ribbit's parade lanterns (`at`: `altar`, `signpost`, `shop`, `meadow`). `placeLanterns()` runs last in `generate()`, after `placeShells()`, on its own RNG (`seed × 53 + 7`) with the same guarantees: nothing added to any other list (a lantern has no collider), `W.walk` / `W.reach` restored. Each spot is inside `TUNE.world.paradeR − 6` of the plaza centre, flat (slope < 0.45), ≥ 2.2 m off the paths and off the z = 9 test line, clear of solids, colliders, bridges, chests, interactables, NPC spots and the spawn, ≥ 8 m from the others and reachable; 160 random tries per centre, then a 0.5 m scan (the Meadow spot tries four points along its path). `generateWorld(seed, { lanterns: false })` skips the pass. Not interactables: `tickErrands` lights them |
| `W.secrets [{ id, landmark, kind: 'secret', x, y, z, rot, at }]` | The landmark keepsakes (`SECRETS` in `js/data.js`: `acorn` woods, `stone` peaks, `bottle` shores, `pouch` meadow; none at the Great Tree). `placeSecrets()` runs last in `generate()`, after `placeLanterns()`, as a pure scan with no RNG draws and the same guarantees: nothing added to any other list (a keepsake has no collider), `W.walk` / `W.reach` restored. Each spot is on rings 0.6–3 m outside its landmark's collider (`prop.r`), every 5°: dry, walkable (slope < 0.7), off bridges and arenas, clear of every solid and collider but its own landmark's (by 0.5 m), of chests, interactables, NPC spots, rainbow shells and parade lanterns, and reachable. The lowest cost wins: the angle (`at`, rad) off the side away from the region's path (the lighthouse: toward the nearest sea), then 0.35 per metre out. Only with nothing valid within 3 m (the cairn's needle summit, unreachable on most seeds) does it widen out to 40 m (`SECRET_RING`), so the stone lies as close below the cairn as Pip can stand. `rot`: facing out from the landmark. `generateWorld(seed, { secrets: false })` skips the pass. Not in `W.interact`: `interactables()` offers the ones not found |
| `W.reasons [{ id, kind, x, y, z, rot, attach?, local?, solid?, rings? }]` | The Catchers' kind reasons (S-004, `docs/roadmap/bible/atlas-home.md#placeReasons`), in this save-stable order: `home:reason-grumble-2`, `-1`, `-3` (`nightlight`: three unlit night-lights 1.2 m apart along the Woods arena sign's facing, the middle one 1.5–3.5 m from the sign on its side away from the path), `home:reason-rings` (`rings`: per woods clearing, the indices of the `glowshroom` deco within 2.2 m of its fairy ring; data only until S-011), `home:reason-pinch-spyglass` and `-tally` (`attach: 'shores'`: on the lighthouse gallery at r 1.3 m, bearing 200°, and on its door; positions go through the landmark's model transform, `LIGHTHOUSE` in `js/props.js`), `home:reason-frost-scarf` (`solid: { r: 0.5 }`) and `-cradle`, ≥ 20 m from the Peaks arena centre, then entry 9, `home:heal-spring` (`spring`: the warm spring of the healed Peaks, S-011, ≥ 20 m from the Peaks arena centre within 8 m of (arena − 18, arena + 13); appended last, so entries 1-8 and their draws are unchanged and prints stay the same; not an interactable, Scenery draws it once the Frost Starseed is placed). `placeReasons()` runs after `placeSecrets()` on its own stream `RNG(seed × 67 + 13)` with the atlas default rule (dry, walkable, slope < 0.5, off the path band, off bridges and arenas, clear of solids, colliders, chests, interactables, NPC spots and every earlier pass item, reachable); nothing added to any other list, `W.walk` / `W.reach` restored. `generateWorld(seed, { reasons: false })` skips it. `attachPost(W)` (`js/world-post.js`, called by `main.js` only) adds the scarf rock's circle collider (kind `post`) after generation, so prints and walk are unchanged. The middle night-light, the tally and the cradle are interactables of kind `reason` (`Look`, `REASONS` in `js/data.js`) |
| `W.portalAnchors [{ id, x, y, z, r: 1.2, facing, to: { realm, spawn }, how: 'use', verb, name, needs, locked: null, bundle, back }]` | The home portals (S-026, `docs/roadmap/bible/atlas-home.md#placePortals`), in `HOME_PORTALS` order (`js/content/portals.js`, append-only): `home:well` (the well), `home:cottage1`-`5` (the five house doors, `W.houses` order), `home:lighthouse` (the `shores` landmark's door through its transform, `LIGHTHOUSE.door`), `home:miso_back` (the shop door), `home:windmill_gate`. `placePortals()` runs after `placeThorns()` on its own stream `RNG(seed × 61 + 11)`; only the root-gate draws: `postNear(meadow windmill + 7 m on bearing 315° (0 = north = −Z, clockwise), 0, 5)` where the default rule holds, ≥ 2 m from every earlier pass item, with its back spawn walkable and reached. Each record's `back` spawn goes into `W.spawns` (1.5 m out on its facing side, or a row's own `backD`: the lighthouse's 2.7 m, for a third-person camera's sake; for records 1-8, when that point fails, the nearest bearing within ±90° at 1.5-3 m). Its reach is `postWalkWith(postSolids(['reasons', 'thorns']))`. `generateWorld(seed, { portals: false })` skips it. It adds no prop, collider or interactable; `W.portals` is assembled from it at the end of `generate()`. None is offered in play until its realm is in `REALMS` (§9a.6) |
| `W.rootDoor { id: 'rootDoor', x, y, z, rot: π, portal }` | The door to Pip's Nook in the Great Tree's north side (S-056a, `docs/roadmap/bible/atlas-home.md#pips-nook`): (0, −8) jittered ≤ 0.6 m along x (at x −0.181 on 7151). `placeRootDoor()` runs after `placePortals()` on `RNG(seed × 73 + 19)`: draw 1 the jitter, draw 2 reserved, then the nearest x in 0.1 m steps whose apron, 1.5 m out, is dry, walkable, slope < 0.5, ≥ 1 m from solids and colliders and reached (the apron is on the plaza where the Woods path starts, so the path band does not count). `portal` is `ROOT_DOOR` of `js/content/portals.js`, after the anchors' in `W.portals`; its back spawn `W.spawns.nook_door` stands `ROOT_BACK_D` (2.7 m) out, where a third-person camera has room behind Pip (on the apron where that is no ground). Null with `generateWorld(seed, { placeRootDoor: false })`. `wp9-world` `buildRootDoor` draws it (`js/props.js` `rootDoorBuilt`), makes it solid (one `rootdoor` box) and leaves the festival planting out where it stands, all only while its portal is offered (needs `flag:wennaAwake`); `rootDoorSet({ show, open })` is for the I.6 scene (S-066) |
| `W.hollowDoors [{ id, kind: 'hollowdoor', x, y, z, rot, portal }]` | The Hollow doors in the stumps of two of the Woods' three fairy rings (S-073, `docs/roadmap/bible/atlas-home.md#hollows`): `home:hollow1` → `hollow_home_1`, `home:hollow2` → `hollow_home_2` (`HOLLOW_DOORS` in `js/content/portals.js`, append-only). `placeHollowDoors()` (pass row 7) runs after `placeRootDoor()` on `RNG(seed × 89 + 31)`, one draw a door: which of the two quarters beside the ring's game trail its panel faces when both are clear. It stands `PANEL_D` (1 m) out from the middle of the stump and looks out between two of the ring's mushrooms; the way to its back spawn (`W.spawns.hollow_1`, `hollow_2`, 1.5 m before it) is dry, walkable, reached, slope < 0.5, ≥ 0.8 m from solids and colliders and ≥ 1.5 m from every earlier pass item. The portals come last in `W.portals`. `[]` with `generateWorld(seed, { hollowDoors: false })`. Module `hollow` draws them, solid, once Pip has the Lantern (§9b.11) |
| `W.thorns [{ id, region, kind: 'thornvine', x, y, z, solid: { r: 1.9, h: 1.1 }, cache: { gems: 15 } }]` | The thornvine rings the Shiny Sword cuts (S-013, `docs/roadmap/bible/atlas-home.md#placeThorns`), in this save-stable order: `home:thorn-woods`, `-peaks`, `-shores`, `-meadow` (`THORNS` in `js/gates.js`: anchors (−22, −60), (85, 30), (30, 95), (−80, 40)). `placeThorns()` runs after `placeReasons()` on its own stream `RNG(seed × 71 + 17)`: `postNear(anchor, 0, 14)` (the ring doubled when nothing is valid) where the default rule (`postOk`) holds in the anchor's region, every 1 m cell centre within 2.4 m is walkable, reached and clear of solids and colliders (1 m), interactables and NPC spots (2.5 m), ≥ 6 m from chests and ≥ 2 m from every earlier pass item. Its reach is `postWalkWith(postSolids(['reasons']))`: a copy of the shared walk grid with the scarf rock stamped in. `generateWorld(seed, { thorns: false })` skips it. `attachPost` gives each ring a circle collider of kind `thornvine` from the highest ground under it to 1.1 m above; a cut ring's collider goes inactive. The pouch at the centre is an interactable of kind `pouch` (`Open · Gem pouch`) once the ring is cut, until `S.chests[id]`; it is no `W.chests` entry |
| `W.courses [{ id, kind, x, y, z, rot, solid, … }]` | The activity courses (S-158a, `docs/roadmap/bible/atlas-home.md#courses`), append-only: `home:course-sled` (`sled`: its start post, `surface`, `width`, `len`, `line` [[x, z]] every 1 m with the run-out past `len`, `sides` [[left, right]] how far the snow reaches at each metre, `cells` under it, eight `gates [{ s, x, y, z, rot }]`, `finish`, `par` in ms) and `home:sled-board` (`sledboard`). `placeCourses()` runs after `placeHollowDoors()` on `RNG(seed × 107 + 47)` (only the board draws): `js/sled/route.js sledRoute` searches the Peaks for the smoothest and most open 120 m descent from the arena's mouth (about 300-350 ms), `sledSides` keeps the snow off whatever stands beside it, `js/sled/ride.js careful` rides it for the par. An island without such a line has an empty list. Solids: `sledpost` colliders, active only once the activity is open |
| `W.spots [{ id, x, y, z, rot }]` | Where the villagers of `js/content/folk.js` stand outdoors (S-068a, `docs/roadmap/bible/atlas-home.md#spots`), append-only: `home:spot-nell-door`, up to 3 m from the point 2 m out from the second cottage's door, facing the plaza (11.99, −10.42 on 7151), and `home:spot-nell-jetty` (S-068b), on the jetty's deck 3 m short of the T-head, by its west rope (0.62 m off the middle, so Pip can pass). `placeSpots()` runs after `placeJetty()` on `RNG(seed × 83 + 29)`: the default rule (`postOk`), ≥ 3 m from every NPC spot and other spot, off the z = 9 test line, ≥ 2 m from every earlier pass's item; reach `postWalkWith(postSolids(['reasons', 'thorns', 'courses']))`. Empty with `generateWorld(seed, { spots: false })`. The six villagers keep `W.npcSpots`. Another land has `<land>:spot-nell` (`addBerth`, S-081, 9a.9), and its people's other places (`duskwick:spot-wick-tower`, S-088, 9a.11) |
| `W.jetty { id, x, y, z, head, items, boat, stage, portal }` | Nell's Jetty (S-068b, `docs/roadmap/bible/atlas-home.md#placeJetty`): the root on the sand ((−13.215, 125.876) on 7151), the T-head's middle, `items [{ id, kind, x, y, z, rot?, when, deck?, solid? }]` (append-only: three `deck`s, 19 `pile`s of which three `old`, `note`, `mooring`, two `bollard`s, `crate`), the boat's two places, the marks of the speech, and its portal record. `placeJetty()` runs after `placeCourses` on `RNG(seed × 79 + 23)`; null on an island without a beach for it (3 of the first 150 seeds), and with `{ jetty: false }`. §9.6 |
| `W.vistas [{ id, x, y, z, rot, look: { yaw, pitch }, to: [x, y, z], solid }]`, `W.hootsBoard { id, x, y, z, rot, solid }` | Hoot's vista posts and his Board (S-076, `docs/roadmap/bible/atlas-home.md#vistas`, §10.10). `id` is the save's key (`home:v1`-`v3`; `js/content/vistas.js` has the names), `look` the view in radians, `to` the top of what is seen, `rot` where the easel's card faces: back at the sketcher. `placeVistas()` runs after `placeSpots()` on `RNG(seed × 97 + 37)`. The Board draws nothing: the valid spot nearest to (r 15 m, bearing 300°) at r 13-17, both ends clear, level, with room to read it, and `STALL_ROOM` off the market carts' pitches (`js/village-layout.js STALLS`), so only one flower box makes way for it. Each post is `postNear()` its anchor on the default rule, where a ray from 1.5 m up reaches `to` over the ground from the post and from the sketcher's place a step back, itself open and reached, in a spot with no tree, bush or boulder in the first 16 m of the view and 2.6 m of room behind the sketcher for the third person's camera (nothing solid within 0.4 m, no bank, on five lines 2.8 m across) if its ring has one, else in the clear spot with the most of that room, else anywhere in the ring. `home:v3` looks at the river as far down it (45 to 25 m) as such a spot allows, not at the Peaks bridge, which is 70 m off behind the Woods' bushes and trees. A realm's finds pass fills `W.vistas` the same way |
| `W.waystones [{ id: 'b1'…'b5', name, region, x, y, z, facing, solid: { hx, hz, h } }]` | Home's Lamplighter benches (S-082a, `docs/roadmap/bible/atlas-home.md#benches`), in `HOME_BENCHES` order (`js/content/benches.js`, append-only): Shellby's Bench by the plaza (facing the Great Tree), the Woods, Peaks, Shores and Meadow Bench; the Shores one stands by the root of Nell's Jetty, off its ramp and the marks of the speech. `placeBenches()` runs after `placeVistas()` on `RNG(seed × 101 + 41)`: `postNear` round the row's point, in its region, where the default rule holds, both ends are ≥ 1 m from solids and colliders, the ground under it is level to 0.18 m, and 1.2-2.6 m ahead is open, walkable and reached; ≥ 2 m from every earlier pass item, portal and back spawn; off the sled run; the Peaks, Shores and Meadow ones (`open` rows) with nothing tall in the middle of the first 15 m of their view (`BENCH_VIEW`); the plaza's one stands on Shellby's side of the z = 9 test line, its whole box ≥ 1.2 m off it. Its arrival spawns `bench_1`…`bench_5` come from `dressKit` (9a.10) |
| `W.pickups [{ kind: 'petal', key, x, z, y?, r?, off? }]` | Finds Pip walks over (S-072, §10.9). Empty on home; a recipe, a finds pass or a module fills it, at any time |

**9.3 Colliders.** `W.colliders`, hashed in 4 m cells: `{ x, z, r (bounding), kind, shape: 'circle'|'obb'|'star', hx, hz,
rot, y0, y1, camTop, rEye, stand, over, canopy, body, … }`. Heights are baked from `COLLIDER_H` (per kind) unless a prop
declares its own. A prop declares its shape where it is made:
`W.addProp(type, x, z, { s, collider: { r | hx, hz | parts: [...], h, cam, eye | eyeS | eyeAdd, sink, stand, shape } })`
at scale 1 (× `s`; `stand` holds for the first part, and for another only if it says so itself, S-084a). Declared boxes are exact, so a declaration must describe the mesh's real footprint. A round
standable top is a dome over the collider's middle (`STAND`); a box's is level and holds up to 0.15 m (`TUNE.move.ledge`) beyond the box, all along it (`standY`: Duskwick's logs). `camTop` is what
the TP arm treats as solid (tree trunks end where the canopy starts); `rEye` is the FP eye's keep-out radius for
circles; `over` marks overhead parts (eaves, awnings), passable from below; `level` (S-084b: the rails of high decks, the Tower's
wall a storey at a time, the lids of rock over a cave) blocks only what is at its own height, a creature by its feet too: whoever stands at or over its top
or with his head under its bottom passes. Every other collider blocks at every height; `canopy` carries a tree
crown's measured underside. House A is a circle plus porch and step parts, house B and the shop are boxes plus parts
(counter, crates, awning posts), and eaves and the awning are overhead parts; chests are boxes; fences are one box per
straight run; bridges have rail boxes and end posts; the Great Tree is one `'star'` outline measured from its model
(`fitTreeColliders`) plus a ring of `gtroot` circles. Other declared kinds: `pedestal` (a circle, r 1.02), `counter`,
`dressing`, `arenaring` (edge-ring stones, solid outside the entrance), `lm_*` (landmarks). NPCs, sleeping bosses, the
fight boss and nearby enemies are dynamic circles (`game.dynamicColliders`, `game.enemyColliders`), not in the hash.

| Method | |
|---|---|
| `nearColliders(x, z, r, out)` | active colliders around (x, z), each once |
| `probeSegment(ax, ay, az, bx, by, bz, radius = 0.22, opts)` or `(a, b, radius, opts)` → t ∈ [0, 1] | first contact of a sphere moved a → b (1 = clear) against terrain, water, bridge decks (from above; a deck of `W.decks` from below too, `under`) and collider volumes up to `camTop` (or the body top with `top: 'body'`); a collider the segment starts inside is ignored. `opts` also receives `t, kind, collider` |
| `groundFor(x, z, feetY, props, out)`, `ground`, `hAt`, `slopeAt`, `walkable`, `walkF`, `walkNormal`, `bridgeAt`, `deckAt`, `standTop`, `standY` | ground height (decks and standable tops only from above), walkability and its margin. **High decks** (S-084b, `W.highDecks`, §9a.8) lie over other decks or over ground one walks on: `bridgeAt(x, z)`, `ground`, `walkable(x, z)`, `surfaceAt(x, z)` and the walk grid do not know them and answer for the ground beneath, except that ground with less than `HIGH_ROOM` (1.9 m) under one is closed. Ask with the feet's height to be told of them: `bridgeAt(x, z, y, up)` (the highest deck at most `up` m over y), `groundFor`, `walkable(x, z, y)`, `surfaceAt(x, z, y)`, `player.warp(x, z, y)`. **Decks on stilts** (S-083; every deck is in `W.decks`) are ground to whoever asks without a height, the grid too; with the feet's height only planks they are on or over count (`onBridge`). Under one the ground decides, by its own depth and slope, and there must be `LOW_ROOM` (1.5 m) from it to the planks (`spareUnder`). Without `W.decks` nothing differs |
| `colliderDist(c, x, z)`, `colliderContains(c, x, y, z, top)` | exact for every shape |
| `eyeKeepOut(eye, feet)`, `eyeCeiling(x, z)` | moves the FP eye ≥ 0.12 m outside nearby colliders and under ceilings (eaves, canopies), continuously |
| `surfaceAt`, `dustColor`, `splatK`, `regionAt`, `inArena` | footstep surface, dust colour, region |
| `fitTreeColliders`, `refreshReach`, `buildWalk`, `buildColliderHash`, `bakeCollider`, `rehash`, `addDynamicCollider` | build-time |

**9.4 Movement collision** (`phys.js`). `moveCircle(W, e, dx, dz, o)` pushes every shape out along its surface normal
(walls slide at any angle); with `o.slide` (Pip) it also slides along the edge of the walkable area (cliffs, deep water)
and uses `walkOK(W, x, z, feetY)` as the ground test (`W.walkable` without hairline slivers under 0.2 m). Walkers that pass
their feet (`feetY`, `grounded`, `on`) get standable tops and one-way deck walls, pass under a stilt deck's rails once
their head is lower than its beams (a collider's `wade`) and meet its stilts there (`below`: nobody on the planks does, nor the camera). An
overhead part (`c.over`) is no wall to any walker whose head is under it, creatures and villagers too: `goesUnder(c, y, tall = HEAD)`. Code that looks
before a creature steps (`ai/walk.js` `freeAhead`, `ai/charger.js`) asks `walksPast(c, y)`: that, a rail of another floor (`level`) or a deck's stilt. `headroom(…)` is the jump ceiling (a deck overhead too), `penetration(…)` the
overlap, `HEAD` (1.0 m) a walker's height. Enemies and NPCs keep `W.walkable`.

**9.5 Post-passes** (the full plan: `docs/roadmap/bible/atlas-home.md#passes`). Everything the island gains after the
shipped generator is a post-pass: a `World` method that runs at the end of `generate()`, after `publishAnchors()`, and
writes only its own list. The rules:

- **Own stream.** Each pass draws only from its own `new RNG(seed × k + c)`, a row of the table below; a pass with no
  randomness (a pure scan) still takes a row. Never draw from `this.rng` or another pass's stream, so adding a pass
  moves nothing that exists.
- **Guard.** Each pass runs in table order behind `if (o.<pass> !== false) { this.place…(); lap('<pass>'); }`, so
  `generateWorld(seed, { <pass>: false })` builds the world without it (the "changes nothing else" tests);
  `generateWorld(seed, { postPasses: false })` skips them all.
- **Touches nothing it does not own.** No additions to `props`, `deco`, `colliders`, `reserved`, `interact`,
  `chests`, `npcSpots`, `bridges` or any other generator list, and leaves `W.walk` / `W.reach` as they were. Its reach
  is the shared `this.postReach()` (S-016): one `buildWalk()` + BFS that `generate()` computes right after
  `publishAnchors()` (lap `postReach` in `W.genT`) and every pass reuses. A pass that must see earlier passes' solids
  (`placeThorns`) uses `this.postWalkWith(this.postSolids([...lists]))`: a copy of the shared walk grid with each
  solid (a circle or a turned box) closed by the `buildWalk` rule, one extra BFS. The shared helpers are `postOk(x, z, reach, pd)` (the atlas default rule) and `postNear(R, ax, az,
  r0, r1, valid, twice = true)` (160 tries in the ring, a 0.5 m scan, then the ring doubled, unless `twice` is false). Its `ok(x, z)` keeps clear of every
  earlier pass's items, never the other way round. Positions are rounded to 0.001 m. Placement never reads the save:
  what shows is decided at runtime from `S.flags`.
- **`attachPost` rule.** An item that must block Pip declares `solid: { r, h? }`, or a box `solid: { hx, hz, h }` turned by its
  `facing` or `rot` (S-082a), or several in its own frame, `solid: { parts: [{ x?, z?, … }] }` (S-082b), in its own record instead of
  adding a collider. A part with `over: m` starts that high and is walked under: a ceiling for a hop and the first-person eye, nothing
  to the third-person camera (the model dithers), and grass grows below it. `body: false` stops nobody and only keeps the grass away.
  A part with `cover: true` is there only while what covers the piece is (`c.cover`; module `kit` sets its `active`).
  `attachPost(W)` (`js/world-post.js`) walks every list in `POST_LISTS` (`reasons`, `thorns`, `courses`, `vistas`, `hootsBoard` (one record, not a list), `waystones`, `beacons`, and
  S-082b's `ruins`, `curios`, `rootGates`, `portals`, `gates`) and adds one collider per solid with `W.addDynamicCollider`; the shapes come
  from `solidShapesOf(item)`, which `postSolids` and the scenery's grass rule read too. Its kind is `post` (`COLLIDER_H.post`: h
  0.67), or the list's (`easel`, `noticeboard`, `bench`, `beacon`, `ruin`) or the item's own kind where `LIST_KIND` / `POST_KIND` name one, `h` m above the
  highest ground under it when `solid.h` is given (a box: above its own `y`); a
  gate that opens sets the collider's `active` to false. It runs once
  (`W._postAttached`), right after the world is generated: `main.js` and the world worker for home, `RealmManager.swap` for any
  realm. Tests and the prints never call it, so
  `tests/fixtures/world-prints.json`, `walk` and `reach` stay byte-identical.
- **Decks, and parts that come and go** (S-068b). A post-pass deck is `deck: { ax, az, bx, bz, w, h0, h1, rails? }` in an item with a `when`
  (a `js/cond.js` condition). `attachPost` turns each into a record of the `W.bridges` shape and each solid into a collider, sorted by condition into
  `W.post [{ when, decks, solids }]`, all of them off. `syncPost(W, holds)` pushes a group's decks onto `W.bridges` and switches its solids on while
  `holds(when)`, and takes them away again: whatever reads `W.bridges` (feet, cameras, the map, footsteps) knows a deck only while it is there.
  `game.syncPost()` asks at every step, and before anybody is stood somewhere (`rebuildWorldState`, `applyWorldState`), so Continue and a spawn on a deck
  work; a deck that came or went has the map drawn again. Today only `W.jetty` has such parts.
- **Tests.** In `tests/world.test.js`: with and without the pass equal on `placementPrint`, `fingerprint`, `walk`,
  `reach`, `unreachable` and every other list; the documented ids in order; every item obeys its rule and is
  reachable (seeds 1–40, read through the per-process cache `worldAll(seed)` in `tests/lib/world-cache.js`). The
  per-pass `{ <pass>: false }` comparison runs on seeds 7151, 1, 2, 3 and 42; every pass at once is compared on seeds
  1–40 against `worldNone(seed)` (`{ postPasses: false }`). Each pass's list hashes to its entry in
  `tests/fixtures/postpass-prints.json` on seeds 1–150 (`tools/postpass-print.mjs` wrote it before S-016; a new pass
  adds its key, an earlier key never changes).
- **Generation-only arrays.** `generate()` sets `RW`, `pathH`, `flatF`, `trailD`, `D` and `_post` to null after the last
  pass (S-016): nothing reads them later. A new runtime reader must keep its array and say so.

| # | Stream / pass | `new RNG(seed × k + c)` | Since | Writes |
|---|---|---|---|---|
| g1 | world main (`this.rng`) | 7, 3 | shipped | terrain, layout, scatter |
| g2 | landmarks | 13, 5 | shipped | `landmarks` |
| g3 | woods gaps (clearings, trails) | 17, 3 | shipped | `woodsGaps` |
| g4 | coins (gem chests) | 31, 17 | shipped | `chests` `coin_*` |
| g5 | path dressing (waymarkers) | 7, 11 | shipped | `waymarkers`, `edgeStones` |
| g6 | `placeShells` (guard `shells`) | 41, 29 | shipped | `shells` |
| g7 | `placeLanterns` (guard `lanterns`) | 53, 7 | shipped | `lanterns` |
| g8 | `placeSecrets` (guard `secrets`) | none (scan) | shipped | `secrets` |
| 1 | `placeReasons` (guard `reasons`) | 67, 13 (`7151 × 67 + 13` on the home seed) | S-004 | `reasons` |
| 2 | `placeThorns` (guard `thorns`) | 71, 17 (`7151 × 71 + 17` on the home seed) | S-013 | `thorns` |
| 3 | `placePortals` (guard `portals`) | 61, 11 (`7151 × 61 + 11` on the home seed) | S-026 | `portalAnchors`, `spawns` (back spawns) |
| 4 | `placeRootDoor` (guard `placeRootDoor`) | 73, 19 (`7151 × 73 + 19` on the home seed) | S-056a | `rootDoor`, `spawns.nook_door` |
| 7 | `placeHollowDoors` (guard `hollowDoors`) | 89, 31 (`7151 × 89 + 31` on the home seed) | S-073 | `hollowDoors`, `spawns.hollow_1`, `hollow_2` |
| 8 | `placeVistas` (guard `vistas`; runs after rows 11, 5 and 6) | 97, 37 (`7151 × 97 + 37` on the home seed) | S-076 | `vistas`, `hootsBoard` |
| 9 | `placeBenches` (guard `waystones`; runs last, after all of them) | 101, 41 (`7151 × 101 + 41` on the home seed) | S-082a | `waystones` |
| 11 | `placeCourses` (guard `courses`) | 107, 47 (`7151 × 107 + 47` on the home seed) | S-158a | `courses` |
| 5 | `placeJetty` (guard `jetty`; it runs after row 11, which shipped first) | 79, 23 (`7151 × 79 + 23` on the home seed) | S-068b | `jetty`, `spawns.jetty_end`, `beacons` (its lamp) |
| 6 | `placeSpots` (guard `spots`; it runs after row 5) | 83, 29 (`7151 × 83 + 29` on the home seed) | S-068a | `spots` |

g1–g5 are the generator's own streams; g6–g8 and the numbered rows are post-passes (`placePortals` is not in `POST_PASSES` /
`postpass-prints.json`: its own tests in `tests/world.test.js` cover it; `placeRootDoor` writes one record, not a list, so
it has its key in the fixture and its own on / off test, `hootsBoard` is such a record too, and so does `placeJetty`; `spots` gained a row with it, so that key changed). A new pass takes the next row of the atlas
table; append, never renumber. No two streams collide on seeds 1–200 except the
generator's own pair at seed 1 (g2 and g5, shipped). To add one: a `place<Name>()` method with the rules above, its
guard line after the last pass in `generate()`, its list in §9.2, its key in `POST_LISTS` if it has solids, and the
tests above.

**9.6 Nell's Jetty and the sea chart** (S-068b). One root on the beach below the lighthouse; everything else is an offset from it (`js/content/jetty.js` `JETTY`).
What is there follows two flags, for the eye (module `jetty`: `state()`), the feet (`syncPost`) and Use alike:

| Save | In the picture | Solid | Use |
|---|---|---|---|
| before `wennaAwake` | nothing | nothing | nothing |
| `wennaAwake` | the three east pilings of the jetty before, the mooring post with Nell's note, the *Dandelion* tied to them | those posts; the boat, because Pip can wade to her stern there | `Read · Mooring post` (`game.jetty.spots`; two texts by `lanternGot`) |
| `jettyOpen` | the ramp, the 22 m deck on pilings with rope rails, the T-head with two bollards, a crate of nets and the new mooring post, the boat at its east side; the kit's lamp beside the ramp's foot, lit from dusk to dawn (`W.beacons` `home:jetty-lamp`, module `kit`; `game.jetty.without(id)` keeps it out of a scene that shows the beach before the jetty) | the decks, rails as on a bridge, every post | `Sail · the Dandelion` (the portal `home:jetty`) |

The deck stands 1.3 m over the sea and 0.8 m over the sand at its root, so a 3 m ramp leads up to it. The T-head has no rails: the water round it is too deep to
step into. The kit's pieces (`js/props-kit.js`) are merged into one mesh a state (`layout` in `js/jetty-mod.js`): five draw calls with the boat and the ink lines, three beyond 48 m (`INK`). `game.jetty.show('' | 'old' | 'built' | null)` is
a scene's word on what is in the picture (`''`: nothing; `null`: back to the save's). While the speech waits for Pip nothing spawns within 34 m of the root (`game.jetty.quiet`, asked by `js/spawn.js`), and the
critters already there do not keep it from starting (`shoo`, §15c). The planks have no ink: `deckInk` puts one line round the deck's outer edge into the mesh's hull.
A GLB in `home_jetty` (S-079) is the whole built jetty in metres, its origin the root at sea level; the decks, posts and prompts stay where `W.jetty` has them. `model_dandelion` is the boat, in metres from her waterline.

A portal with `how: 'sail'` has `to: null`: it is open while its `needs` hold, whatever lies in the fog, and Use calls `ui.openChart(S, realm)` (`ui.menu = 'chart'`): a card with the
`ChartCard` view of `js/hud/chart-card.js`, its caption line and three ways out (`{pause}` or pad B, the ✕, a press beside the card). `chartView` (`js/chart.js`) says what is on the chart and which
lands are fog (their realm missing, hidden, or its `open` condition failing). Before `item:chart` it is a sketch of home and Duskwick. A land in the fog says why nobody sails there, an open one asks whether to sail (S-081, 9a.9), the one Pip is in closes the card. S-080
puts the same view on the map card's World tab. **After chapter 8** (S-091): `darkBeacons(S, REALMS)` is the list of the isles of chapters 9-11 (`ISLES`) that can be sailed to and whose beacon is dark; `null` before `ch8` and once three burn. With no quest to follow,
`js/hud/nav.js objective` answers "Relight a beacon" with the way to the nearest jetty (`{ id: 'quest-beacons', way: true }`, so it wears a quest's marker) while the list has one, and `js/ui.js` says "To be continued ✿" while it is empty.

## 9a. Realms (`js/realms/index.js`, `world-realm.js`, `recipes/*.js`, `manager.js`, `place.js`; `js/world-view.js`) — bible: `docs/roadmap/bible/systems.md#realms`, `#realm-registry`, `#realm-swap`

Every land, dungeon, interior and variant is a **realm**: one loadable World with its own seed, grid size, recipe,
views and spawns. One realm is active at a time, plus at most one resident parent. Home is today's island, generated by
the untouched `generateWorld(7151)`. Built in M03 (S-016 - S-022); every land step reads this section. Numbered 9a so
§10 - §20 keep their numbers. The other sections point here: §2 lists the files, §12 the save's `realm` field and
Continue, §17 `G.debug.realm` and `G.debug.perf.views`, §18 the `realm` suite, §9b dungeons and house interiors. M04 added the portals (9a.6, S-026) and each realm's own
look and sound (9a.7, S-027 / S-028); its saves, conditions, bundles and chapter tests are §12, §12a, §14.5 and §18a.

**9a.1 The realm contract.** What code may read on any `W` (`game.world`), whatever the realm:

| Field | Meaning |
|---|---|
| `W.realm` | the realm id (`'home'` from `decorateHome`; a `RealmWorld` sets it from `R.id`). Code that is home-only checks `W.realm !== 'home'` (a missing `realm` reads as home: `(W && W.realm) \|\| 'home'`) |
| `W.size`, `W.half`, `W.n` | the grid (S-017): `size` m square, `half = size / 2`, `n = size + 1` height samples per side, from `new World(seed, { size })` (home 360, sandbox 96). Never read the module constant `SIZE` for a world: water, the minimap and hash keys follow the instance (keys are safe to ±4 km) |
| `W.spawns { id: { x, z, facing, name?, y } }` | the named arrival points; `REALMS[id].arrive` names the default. Home has `tree` (the old `W.spawn`, facing π), then its portals' back spawns (`well`, `cottage_1`-`5`, `lighthouse_door`, `miso_back`, `rootgate`; S-026; `nook_door`, S-056a). `y` is filled by `anchors()`. `W.spawn` stays the reachability seed and dizzy fallback |
| `W.portals [ … ]` | the realm's portal records (S-026, 9a.6), the `systems.md#portals` shape with a paired `to: { realm, spawn }` and a `back` spawn in this realm; home's nine from `placePortals` and the root door's (§9.2), a recipe's from `places()` (the sandbox's `sandbox:home`) |
| `W.waystones` | the Lamplighter benches (S-080, 9a.9): `[{ id: 'b1', name, region, x, z, facing }]`, in id order, `region` an id (or index) of `W.regions`; `dressKit` adds `y`, `solid` and the spawns `bench_<n>` (S-082a, 9a.10). Unset where there are none |
| `W.berth` | where the *Dandelion* lies in a land that has a jetty (S-081, 9a.9; `addBerth`): `{ id, x, z, rot, y, solid, tie: { x, y, z }, bollard? }`, one record. Unset on home, whose own is `W.jetty.boat` |
| `W.bazaar` | where Kinako's Floating Bazaar is moored in a land that has a pier for it (S-092; `addBazaar`, `js/realms/berth.js`): `{ id, x, y, z, rot, solid, tie }`, one record; its solid is the third-person camera's alone (`body: false`) and is on only while he is in |
| `W.beacons` | the Lamplighter beacons and jetty lamps (S-082a, 9a.10): `[{ id, kind: 'beacon' \| 'lamp', x, z, y?, rot?, s?, lit?, needs? }]`. Unset where there are none (home has Nell's Jetty's lamp, `home:jetty-lamp`, `needs` `flag:jettyOpen`) |
| `W.ruins`, `W.rootGates`, a portal's `piece`, a `star_door` in `W.gates` | the rest of the kit (S-082b, 9a.10). Unset, or without them, where there are none |
| `W.curios` | things to Look at or Read (S-082b, 9a.10): `[{ id, prop, verb: 'Look' \| 'Read', label, lines: [id, id?], x, z, y?, rot?, s?, h?, aim?, off? }]` |
| `W.storyMarks` | where a story happens or leaves its mark (`placeIsleStories`, stream `seed * 73 + 7`; each side-story step adds its rows). Unset where there are none; each is a point of interest for the coverage proof. Duskwick's are the eight stilt lamps, `kind: 'lamp'` (S-091b, §15c). Mote's traces are another kind (S-090b): `{ id: '<realm>:mote-trace', x, z }`, the middle of the scorched spiral; `dressKit` adds `kind`, `y`, `rot`, `lamp`, `solid` (`dressTrace`, `js/realms/dress.js`; §15c) |
| `W.secrets` | the land's keepsakes: home's from `placeSecrets`, another land's `[{ id: '<realm>:k<n>', x, z, y?, rot? }]` from its finds pass, with a row in `js/content/keepsakes.js` (S-082b, §12) |
| `W.chests`, `W.rocks` | a land's chests, `{ id: '<realm>:c<n>', x, y, z, rot, kind: 'coins', amount, look: 'lamplighter', solid, gate?, under? }`, and the rock round its finds, `{ id, kind: 'bank' \| 'alcove' \| 'heap', tone, x, y, z, rot, solid, gate? }` (S-086a, 9a.11) |
| `W.regions` | the realm's own region table (S-027), rows shaped like `data.js` `REGIONS` (`id`, `name`, `sub`, `music`, `ambient`, `enemies`, `max`, and `town: true` for a town, where no enemy comes or walks, S-089); `W.reg` holds indices into it. Home's is `REGIONS` itself (`decorateHome`, by reference); a `RealmWorld` takes its recipe's static `REGIONS` (the sandbox: one `sandbox` region), else one region named after the realm, and `fillRegions()` fills `reg` (default 0). Every "region Pip is in" lookup reads it (`game.regions`, `atmo` fog, `spawn`, `ambient`, the minimap labels, the region card, debug); `REGION` (home's index enum) and `completion.js` stay home-only. Region visits: home `S.visited[index]` as shipped, elsewhere `S.visited['<realm>:<regionId>']` (`game.visitKey`) |
| `W.palette` | the realm's look (S-027, `js/realms/palettes.js`, `art-audio.md#palettes`): `PALETTES[R.palette]`. Home's is the shipped values themselves (`TUNE.atmo.fog`, `sky-keys.js` `KEYS` / `CLOUD` / `WATER`, the 7 splat keys), so home is unchanged. Consumers: `atmo.js` fog per region (`fogOf`: the palette's row, else `TUNE.atmo.fog`'s), `Sky.onWorld` (sky rows from `skyFrom(KEYS, palette.sky)`, cloud tints from `cloudFrom`, the far sea, `skyFixed`), `terrain.js` (the 7 layer keys and the cliff, each falling back to home's slot texture while its art is missing; the water colours) |
| `W.genMs`, `W.genT` | generation time and its per-stage laps (home: one lap per pass, `postReach` included; a `RealmWorld`: `terrain`, `regions`, `places`, `reach`, `splat`, `post`) |
| `W.reach`, `W.walk`, `W.unreachable`, `W.carved` | as on home (§9.1); a recipe must leave `unreachable` empty |
| `W.props`, `W.deco`, `W.colliders`, `W.interact`, `W.chests`, `W.reserved`, `W.bridges`, `W.lamps`, `W.houses`, `W.npcSpots` | as on home; empty lists (`npcSpots`: `{}`) when the recipe places none |

**Home-only anchors** (§9.2). A `RealmWorld` leaves these unset: `null` (`greatTree`, `pedestal`, `plaza`,
`meadowCenter`), empty (`arenas {}`, `paths {}`, `landmarks []`, `islets []`, `woodsGaps`, and every post-pass list:
`shells`, `lanterns`, `secrets`, `reasons`, `thorns`) or `undefined` (`shots`, `signpost`, `shop`, `treePos`, `glade`,
`pen`, `lhFallback`, `skyPick`, `hcSpots`, `plazaMask`, `pathF`, `pathDefs`, `river`, `riverDef`, `ponds`, `waymarkers`,
`edgeStones`, `coinPicks`). Code that reads one guards it, as S-020 / S-021 made the shipped readers do: Scenery skips
the Great Tree, the shop and the plaza paving (`js/scatter.js`, `js/terrain.js`), `rebuildWorldState` builds no seeds,
vines or villagers without a pedestal, tree, arena or `npcSpots` (`js/game.js`), wp9-world skips the crown, landmarks,
plaza dressing and waymarkers it has no anchors for (`js/world-mod.js`), the minimap and compass drop the tree, altar and arena marks
(`js/hud/nav.js`), `act1` does nothing outside home (`js/act1-mod.js`), and dizzy wakes Pip at the land's last bench (9a.9), else the realm's arrive spawn
(`wakeSpot`, `js/combat.js`). A new reader of a home anchor must do the same; the `realm` suite's "no module errors"
gate catches one that does not.

**9a.2 The registry and recipes.** `REALMS` (`js/realms/index.js`) is pure data, one entry per realm:

| Field | |
|---|---|
| `id`, `name` | the key, and the name the loading card and the arrival banner show |
| `kind` | `overworld`, `cavern`, `sea`, `floating`, `sky`, `crown`, `variant`, `dungeon`, `hollow`, `interior` (`systems.md#realm-kinds`: grid, far plane, time of day; `dungeon` and `hollow` save their entrance, `realmSave`) |
| `size`, `seed` | the grid in m and the seed (`generateRealm(id, { seed })` overrides it; saves and New Game always use `game.homeSeed` for home) |
| `recipe` | `'home'` (`generateWorld` + `decorateHome`) or a key of `RECIPES` |
| `palette`, `music` | the palette id (`PALETTES` in `js/realms/palettes.js`, S-027; an unknown id is home's) and the realm's main track id (documentation: what plays is each region's `music`, else `W.palette.music`, `game.updateMusic`) |
| `tracks`, `beds` | optional `{ name: def }` music tracks and `{ name: bed }` ambience beds the realm brings (S-028, `art-audio.md#music-format`): `RealmManager.swap` registers them with `G.audio.addTrack` / `addAmbience` before the realm's first build, once per page, on every way in (enter, portal, Continue, `?realm=`). The sandbox: `tracks: { sandbox: { from: 'meadow', transpose: 2, bpm: 96, drop: ['perc'] } }` |
| `lit` | optional (S-085): the condition (`js/cond.js`) that ends the land's dimness, e.g. `'flag:beacon:duskwick'`. Until it holds `game.landDim` is true: the land's track plays at layer 0 (without its signature voice, `layers: { lead2: 1 }`) and its bed at its `dim` rates; it changes within 2 s of the flag, wherever Pip stands (`audio-bus.js stepAudio`) |
| `hidden`, `debug` | `hidden: true` until the step that makes the realm whole (the close-out checks it); a `debug: true` realm is entered by `?realm=` and Continued in only on a `?debug=1` load (`bootRealm`, `savedRealm`); so is a `hidden` one whose `hiddenTill` does not hold for the save (a tester's `?realm=under_roots` must not shut his save in there) |
| `parent` | the realm kept resident while this one is active (9a.3), or `null` |
| `arrive` | the default spawn id |
| `views [4 × { x, z, yaw, pitch }]` | the 4 fixed views the `realm` suite's budget gate measures in both cameras (home's are four WP7 perf views, `perfLocations` in `js/perf/locations.js`). The engine's radians (yaw 0 south, π north). A land from Duskwick on writes them as its atlas does, through `bearings([...])`: `yaw` a compass bearing in degrees (0 north, clockwise), `pitch` in degrees, and an optional `y`, the height `perf.views` holds the eye at |
| `open`, `bollard`, `dash`, `benches`, `rootgate` | a land players sail to (S-083, `systems.md#realm-registry`): when the chart may list it, where the *Dandelion* ties up and what the land grammar expects of it. Read by later steps (S-080 on). Its recipe's `postPasses` calls `addBerth` (S-081, 9a.9) |
| `enemies` | the land whose spawn tables fill its region rows (`REALM_SPAWNS` key, S-089, §10.4); none: the recipe's rows as they are |
| `tod` | optional: a number 0-1 renders the realm frozen at that hour (`game.realmTod`) and holds `S.tod` (leaving resumes the global clock where it was) |

Open to players: `home`, `cloudbell`, `duskwick` (S-091; 9a.8; `open: 'flag:ch7'`), `nook` and `under_roots` (`hiddenTill` Wenna wakes), and behind home doors that wait for the Lantern `lighthouse`, `hollow_home_1`, `hollow_home_2` (kind `hollow`) and `puddles_grotto`, and behind Duskwick's own round doors `hollow_duskwick_1`, `hollow_duskwick_2` (S-093); the hidden debug `sandbox` (96 m, seed 9001, `parent: 'home'`, spawns `jetty`, where one arrives (S-081; `W.spawn`, in its print, is still `centre`), `centre`, `north`, `east`, and `cottage` at its
house front, S-054), with its debug children `sandbox_dungeon` (S-050) and `sandbox_cottage` (S-054), and `sandbox_gates`
(S-048).

`generateRealm(id, o)` → a World: home is `decorateHome(generateWorld(o.seed ?? R.seed, o))` (adds `realm`, `spawns`,
`portals`; prints byte-identical to `generateWorld(7151)`); any other realm is `new RECIPES[R.recipe](R, o)` then
`.generate(o)`. An unknown id or recipe throws. Generation is pure data: no Three.js, no DOM.

`RealmWorld extends World` (`js/realms/world-realm.js`) reuses World's grid, queries, collision and reachability and
runs a fixed pipeline, each stage lapped in `genT`: `terrain()` (fill `H`, sea level 0) → `computeSlope` →
`regions()` (default: region 0 everywhere) → `places()` (props, deco, interactables, chests, `spawns`; must set
`W.spawn`, the reachability seed) → `reachability()` (BFS; targets from `reachTargets()`: every spawn, chest,
interactable and portal) → `splat(lo, hi)` (default: grass above `hi`, sand below `lo`) → `buildColliderHash` →
`anchors()` (each spawn's and portal's `y`) → `postPasses(o)` (none yet; skipped with `{ postPasses: false }`) → the
generation-only arrays dropped, as on home (§9.5). A recipe draws only from `W.rng` (`RNG(seed × 7 + 3)`) and
`W.noise` (`makeNoise(seed)`) in a fixed order.

**To add a realm** (and its recipe):
1. `js/realms/recipes/<recipe>.js`: `class <Name>World extends RealmWorld`, overriding the stages it needs (at least
   `terrain` and `places`), then `RECIPES.<recipe> = <Name>World`. Import the file from `js/realms/index.js`.
2. Its `REALMS` entry with every field above, `hidden: true`, and its 4 `views` on reachable land.
3. Its finds: `node tools/realm-stats.mjs` lists them in `js/realms/stats.js` (§15f). Freeze its prints: `bun tools/realm-print.mjs <id>` writes `tests/fixtures/realm-prints/<id>.json` (`printOf` in
   `tests/lib/world-print.js`: `landPrint`, with the walk and reach grids, for a land; `realmPrint` for a debug realm; `dungeonPrint` for a compiled map); `--check` compares. Once written, only post-passes on their own RNG add to it
   (`systems.md#realm-kinds`).
4. Unit tests in `tests/realms.test.js`: the registry test covers the entry; add the realm's own shape, determinism,
   prints, reachability (no `unreachable`, every spawn walked and reached) and `genMs` checks, as the sandbox's.
5. The in-page gates come for free: the `realm` suite generates one gate set per `REALMS` entry (9a.5). Run
   `node tests/inpage.mjs realm` and keep the budget rows for the PR.

**9a.3 Teardown, rebuild and the resident set.**
- **The view** (`js/world-view.js`): `buildWorldView(W, scene)` → `{ terrain, water, scenery }`, each with `dispose()`
  that frees what that build made (recorded with `own()`; shared materials and the model cache stay). Every
  world-bound object that owns GPU resources has a `dispose`; a new one must too.
- **The core and the modules**: `game.setWorld(W, parts)` (§6) points `game.world`, `G.world`, `game.scenery`,
  `game.terrain`, `game.water` at the new build, runs `rebuildWorldState(W, prev)` (tree colliders, cut hash, seeds,
  vine walls, lamp halos, villagers; `applyWorldState` with a session running), then every module's
  `onWorld(W, prev)`, and gives a new W its map card (`W.mapCanvas`, kept on the World). A module that binds to the
  world builds that state in `onWorld`, disposing its old build first, and calls `this.onWorld(game.world, null)` from
  `attach`. Today: `wp7-perf`, `wp8-atmo`, `wp9-world`, `act1`.
- **Rebuild in place** (`rebuildWorldView`, `G.debug.world.rebuild()`): the same World, a new view, every `onWorld`
  again, then the WP7 warm-up; `renderer.info.memory` must come back within ± 2 (the `realm` suite runs it 3 times).
- **The resident set**: at most two realms, the active one and its parent. Entering a realm whose `parent` is the realm
  Pip leaves, or an interior by a door (S-054, 9a.6: whichever realm the door is in), keeps that one: its terrain group, water mesh and Scenery root are taken **out of the scene** (not hidden,
  so no traversal sees them: the WP7 culler and light scans, the atmosphere's water lookup, warm-ups) and the World
  stays in `game.realms.resident`. Two costly module parts also keep their build: wp9-world's dressing
  (`stashBuild`) and the villagers (`W.keptNpcs`); the Great Tree's collider fit is not redone for the same tree.
  Returning reuses it all with no generation (`genMs` 0); everything else rebuilds through `onWorld`. Entering any
  other realm frees the resident (`disposeResident`). Cut props regrow per World (`W.regrowList`).

**9a.4 The swap.** `game.realms` (`G.realms`, `RealmManager`) `enter(id, spawnId = R.arrive, how = 'debug')` →
Promise of `{ ok: true, …realms.last }` once the fade in is done, or `{ ok: false, why }` at once. `why` is
`'unknown realm <id>'` or `refuse()`'s first match, in this order: `busy` (a swap running), `not playing`
(`game.state` ≠ `play`), `boss intro`, `fight`, `cutscene` (a cutscene or scene), `modal` (dialogue, shop or menu),
`fade` (a transition), `beat` (a `game.later` beat pending, Pip frozen or holding an item up), `dizzy`, `airborne`.
The steps (`systems.md#realm-swap`):
1. Input lock (`player.frozen`), fade out 0.35 s.
2. The loading card (`ui.showRealmCard(name, id)`: `load_<id>` art when it exists, else a dungeon's or Hollow's land's, `cardOf` in `js/realms/place.js`; its title is always
   the realm's own name), one painted frame. On an upright screen it shows the entry's `tall` file, the same painting made for it (`load_sailing`), or the slice of the wide one at `at`, its
   landmark's place across it (`assets/manifest.js`), with the name in the calm foot: a new land's card gets its `at`. The art of every realm an open portal
   leads to is fetched and decoded as Pip arrives (`nextCards`, `ui.cardArt(id)`), any other's as the fade begins (`enter()`); one that is not there
   yet is waited for, 0.3 s at most, and until it has decoded, or when it does not come, `loading_bg` shows in its place.
   How `sail` (S-081): the sailing card (`load_sailing`, with a tip: `showRealmCard(name, 'sailing', tip)`), up for `CROSSING.min` (4 s) at least; the
   rest of what 9a.9 says of a crossing.
3. Save (`S.realm = { id, spawn }` of the realm left, Pip's spot there; `realmSave`, §12).
4. Teardown: `resetEntities` (the gems a chest threw and Pip left lying were paid in step 3, before the save: `game.payOwed`); the view disposed, or kept as the resident parent (9a.3). Then `keepAssets(id, prev)`
   (S-029): every loaded realm's assets except `id`'s and, when one is the other's parent, `prev`'s are freed
   (`Assets.unloadRealm`), so the sandbox's art stays back home and goes when a third realm enters.
5. (Ahead of 3 and 4, under the card: the world is never half gone while the network works) `requestBundle(id)` asks
   the service worker to cache the realm's bundle (§14.5; also on `EV.PORTAL_SEEN`, for the portal's `bundle` or its
   target realm), then `await Assets.loadRealm(id)` (S-029); missing keys fall back. The bundle is the one the `REALMS` entry's
   `bundle` names (`bundlesOf`, S-062: the Nook wears Under the Roots' walls; S-093: a list, for a realm that wears two lands'), else the realm's own.
6. `generateRealm(id)`, or the resident parent again (home from `game.homeSeed`, with `attachPost`).
7. `buildWorldView` (or re-attach the resident's), `game.setWorld`, home's actors when in play, the WP7 warm-up on the
   new view only.
8. Pip placed at the spawn on walkable ground (`walkableNear`, ≤ 6 m), facing it (Continue: his saved spot when it is
   walkable and outside an arena, on the floor he was on: `S.py`, §12), and a step aside of whoever stands there (`game.stepAside`, §10.6); save again, now in the new realm.
9. Fade in 0.35 s; the arrival card (home: its region card; another realm: its name); `EV.REALM { id, prev, spawn,
   how }` (`how`: `debug`, `boot`, `continue`, `portal`, `door`, `skyride`, `bench`, `sail`).

`realms.last = { id, prev, ms, genMs, buildMs, worldMs, warmMs }`: `ms` the swap's own work (steps 3-8, not the fades
or the card's frame), `buildMs` the build, `setWorld` and warm-up (`worldMs`, `warmMs` its parts); logged under
`?debug=1`. A swap that throws unlocks the game, gives the realm Pip is still in its view back and fades in (`failed`). Other entries:
`afterSession(isNew)` (the session's opening fade: `?realm=` once per debug load, else the saved realm on Continue),
`homeNow()` (home at once, no fade, save or event: New Game, Continue, the in-page tests), `RealmManager.mode =
'reload'` (debug only: reloads with `?realm=`).

**The way home is meant to be quick** (under 100 ms from an interior; tested at the root door and the lighthouse). The resident World and its view only come back into the scene, but every module's `onWorld` runs, so what it works out there is paid each time.
  A shape that follows from the World alone is kept with it, in a `WeakMap` keyed by the record it is made from: the arenas' vine walls (`js/fight.js`) and the sled run (`js/sled/sled.js`), 28 of 71 ms before S-087. `dispose()` on such a shape is fine: it only frees the GPU's copy.
  Where the rest goes at home (2026-12, this laptop): about 13 ms `renderer.compile`, 6 the gulls' and shafts' programs, 4 the dungeon module, 3 each the run and the easels.

**9a.5 Debug hooks and gates.** `G.debug.realm(id, spawn)` → `realms.last` (hidden realms included; runs the fade
frames itself under the manual clock); a debug load's `?realm=<id>&spawn=<id>`; `G.debug.world.rebuild()`;
`G.debug.perf.views(id)` (the budget rows at the realm's views, §17). The in-page `realm` suite (§18; CI jobs `realm-1` to `realm-3`)
gives every `REALMS` entry, but for a debug realm whose recipe a shipped one uses, its gates with no new test code: enter, leave, re-enter 3× with no leaks (not home);
spawns, every portal's back spawn and (its realm in `REALMS`) its paired spawn walkable and reached; no module errors in 60 frames; fog applied (far ≤ 300, ≤ 120 for
`crown`, `dungeon`, `hollow` and `interior`); main ≤ 200 / total ≤ 300 calls and ≤ 1.3 M triangles at each view in both cameras.

**9a.6 Portals** (S-026, `js/portals.js`, `docs/roadmap/bible/systems.md#portals`). A portal is a record in `W.portals`:
`{ id, x, y, z, r: 1.2, facing, to: { realm, spawn }, how: 'use'|'walk'|'climb'|'sail'|'touch', verb, name, needs,
locked: null | { needs, say }, bundle, back }`. `portalState(p, S, ctx)` (ctx: `game.talkCtx()`) decides what it is:
- `hidden` while `needs` fails (`cond.test`), or while `to.realm` is not in `REALMS` or is `hidden` there ("Hidden until
  whole"). Nothing is offered: a portal standing on an interactable leaves it as shipped (the well Peeks, doors Knock).
  A realm whose `REALMS` entry has `hiddenTill` (a condition; S-056a, the Nook's `'flag:wennaAwake'`) is hidden only until
  that holds for the save, so what is built early opens with its story and needs no second switch. `under_roots` takes the
  same field. While Pip is himself in a realm still hidden for his save (`?realm=` on a debug load) its portals lead into hidden realms,
  too: a tester gets out again.
- `locked` while `locked.needs` fails: offered, and Use says `locked.say`.
- `open` otherwise.

A `use` portal is a targeting candidate of kind `portal` (`js/targeting.js`): one standing on an interactable (within
0.01 m: the well, a door) takes that interactable's place, aim point and reach (but whoever looks down into the well still Peeks: `WELL_LOOK`, S-077); one on nothing (the lighthouse door, the
root-gate) is aimed like a door (or `aim` m up: a stair in the floor) with reach `TUNE.combat.portalRange` (1.6 m). Pinch's chalk marks are on
the lighthouse door over its portal's aim (`aim: 1`): of the two the one nearer the crosshair answers, by angle and in the third-person fallback alike
(`findTarget`; the one held for `markDeg` 0.5° more). A portal, or any interactable, with a `front` (a bearing) is offered only while Pip and the
camera are both on that side of it (a Hollow's door, §9b.11). Its prompt is `verb · name` (`Enter ·
The well`). Use (`game.usePortal`, `js/interact.js`) on an open one sets `realms.lastPortal` and calls
`realms.enter(to.realm, to.spawn, 'portal')`. A `sail` portal (S-068b, `home:jetty`; S-081, `<land>:jetty`; `to: null`) is offered the same way and opens the sea chart (§9.6). A `walk` / `climb` portal is checked each fixed step
(`RealmManager.stepPortals`, module `portals` `afterStep`): Pip grounded inside `r`, the portal open, at least
`WALK_HOLD` (1.0 s) of steps since he last arrived in a realm (so he is never bounced back) and `refuse()` clear; a
refused swap just waits for a later step, with no toast. First sight (`seePortals`, `afterCamera`, 4 times a second):
an open portal within 40 m of Pip whose point 1 m up is in `game.frustum` emits `EV.PORTAL_SEEN { id, bundle, realm }`
once per page session (S-029a: `RealmManager` asks the service worker for `bundle`, else the target `realm`, §14.5). `G.debug.portals` (§17): `list()`, `force(id, to?)` (lifts `needs` and the
hidden-realm rule, `to` replaces the destination; page session only, never saved), `unforce(id?)`, `showHidden(on)`
(`?debug=1` loads only). Every portal's `needs` and `locked.needs` and every `to.realm` (in `REALMS` or the
systems.md registry ids, `PLANNED_REALMS`) are linted in `tests/content.test.js`. The sandbox's `sandbox:home` (a
walk-in portal at (0, 8) to home's `tree`, back `centre`) replaced S-021's `portal-debug` interactable.

**Doors** (S-054). A record with `door` set is a door: a house door of home's by its index (`placePortals` rows anchored
on `door:<n>`; `0`-`4`, the same `n` its `W.interact` record carries, its `DOOR_LINES` index), or `true` for any other (an
interior's way out, the sandbox's house front). `DOOR_PORTALS` maps a house door's index to its record, filled from the
active world on every `onWorld` (`fillDoorPortals`). While `doorPortal(it, S, ctx)` is null (the portal hidden: every home
door today) the door is as shipped. Once it is offered, the first Use still says the door's own line and sets
`seen:door:<n>`; after that the portal takes the door's place. `usePortal` through a door passes `how: 'door'`, and into an
interior also `{ from: { realm, spawn: p.back } }`: the realm left stays resident and the interior's `<id>:exit` portal is
pointed at that door's back spawn (after a Continue inside, at the data's `exit`).

The root door (`home:rootdoor`, S-056a) is a door with no line of its own: `door: true`, `Enter · Pip's Nook` from the first
time it shows.

**Home's portal records** are the post-pass `placePortals` (§9.2 `W.portalAnchors`; pass row 3 of
`atlas-home.md#passes`, its own stream `new RNG(7151 * 61 + 11)`, of which only the root-gate draws). They come from
`HOME_PORTALS` in `js/content/portals.js`, append-only (the row's index is its place in `W.portalAnchors`), with the
systems ids and realm ids of `systems.md#portal-table` and `#realm-registry` (reconciliation R10, which S-031 also
applied to `atlas-home.md#placePortals`): `home:well` → `puddles_grotto`, `home:cottage1`-`5` → `cottage_dormy`,
`cottage_nell`, `cottage_hazel`, `cottage_mochi`, `cottage_thistledown`, `home:lighthouse` → `lighthouse`,
`home:miso_back` → `miso_back`, `home:windmill_gate` → `rootdeep` (spawn `windmill`). Every one stays hidden until the
step that builds its realm adds it to `REALMS` and makes it whole. The lighthouse's is (S-075b): a `door: true` record that waits
for `flag:lanternGot`; and the well's (S-077), which waits for the first Peek with the Lantern (`flag:ss07.peeked`).

The two fairy rings' (`home:fairyring1`, `home:fairyring2`, S-073; pass row 7) need `item:lantern` and `flag:gate:home:hollow1` / `2`, which the
lit Lantern sets by opening the panel: §9b.11.

**To add a portal**: on home, a new row at the end of `HOME_PORTALS` (`anchor` one of the kinds `placePortals` resolves;
a new kind is added there, drawing only from the pass's stream and only after the earlier rows); a portal owned by
another home pass (`atlas-home.md#placePortals` lists them) is pushed by that pass onto `W.portalAnchors` the same way;
in another realm, the recipe's `places()` pushes the record onto `W.portals` with its `back` spawn in `W.spawns`. Its
`needs`, `locked.needs` and `to.realm` must pass the content lint, and the `realm` suite's walkable-exit gate checks its
back spawn (and its paired spawn once the target realm exists) with no new test code.

**9a.7 Look and sound per realm** (S-027, S-028; bible `art-audio.md#palettes`, `#music-format`). A realm's look is
its palette (`REALMS[id].palette` → `paletteOf(id)` → `W.palette`, 9a.1), its regions are `W.regions` (9a.1) and its
music and ambience are its own `tracks` and `beds` (9a.2), so a new land changes no shared code:
- **A palette** (`PALETTES` in `js/realms/palettes.js`, pure): `{ id, swatch, sky, skyFixed, cloud, fog, water, layers,
  cliff, grade, music, ambience }`. `sky` is `{ day: [top, horizon], gold, dusk: [top, horizon], night: [top, horizon] }`:
  `skyFrom(KEYS, sky)` copies home's 24 h rows and replaces only those colours (sun, intensities and hemisphere stay
  home's; a key left out keeps home's), `cloudFrom(CLOUD, cloud)` likewise for `{ day, dusk, night }`; `skyFixed` (an hour, or
  null) shows the sky at that hour whatever the clock says. `fog` is `{ regionId: [near, far, tint, tintK] }` (`fogOf`: the palette's row, else
  `TUNE.atmo.fog`'s, else home's village). `water` `{ deep, shallow, foam }` (`waterOf`: a missing one is home's).
  `layers` are the 7 splat slots in `HOME_LAYERS` order (grass, forest, meadow, sand, snow, dirt, rock): each names a
  manifest texture key, and `terrain.js` uses home's texture for that slot while the realm's art is missing (the
  sandbox's slot 0 `sandbox_lilac`). `tint` (S-083, optional: `{ grass … rock, cliff }`) is the average colour each slot should have
  while its own art is missing: home's texture is multiplied to it (`js/layer-tint.js`; a program of its own, so home's is unchanged),
  the grass cards follow it and the map takes it. Once the land has paintings it is their mean colours (S-085, `tests/assets.test.js`). `cliffSnow: false`: no snow on high cliffs. `seaDusk` (0-1): how much of its own
  colour the far sea keeps under a low sun. `capFade` (S-084b, optional): over which distances (m) the landmarks' fog caps are let go, when not
  `TUNE.atmo.capFade`'s 262-292. `aloft` (S-086b, optional): `{ y: [from, to], fog: [near, far], far, night }`: as the camera rises between those heights the fog opens to that row and the far plane
  goes out to `far` (js/atmo.js `beforeCamera`; Duskwick's Tower, over all of its ground). S-085, all optional: `ground: { rock: [uv scale, softening], cliff: [how much of home's drawn stone
  face covers the painting, luminance gain] }` lays a land's own rock and cliff paintings (home's numbers suit home's art and stand
  in with it: `groundLook`); `cards: { grass, flower }`, each `{ key, cells: [4], h: [4 ranges], rim }`, names the atlas the near grass takes
  its cards from (`NearGrass.setCards`; `rim`: what a card's colour is multiplied by at its cut edge, over 1 for paintings with an ink outline); `air: { steam, moth, glow }` the cards of `W.air`. `props` (S-084a, optional) names the land set of `js/props.js`
  `LANDS` whose colours the shipped props wear there (9a.8). Colours are `'#rrggbb'` strings or numbers (`hexOf`). Home's palette is the
  shipped values themselves (the same objects), so home renders exactly as before.
- **Regions**: a recipe's static `REGIONS` (rows like `data.js` `REGIONS`: `id`, `name`, `sub`, `music`, `ambient`,
  `enemies`, `max`) and its `regions()` stage filling `W.reg`; visits are saved as `S.visited['<realm>:<regionId>']`.
- **Music and ambience**: a region's `music` names a track, `REALMS[id].tracks` brings the realm's own (registered once
  per page by `RealmManager.swap` through `G.audio.addTrack`, validated, with `from` variants, §14.4), `beds` its
  ambience beds (`addAmbience`). `game.updateMusic()` plays the region's track, else `W.palette.music`. The bed of a region is the one its
  row's `ambient` names, else its palette's `ambience[<regionId>]` (S-085), else its own id's: a land whose regions have something
  drifting in the air (`ambient: 'sea'`) names its beds in the palette.
- **What hangs in the air** (S-085): a recipe lists cards in `W.air` (`{ kind: 'steam' | 'moth' | 'glow', x, y, z, r, w, rise }`);
  `Scenery.buildAir` draws each kind in one instanced call that moves on the GPU. Steam rises at any hour, moths and glow come with the night.
- **The painted map** (S-085): `ui` key `map_<realm>`, a square of `W.size` m, north up, under the map card's markers; without it the card
  shows `W.mapCanvas`, as the minimap always does. A picture of the isle does not fit the isle: `tools/maps/geometry.mjs <realm>` writes the
  land's coast, layers, paths and decks, `tools/maps/<realm>.py` lays the painting's pieces out on them. Run both again when they move;
  `tests/assets.test.js` compares Duskwick's map with its land.
- **To add a realm's look and sound**: its `PALETTES` row (the bible's palette table, in its own form), `palette:` on
  its `REALMS` entry, its texture keys in the manifest tagged `realm: '<id>'` (§14.1, its bundle), its `tracks` /
  `beds`, then `bun test tests/palettes.test.js tests/audio.test.js` and the `realm` suite (fog applied, budgets).

**9a.8 Duskwick: the lagoon recipe** (S-083, `js/realms/recipes/lagoon.js`; bible `atlas-isles.md#duskwick`). The first land beyond
home, 448 m, seed 40211, open to players since chapter 8 (S-091): its print is frozen, and what comes later comes in post-passes. `LAGOON` holds every number of the ground and `TOWN` those of Wickhaven, so the steps
that dress the land read the same coordinates.
- **The ground** (`terrain()`): one pass over the grid composes the beach, the low inland ground, the dunes, Candle Knoll, the Coral
  Steps (`stepsAt`: terraces by the distance from the shore, ramps through them on three bearings), the headland, the lagoon and its
  mouth; then come the pieces cut into it: the saddle, the stacks, the hot pools, the Tube, the banks under the Mouth Rocks, the shore
  heads, the paths (`makePaths`: `W.paths`, `W.pathD`), the ground kept flat for the Tower and the Old Fan (`LAGOON.flats`), the
  Coral Cupboard and the Vault's cut. `basins()` presses the hot pools in again after the paths, whose banks could rise in them. Each stage that draws has its own `RNG(seed × 3 + c)`: c 1 outline and Mouth Rocks, 3 knoll,
  5 plateau, 7 dunes, 9 terraces and tide pools.
- **On its World**, besides 9a.1: `W.shoreAt(deg)` (the shore's radius on a compass bearing) and `W.inland(x, z)`; `W.dark` (a
  `Uint8Array` indexed as `W.walk`: 1 under a roof) and `W.darkAt(x, z)`; `W.sites` (`tube`, `tubeRoom`, `coralCupboard`); `W.tidePools`
  (`{ x, z, r, y, kind: 'tide' | 'hot' }`: still water above the sea); `W.gates.vaultGate` (a named record beside the list: its
  `collider` is `active` until S-297 opens it, and `reachTargets` leaves the `vault` spawn out).
- **Decks** (`js/realms/decks.js`, for any land). `addDeck(W, ax, az, bx, bz, w, y0, y1, { id, group, plank, open, shut })` adds a bridge
  record with `deck` set, flat or a flight; every query knows it as a bridge. `layRails(W)`, once all decks and the ground are final,
  rails each edge that leads nowhere: open where another deck goes on at the same height, where the ground beside it is level with
  the planks (never on a `shut` deck) and on the sides named in `open`. The recipe routes `railShapes` to `deckRails`. `Scenery.buildDecks`
  draws each `group` as one mesh and one outline. A deck narrower than about 2 m must run along a row or column of the 1 m
  walk grid (across it the reach reads it as broken). `standStilts(W)`, once the pilings stand, makes the stilts solid to who is under the planks (`deckStilts`:
  where they are, for the picture too). Pip wades under a deck where the ground there lets him (§9 `groundFor`); the grid knows only the planks, so what lies under one is not counted as reached. An
  open end (`open`) must stand over ground too deep or too steep to walk: the edge is what stops him. A deck that lies over another, or over ground one walks on, takes `high: true` (S-084b): it goes into
  `W.highDecks` and only feet at its height know it (§9 `groundFor`); the ground under it must be walkable, and it is in no grid, so a test walks it
  (`tests/realm-duskwick.test.js`). `steps: true` draws treads, `rope: -0.05` hangs the ropes outside the planks of a narrow stair, `legs: false` leaves out the stilts.
  Along a high flight and on the landing at its foot the rope is `RAIL.hop` (2 m) high to Pip's body, because the planks fall away under a hop on the way down; the picture and the camera (`camTop`) keep 0.92 m.
  The third-person camera stays over the flight Pip has just come down (`RigTP.gatherFlights`), and under the planks over his head.
  Creatures live on the ground: up on a high deck Pip is out of their reach, and its planks stop what they throw (§10.4 `Enemy.aloft`).
- **Its look and sound** (S-085): bundle `duskwick` (1.81 MB): eight ground tiles, six cards, the loading card, the map. Its slots are
  `.webp`, so its splat array is the RGBA8 one (§14.3: 28 MB on the GPU, 37 with mips; a quarter of that on phones). `W.air`: steam over the
  hot pools and off the Chimneys, moths over the planks (`TOWN.moths`) and rings of light on the lagoon (`LAGOON.glows`) by night.
  `duskwick_fan_card` hangs on the Old Fan (S-084b); `duskwick_card_lantern_string` is not drawn: all seven of its lanterns burn. `landCard(key)` gives either, painted or drawn.
- **What grows and lies there** (S-084a). `dress()` runs at the end of `places()` on `RNG(seed × 5 + 1)`: first what has a place of its own, from
  `LAGOON` and `TOWN` (the pools' rings of stones, the coconuts, the Coco Grove's 14 palms, the Lamp Hooks along the top terrace's lip, the pots,
  the pilings of the jetty and the pier), then the table `SCATTER`: how many of each kind for 100 m² of a region's free ground. Fifteen instanced types, and
  S-084b's; with the finds (9a.11) `W.scatterTypes` is 22 of the 24 a land may have. A type of which the land has one is not counted: the four landmarks, `ONCE`, and seven of the Lamplighters' pieces, `ONE_OF` (the rule: `systems.md#brief-gates`). It asks the splat what covers a spot, so it has `splat()` run early.
  - **`scatterTable(W, R, { kinds, table, free })`** (`js/realms/scatter-table.js`, for any land): `free(q)` says which cells are free ground at all,
    a kind's `ok(q)` where in it that kind stands (a log on the beach: as many as the table gives the region, and the denser there), `clump` that it comes in
    patches, `q.s` the size drawn. Only ground Pip reaches gets anything; a solid that would shut a spot off is taken away again. `bareMask(W)`: a cell mask of discs and strips to
    keep bare; the reserved discs are asked at the very spot, not by cell. → `W.freeGround`, m² by region.
  - **Rocks on slopes**: a prop stands upright at its middle's height, so a scattered rock is set deeper by most of what the ground falls away under its edge (`falls` in `dress()`), and none
    lies where that is more than 0.4 of its scale: a steep bank, the lip of a terrace.
  - **Sightlines**: `sightlines()` lists the view from every entry point and bench (`LAGOON.entries`, `.benches`) to its region's landmark (`.landmarks`: x, z, top)
    and from the jetty to the Tower. Nothing stands within 3 m of one, no palm within 5. `LAGOON.keep`: discs kept bare for S-084b, S-086a and S-182.
  - **A land's own props** (`js/realms/props/<land>.js`, listed in `LANDS` of `js/props.js`): `MODELS` (type → builder and material kind) become prop types
    like any other; a recipe passes `SOLID[type]` as `collider`. Each part of such a collider may have `stand: true`, so the stones round a pool can all be
    hopped on to. **Shipped props keep their type** (`tree_palm`, `rock`, `boulder`, `bush`, `grass`, `flowers`), and with it their collider, their sound,
    the sword that cuts them and the creatures that look for them. `propModel(type, skin)`, `skin` the palette's `props`, gives the same shape with its vertex
    colours laid again (`SKINS`: shipped colour → this land's) and what it wears besides (`EXTRAS`: the bush's coral blossoms). A deco type with a
    `CARDS` row is drawn as crossed quads of the land's atlas once that is loaded, else as the recoloured tuft. `installLandModels` puts a land's GLBs in the
    place of its code models (slots `duskwick_coral_shrub`, `duskwick_coconut_pile`, commented).
  - `kit_jetty_post` (`js/props-kit.js`) stands on the rail line of the decks in `TOWN.piers`; `decks-view.js` leaves out its own thin post and its stilt there. Its
    turn of rope is a band with a lid the post goes through, in the tone of the rails' ropes.
- **Its landmarks** (S-084b). `towerStair()`, `landmarkProps()` and `strings()` run in `places()` before the scatter and draw from no stream. A landmark or house is a prop type
  like any other (`js/realms/props/duskwick-landmarks.js`, `duskwick-tower.js`; `MODELS` merged into `LANDS`), so Scenery culls, shadows and outlines it; its GLB slot is
  `prop_<type>`. `W.landmarks` (one a region) feeds the fog caps, the compass and the minimap; `drawn: true` keeps a badge off the painted map, which shows the Tower, the Chimneys and the Fan itself. The Wick Mast is not on it and has its badge.
  - **The Tower** at (126, -124): `TOWER` and `towerDecks()` give its numbers once, for the recipe (decks, colliders) and the model (posts and braces; the planks and ropes are
    `decks-view.js`'s, group `tower`). From 112-124 m on a proxy of 580 triangles with the stair as slabs. The outer stair is six flights on two lines, x 120.0 and
    118.6 (R40), over each other as high decks, then a walkway to the window ledge at h 32. `W.sites.towerF4` and `towerLedge` carry their own `y`. The wall is four `level` circles,
    each as wide as its storey. A porch brings the door out to (121, -119).
  - **Its door** is a `door` interactable with a name, a text id and effects of its own (`TOWER_DOOR`): `Knock · Tower Door`, `cc.tower.door`, then `set:towerKnocked`. The portals
    `duskwick:tower` and `duskwick:library` (the Long House) stay hidden until their realms exist. Nothing is offered whose foot is more than
    `TUNE.combat.reachY` (3 m) above or below Pip's: the door stands right under the ledge.
  - **Lanterns** (`js/realms/lamp-strings.js` pure, `W.lampStrings`): eight cords from the mast's hoop to the square's rail posts, a pole every 8 m along each walk, one by each door,
    the great one at the mast's top. One instanced mesh; sway and light are in its shader. Of each three neighbours one burns while `game.landDim`; when that ends the strings light down from the
    top over `LIGHT_DOWN` (4 s) by themselves (`mesh.userData.uLit`, 0-1). One more draw is the glow round each and before every lamplit window.
  - **The Three Chimneys**: `COLUMNS` is the list of basalt columns the model draws; `chimneySolid` makes the collider from the same list, for the place where each stack stands: a circle a column that
    stands more than a step out of the ground there, and round them a convex wall of boxes, so that he slides past instead of catching between two columns (a collider part may have a `rot` of its own). A bare
    ring of 2.3 m round each keeps stones from standing so close that he wedges.
  - **Rock lids** (`W.rockRoofs`, `lid` in `js/realms/landmarks-view.js`): the Tube and the Cupboard are trenches in the heightfield; a lid in the land's own cliff painting makes a cave of each.
    Its colliders are `level`: the camera stays under it, and nobody walks into it from the terrace. They follow the drawn rock, laps and all; the unit test sends him at each lid from every side and compares his
    place with the mesh, so a lid whose `lap`, `rise` or `half` changes needs its parts in `roofs()` fitted again.
  - **States for later steps**: the great lamp is the kit's beacon `duskwick:beacon` (`game.kit.beacon(id).setLit`); the panes are `scenery.towerGlass` (light them through
    `material.userData.glowK`, day and night).
- **To see it**: `?debug=1&realm=duskwick`, or `await G.debug.realm('duskwick', 'tower')`.

**9a.9 Benches, fast travel and the chart** (S-080; bible `systems.md#benches`, `#travel`, `#chart`). A land lists its
benches in `W.waystones` (9a.1). Module `travel` gives each a `W.interact` record of kind `bench` (`Sit · Bench`); the bench itself
is 9a.10's. Home has five (§9.2), the sandbox two.
- **Sitting** (`game.travel.sit(b)`): a 0.22 s fade each way, `player.sit` on the seat, the first-person eye 0.3 m lower,
  third person looking back at him from in front. `rest(b)`: full hearts, `S.travel['bench:<realm>:b<n>'] = true`, outside home
  the flag `wake:<realm> = n`, a save, `EV.BENCH { id, realm, first }` (the Spiral's fill, 9a.10, listens for `first`), the toast.
  Then the seated card (`ui.benchCard`, `ui.menu === 'bench'`: the world waits): it opens on "Get up" and its buttons answer after
  `GRACE` (0.25 s), so tapping Use to sit down takes him nowhere. However it closes, the next step gets him up: a
  0.35 s glide to `benchFront(W, b)`, 1.2 m ahead. A save meanwhile stores that spot (`saveData`). `offSeat()` is the one way to end a sit at once.
  A camera switched to under a fade or as he gets up is turned to its own look at the bench (`viewed`, on `EV.VIEW_MODE`).
- **His body on the seat** (`SIT.pose`, `beforeCamera`): what rests on the stone (`hip`) is put on the seat's top (`BENCH.seat` over the bench's
  foot, whatever the ground before it). The painted Pip has no leg nodes: he sits on the edge, his boots before it; the code-built one folds his legs.
  `travel.shift` is how far that moved him: what hangs on his root and not on his body (the Lantern on his belt) adds it.
- **`travelMenu(S, realm, W)`** → `[{ id, label, x, z, facing }]`: the found benches, then `tree` (home) or `jetty` (a land
  with that spawn). After `mainEnding` also `{ id, group: 'other', realm, spawn: 'bench_<n>', label }` for the found benches of
  every other open land; their Worlds are not loaded, so a land puts its bench names in its `REALMS` entry (`benches: { b1:
  'Jetty Bench' }`) and a spawn `bench_<n>` in front of each.
- **`game.travel.go(row)`**: closes the card or the map, 1.0 s of drifting leaves (`ui.setLeaves`: the fade's own element),
  Pip at the row's spot, a save; a row with `realm` is a realm swap (`how: 'bench'`). `travelBlock(game)` → why not, or null:
  `indoors` (kinds outside `TRAVEL_KINDS`), `chased` (a fight; a creature that has noticed him, up to 24 m off; any awake within 10 m: `CHASE`),
  `air`, `busy`; its line is `ui.travel.no.<why>`. It is not the scene runner's `calm`, no enemy alive within 24 m: the spawner keeps some about
  everywhere outside the village.
- **The map's bar** (`ui.placeBar`): the chosen bench's name and Travel stand over the map's foot, else its head, else off it over the legend, settled
  as the map shows, so that they lie on no found bench. On a portrait phone the seated card takes at most 40 % of the screen's height and third person looks lower and
  to the side (`SIT.port`): he and the bench are over it.
- **Waking up** (`wakeSpot(W, S)`, `js/combat.js`): `wakeBench` first (never at home), then the arrival spawn.
- With a bench at his back (`travel.behind()`) third person's `defaultPitch()` looks down over its slab (`BENCH_TP_PITCH`), or the
  camera would sit in the stone. A dizzy wake there starts at that look too, not looking up (`shots.js` `respawn`).
- **The chart** (`js/chart.js`): `CHART_NODES` in the painting's 1600 × 1000 units; `chartView(S, REALMS)` → `{ mode: 'sketch' |
  'chart', title, caption, nodes: [{ …, state: 'home' | 'open' | 'fog' }], veiled: [{ id, isle }] }`. A land is fog while its realm is
  missing, `hidden` (`hiddenTill` as portals read it) or its `REALMS` entry's `open` condition fails. The painting shows every isle, so one that is
  not `listed` yet is `veiled`: a bank over its whole box `isle` ([x, y, w, h] on the painting), no name, nothing to pick. `plain: true`
  (Driftholm): painted in the clear, and a node only once it is open. `landFinds(S, id)` → `{ bench, gate }`: the little marks beside a land. `chartKnown(S)` (`flag:jettyOpen` or the
  item): before it there is no World tab. `setLandProgress(fn)`: `(S, id) → 0..1 | null`, the ring round a visited land;
  `js/ui.js` gives it a land's group in `completionV2` (§15f), what the Field Notes' Completion tab shows of it. `ChartCard` (`js/hud/chart-card.js`)
  is the view on any canvas: `open({ S, realms, here })`, `move`, `pick`, `click`, `onPick(node)`.
- **To give a land benches**: its finds pass fills `W.waystones` (ids `b1`…, each with 1.2 m of walkable ground ahead); its
  `REALMS` entry gets `benches` (their names). Nothing else: the model, the collider, the spawns `bench_<n>`, sitting, the card,
  the map and the wake spot follow.

- **Sailing** (S-081). `sailable(node, here)`: any open land with the lane `sail`, and home always, from another land. Picked on a jetty's chart (`ui.sailPick`) it asks
  "Sail to {land}?" in the caption's place (`ui.sailAsk`: opens on Yes, deaf for its first 0.25 s; back takes only the question away). Yes is `game.sail.go(id, { tip })`:
  `realms.enter(id, portOf(S, id, REALMS), 'sail')`, to the land's `arrive`, at home to `jetty_end`. What ends by itself (a hop, a fade, a beat) it waits for, `WAIT` (1.5 s) at most;
  a fight or anything else refuses with a line. Its promise is that crossing's own: `enter()`'s result once Pip is there, or `{ ok: false, why }` (`'dropped'`: another was
  asked for, or the session ended, before it began). **The crossing** (`RealmManager.run`): the card comes up whole first (`CROSSING.rise`), then the page does the swap's work, then
  the card stays until it has been there 4 s. What the files and the generation take is never cut short, so 6 s is only what it comes to on a quick enough machine. While
  `realms.crossing` holds, no step runs and the clock holds, on both sides of the swap: nothing comes at Pip under the card, and the arrival's region card
  waits for him. `updateMusic` plays `sailing`; `G.audio.ahead(6)` hands the tune over before the page is busy, or it would stop for the length of the generation.
  `S.travel['chart:<id>']` is set inside the swap, before its second save. `realms.last.card`: how long it was up (ms). `tip`: a text id for the card's line (default `home.tip.sailing`).
- **Before he sails** (S-087b, `js/land-ahead.js`). The first view of a land in a page used to cost 0.9 s more than the next: its programs (25, up to 75 ms each when the page has to wait for the driver) and the models made once a session. From 32 m off the bollard on (`NEAR`; it stops at 44, `FAR`), for the
  first land that is open on the chart and can be sailed to from here, `LandAhead` loads its bundle and has a world worker send a **sample** of it (`sampleOf`: one row of each kind of thing, and how many). The land's own builders make one of everything from that (`landSteps`: a `Scenery` on a World of one row, `standIns(L)` of each
  module that draws something of its own), outside the scene, and `perf.warmAhead` runs them a slice a frame (it begins no further piece after 2 ms, and the longest piece takes some 8), each program's two shaders and its link in a frame of their own, for both light sets, against a scene of its own, so that the lights of the one being played never change. What is done stays: the programs
  (`keepPrograms`) and the cached models. What takes the driver 20-80 ms for a link (the ground's, the air's, the landmarks' and what bends as he walks through it: 11 of the 18 programs) is `veiled`: those steps come last and wait for a picture that stands still, the chart or the card. Some 3.2 s after he comes near it is `ready`, once a land and page; the chart then takes a second for the rest.
  **A long builder comes in pieces**: `inSteps` (js/util.js) makes a generator that yields where a frame may end into the builder everybody calls, with the generator as its `steps`; `GB.buildSteps` parts a model from its ink line. A model that takes more than some 8 ms in a cold page has to (`G.debug.chart.ahead().worst`, `worstAt`). Nobody is asked for whose chart has the land in the fog: no file, no World.
  He walks away, quits or goes elsewhere: the step at hand is dropped, the bundle given back, and it goes on from that step the next time. He sails in the middle: it goes on behind the card, as many steps a frame as fit into 12 ms, the swap waits for it until the card has been up 2 s (`CROSSING.ready`; it stays 4 in any case), and makes what is then left itself. In software WebGL, or without `KHR_parallel_shader_compile`, only the models are made: a link would stop the page. `G.debug.chart.ahead()`.
- **A land's World from the worker** (S-087b, `askLand`). `enter(id, …, 'sail')` asks for it as the fade begins, and the swap takes it as it is (`o.world`): 0.65 s of generation become some 11 ms of taking it in (`last.off`, `genMs`; `waited`: how long it was waited for), on every voyage to a land, and the card moves meanwhile. None within `LAND_WAIT` (5 s), or no worker: the page makes it. Home's, a door's and a debug swap's are made as before.
  **What a recipe must keep to**: `structuredClone` has to carry its World (plain data, Maps, typed arrays; no functions, no class of its own but those `hydrateWorld` puts back), and generation leaves nothing in a module that the page reads later. `tests/land-ahead.test.js` compares the two; a new land goes in its list.
- **To give a land its jetty**: its recipe's `postPasses` calls `addBerth(W, { boat, bollard, y, nell, drawn })`: the portal `<land>:jetty` on the bollard, `W.berth` (module `sail` draws the
  boat, her line, and the bollard where no deck does; `attachPost` makes her solid) and `W.spots` `<land>:spot-nell`. Nell (`FOLK`, `ferry: true`) stands on that spot in every land that has
  one, at any hour, with a line of her own (`home.nell.away`; her others are `in:home`). None of it is in the land's print. Its chart row is in `CHART_NODES`.
- **The way of a quest** whose step is on another isle (`wayTo`, `js/realms/route.js`) is this isle's jetty, once she sails there; from a house or a dungeon, out of it first.

**9a.10 The Lamplighter kit** (S-082a, S-082b; bible `atlas-isles.md#shared`). `js/props-kit.js` has the shapes, code-built in metres
in the kit's palette (`KIT`).
- **Prop types.** `kit_bench`, `kit_beacon`, `kit_jetty_lamp` and S-082b's `kit_ruin_pillar`, `_arch`, `_lampstump`, `_ring`, `kit_log_niche`,
  `kit_hollow_door`, `kit_rootgate`, `gate_star_door`, with the covers `kit_log_page` and `kit_rootgate_plug`, are in `props.js` `PROP_BUILDERS` / `PROP_KIND` like any prop, so
  `Scenery` packs, culls, outlines and shadows them. A model may bring its own proxy, `lod: { geo, hull, band, ink }` (the bench: from
  24-31 m on, its ink line gone by 36 m, so one far off is one draw call); `buildInstanced` then uses that instead of fitting one. A GLB in the slot of the same name replaces the shape
  (`paintedPart`: one mesh named after the slot, with `kit_village`'s vertex data) and keeps the code-built proxy. It reads no texture, no node and no `height`: `tools/kit_mesh.mjs` (S-094) makes such a mesh out of a textured GLB (its texture into the corners' colours, `_GLOW`,
  `_INK`, set into the box of the slot's brief), and so for a land's own slots (`installLandModels`, 9a.8). Its briefs: `docs/roadmap/briefs/batch-04.md`; `tests/kit-mesh.test.js`.
- **Records.** `Scenery.buildKit` draws `W.waystones`, `W.beacons` and the lists below, which are their own (`W.props` is in the frozen
  prints). `dressKit(W)` (`realms/dress.js`, run by `generateRealm` for every realm) fills in what a record leaves out: `y` (the ground),
  `rot`, `solid` (`KIT_SOLID`, `PIECE_SOLID`, `world-const.js`; `solid: null` for none; none for a beacon with a `y` of its own, which stands
  on a landmark) and each bench's spawn. Every piece's front is its local +z. A tuft of `W.deco` where one stands (or on the village's paving) is
  neither drawn nor there to cut (`decoCovered`, `world-post.js`).

  | List | Record | |
  |---|---|---|
  | `W.ruins` | `{ id, kind, x, z, rot?, s?, h? }` | `kind` a `kit_ruin_*` or `kit_log_niche`; `h`: a pillar's height (1.2, 2.2 or 3.2 m; it stretches, its Spiral stays at 1 m). A niche needs `y`, its foot on the wall behind it; the logs of S-075a (`W.logs`) draw their own. A recipe that owns its props may `addProp` a ruin instead: it is solid by the same table. The ring lies on the slope under it (`layOn`), its slab 2 cm over the ground, so that Pip's boots show; a record of it keeps the grass 1.75 m off by itself, an `addProp` one needs that much reserved |
  | `W.curios` | see 9a.1 | a thing that answers Use with a line or two and no more: `prop` any prop type (drawn and made solid here; a pillar takes `h`), or null for what stands there already. One of several solids (the arch) is aimed at the first of them (`at`, from `dressKit`). Each is a point of interest for the coverage rule |
  | `W.rootGates` | `{ id, x, z, home, door?, open? }` | `home`: home's compass bearing from that land; the 12 m arch lies along it. Its door is in one end and looks outward: `door: 'home'` or `'away'`, or left out, the end that looks the way the land's spawn `rootgate` faces, where Pip comes out (`rootGateDoor`: away on Duskwick, toward home on Pinewhistle, Archwater and Threemills). Solid at both ends, walked under between, by creatures too; the earth before a sealed door is solid until `setOpen(true)` |
  | `W.portals` | a portal with `piece: 'kit_hollow_door'` | the door stands at the portal and faces its `facing`; it is offered from that side only |
  | `W.gates` | `{ id, type: 'star_door', x, z, rot }` (other types: 9a.11) | shut: S-208 opens them. Its line, "The stars on it are asleep.", is said by day only (`noBy`), while none of its stars shines (`STARLIGHT`, `js/gates.js`, for both) |
- **What lights up** is module `kit` (`game.kit`): eight instanced meshes made once for the session, repacked each frame with
  what can be seen, so a realm swap builds and compiles nothing.
  - A bench's Spiral (`inlayGeo`, a card on each face of its pierced slab) is dull gold until `S.travel` has the bench, then
    emissive with a 0.6 m glow. On `EV.BENCH` with `first` it fills from the middle out in 0.8 s, starting 0.25 s after it is first
    in view: in third person beside the open card (under it, it waits: `behindCard`), in first person when he gets up and looks round.
  - A beacon: `game.kit.beacon(id)` → `{ on, setLit(on, animate) }`. `animate` lights the eight panes clockwise over 1.2 s, then the
    glow blooms over 0.6 s; lit, it breathes ± 8 % over 3 s. All of it in the world's time: it waits under a menu. `lit: 'night'` follows the dusk (jetty lamps). `needs` (a condition)
    hides it and makes it passable until it holds. Nothing is saved: the step that owns a beacon calls `setLit` from its flag, after a
    new world or session too (both start from the record's `lit`).
  - The nearest lit one within 40 m of Pip holds one of the sky's four pooled lights (`reserveLight('kit')`), from dusk to dawn or
    indoors: by day it would light nothing and keep all four in every shader. A new session, the title and a new world give it back.
- **The Spiral** (`kit_spiral`) turns clockwise from its centre. `bindSpiral(material)` (`kit-mod.js`) puts the painted one on a
  material's map, or the drawn one until it lands: for the Hollow doors of home (S-073). Where it lies on each piece is `SPIRALS`; module
  `kit` draws them all, a prop's of `W.props` too, as one instanced mesh of cards, near only (36 m, a door's 80 m).
- **The states of S-082b's pieces** (`Piece` in `kit-mod.js`). None is saved; the step that owns one sets it, after a new world or session too.
  - `game.kit.rootGate(id).setOpen(on, animate)`: the earth goes (a prop type of its own, hidden), and over 0.8 s the Spiral fills, the
    seams of the door light up and so does a strip along the root's underside. A record starts sealed, or open with `open: true`.
  - `game.kit.niche(id).setRead(on, animate)`: the page goes and the Spiral, lit at 0.6 while it waits, turns dull.
  - A Hollow door's lamp reads the save itself: lit while `S.collect.hollow[<the realm its portal leads to>]` is true (save v9).
  - The star door's moon and stars come on with the night and twinkle, each star in its own time.

**9a.11 A land's finds** (S-086a; bible `atlas-isles.md#passes`, `#conventions`). What there is to find is no part of a recipe: its `postPasses(o)` calls
`isleFinds(this, <table>, o)` once the land is done. Duskwick's table is `duskwickFinds(LAGOON)` (`js/realms/duskwick/finds.js`).
- **The passes** (`PASSES`): benches, chests, keepsakes, Hollow doors, root-gate, gates, each on its own stream `RNG(seed × 71 + c)`, each seeing the solids of those before it. A row's
  place is one of the five good 1 m cells nearest its anchor within `r`; none good throws, naming the find. `generateRealm(id, { placeIsleChests: false })` leaves one out.
  Heights, props and the walk and reach grids stay as they were (but for a bush where the root-gate stands), so a land's print is its recipe's alone:
  `tools/realm-print.mjs` generates it with `{ postPasses: false }`.
- **Rows** (the table's own comments have every field). Chest `where`: `cave` (a dark zone), `wet` (under water), `top` (a stack nobody climbs), `mound` (under soft earth), `heap` (inside a heap of rock), or the
  open; `faces`: what its lock looks at. Keepsake `behind`: round the back of its landmark. Hollow `bank`: `dune` or `riser`, which rock it is set in.
  The root-gate stands level with the ground before its door, and the land's spawn `rootgate` moves to 2.7 m before that; its line is a curio with no prop at the door.
- **Gates.** A chest's `gate` names the `W.gates` record that keeps it; the record's type says which tool (§9c). Nine on Duskwick, ids `tide-1`, `hook-1`, `dig-1`, `dig-2`, `thorn-1`, `star-1`, `gap-1`, `dark-1`,
  `dark-2`. `stand`: what stands there until the gate's own look is built (a coral heap for the thornglass): no cue sounds then. `pole`: a leaf-flag at the far side of a leap.
- **Looks** (`js/props-finds.js`, drawn by `Scenery.buildFinds`, a group each): `GATE_MODELS` by gate type; `rockModel(kind, tone)`, whose solids are `ROCK_SOLID` (`js/world-const.js`: keep the two together;
  `level` parts stop only who is at their height, not who walks on the terrace above). `lamplighterChestParts` is the shipped chest, painted or built, with `lamplighterTrim` on it.
- **Module `finds`.** Behind soft earth and thornglass the save decides, each step: gate open or not → mound or heap shown and solid, chest under earth hidden and not solid, or the reverse. So a tool's step only has to
  call `game.openGate(g)` and play its motion. `game.keptBy(chest)` → the gate that keeps it from whoever stands before it, or null: targeting offers none under earth or rock, and `Look · Something in the
  dark` for one in a dark zone without the Lantern. The picture agrees: a chest behind a `dark_mouth` has a material of its own, and `Scenery.setChestLit(id, k)` draws it from almost black (0: no Lantern) over dim (he has it,
  its light is elsewhere) to its own colours (1: `game.litAt`); the ground of a dark zone is bare rock whatever its splat says (`darkVertex`, `js/terrain.js`; it sounds like stone too). Over a chest that lies under water
  (`tide_stone`) the sea is clear: the water's `uClear` (x, z, its depth, the radius; one spot, the nearest). In a dark zone (`js/dark.js`) the Lantern raises itself by day too, at full strength.
- **Prizes.** `prizeIn(chest id)` (`js/content/prizes.js`) → that chest gives its item with `prizeLines(p)` instead of gems (`openChest`). The 24 are items already (`PRIZE_ITEMS`, `PRIZE_TEXT`); kind `sticker` shows in the
  corner of its land's map card (`stickerOf`, `js/hud/nav.js`; painting `ui` `sticker_<land>`, else drawn). `G.debug.prizes()` lists them.
- **S-086b's passes** run after those, whatever their number `c`: acorns, vistas, bottle, logs, sites, curios, fill. (An acorn lies under the root-gate.)

  | List | Record | |
  |---|---|---|
  | `W.acorns` | `{ id: '<land>:a<n>', x, y, z, rot, bed?, solid }` | where the acorn itself lies. `bed`: `stump`, `stones` or `flowers` (`bedModel`, `BED_SOLID`), drawn by `Scenery.buildFinds`. Its solid has `body: false`: no grass through it, nobody bumps into it |
  | `W.vistas` | §9.2's | Duskwick's v1 stands on a high deck: `y` is the ledge's, its solid is `level` and `up` (nothing to the ground's grids); targeting and the coach line ask for Pip's height |
  | `W.bottles`, `W.logs` | §15h's | a log's row says what holds it: `wall` (a round tower), `stone` (a bit of wall of its own, `W.rocks` kind `wall`, with a gap where the niche stands: `WALL_NICHE`). A record with a `gate` waits behind that gate (none today: S-093b took Log 10 from behind the star door). Its cue counts the height (Log 4 lies under the Tower's ledge) |
  | `W.sites` | `{ x, z, y, named: true }` | the atlas's named places, over what the recipe marked for itself; the line of one is a curio with `site: <id>` |
  | `W.curios` | 9a.10's, with `look?`, `site?`, `fill?` | `look`: a small model of `js/props-finds.js` (`LOOKS`, `LOOK_SOLID`) instead of a `prop`, a group of its own, no instanced type. Rows: `along` a path, at `props` or `pools` the recipe laid, hung in a `palm`, or on open ground (`faces`: the point one's front looks at). `looks`, `faces` and `line` may be lists, one each. A line names nothing the thing does not show |

- **Module `acorns`**: while Pip is within 10 m, `snore` every 4 s and with each a `card_fx_zpuff` that rises from it; ± 4 % of breath over 3 s. An acorn in `S.collect.acorn` is not drawn. No prompt: S-161a's.
- **Who lives there** (S-088, `placeIslePeople`, the pass before the fill): the table's `people` (`js/realms/duskwick/people.js`): `spots` become `W.npcSpots[id] = { x, z, rot, lift? }`, each a point of interest; `also` somebody's other places in `W.spots`, for `PLACES`; `doors` interactables of kind `door`
  with `say` and `later: { when, say }`, the line from the moment `when` holds (`doorLines`, `js/interact.js`). Every spot is exact, and one nobody can stand on throws. Nothing is drawn from the stream and nothing moves for them.
- **Coverage.** `coverage(W)` finds the 40 m cells with ≥ 160 m² of reachable land and why each passes: `find`, `view` or `path`. The last pass puts one curio of the table's `fill` pool in each cell that has nothing;
  `tests/realm-coverage.test.js` fails when that is more than 12 % of them (write more into the table's `more` then), or when there is less than one point of interest for every 1,250 m². It prints the map. Duskwick: 73 land
  cells, 55 find, 12 view, 2 path, 4 filled; 106 points of interest, eight of them people and eight the stilt lamps. A land with a tide passes its other state's grid as `o.reach`.
- **Proof.** `graphFromLand(W)` (§9c.3) with `walkFaults` holds the table against the ground.
- **To give a land its finds**: a table like Duskwick's; the `postPasses` line; keepsakes in `js/content/keepsakes.js` (`land(realm, short, 4)`), their texts and models (`KEEP_MODELS`); bench names in `REALMS`; rows in `VISTAS` with captions and paintings, letters' texts; its id in `tests/realm-coverage.test.js` (it fails until an overworld is there); `node tools/realm-stats.mjs`;
  `tools/hours.mjs`; a test like `tests/isle-finds.test.js`.

**9a.12 How to build a land.** Duskwick was the first and is the example; its eight steps are the order for the next ones too. A land is `hidden: true` until its story opens it, and every step leaves a game that can ship.

  | | Step | Files | What proves it |
  |---|---|---|---|
  | 1 | **The ground** (S-083): the `REALMS` entry (9a.2) and the recipe. All its numbers in one object, so that later steps read the same coordinates; each stage that draws from chance on a stream of its own. Decks with `addDeck`, sites, dark ground, spawns, a region table | `js/realms/recipes/lagoon.js`, `js/realms/index.js`, `palettes.js` | the print (`tools/realm-print.mjs`), reach from the arrival, walking tests, the `realm` suite's four views |
  | 2 | **What grows there** (S-084a): the land's own prop types and the scatter table. Keep the shipped types where they fit: they bring colliders, sounds and creatures' habits with them | `js/realms/props/<land>.js`, `js/realms/scatter-table.js` | types ≤ 24, sightlines bare, no spot shut off |
  | 3 | **Landmarks and houses** (S-084b): one prop type each, far proxies, one a region in `W.landmarks` | `js/realms/props/<land>-*.js` | seen from every entry; solid as drawn |
  | 4 | **Look and sound** (S-085): eight ground tiles, cards, the loading card, the map, `W.air`, a track and beds. All in the bundle, each with a fallback | `assets/realms/<land>/`, `assets/manifest.js`, `fallbacks.js` | `tests/assets.test.js`; bundle ≤ 2.5 MB; `tests/pwa.mjs` plays it offline |
  | 5 | **Finds** (S-086a, b): the table of anchors for `isleFinds`, last after every solid thing (9a.11). It throws when the ground under an anchor has moved | `js/realms/<land>/finds.js`, `js/content/*` | `graphFromLand`, `tests/realm-coverage.test.js`, `tools/realm-stats.mjs`, `tools/hours.mjs` |
  | 6 | **Its jetty** (`addBerth`, 9a.9) and its chart row | the recipe's `postPasses`, `js/chart.js` | `tests/sail.test.js` |
  | 7 | **Creatures** (S-089, §10.7) and people (`W.npcSpots`), who count for the coverage | `js/realms/<land>/enemies.js`, `js/content/folk.js` | the `species` tests |
  | 8 | **Ready at the jetty** (S-087b, 9a.9): a module that draws something of the land's alone gets `standIns(L)`, a new list of the World a row in `sampleOf`; the voyage test in `travel` says which programs were left to the swap | `js/land-ahead.js`, `js/realms/sample.js` | `tests/land-ahead.test.js`, `travel` |
  | 9 | **Measure** (S-087): `await G.debug.perf.views('<land>', { tod })` by day and night, over a grid of places too (`{ views }`: the fullest view is seldom one of the four), `genMs`, the way there and back (`G.debug.chart.sail`), the build's sizes | `docs/roadmap/progress.md` | the budgets below |
  | 10 | **Its story opens it** (S-088, S-091, S-091b, S-092): `hidden: false` with `open: '<condition>'`, its quest, scenes and lines, what lies on its horizon, its set piece, its counter | *Where chapter 8 lives*, below | a chapter test (§18a), the `duskwick` suite, `tests/chapter8.test.js` |

  *What Duskwick costs*, for the next land to compare (1920 × 1080, `progress.md` has all of it). In its four views at most 109 main-pass calls, 134 in all and 0.45 M triangles as bare land (S-087), and 127, 165 and 0.48 M with its people, the boat and the lamps lit (S-094), of 200 / 300 / 1.3 M; over a grid in the town 146 and 185.
  Generated in 0.63-0.78 s of 1.2 (the finds 0.2 of it); 23 of 24 instanced types; bundle 1.96 of 2.5 MB, 1.05 of it the ground. So leave a land about 40 calls, one type and 0.1 MB for whoever moves in. The way there by sea takes 0.62-0.71 s of work under a card that stays four, and 0.79-0.88 the first time in a page (S-087b; 1.4 and 2.3 before): home again, whose World the page makes, 1.3-1.5.

  *Where chapter 8 lives*, for the next chapter to copy (the pattern in words: §15e "To add a chapter"):

  | What | File | More in |
  |---|---|---|
  | the quest `mq-ch8`, five steps, the Lamp Round as a `before` of its second | `js/content/quests/duskwick.js`, with the helpers all quest tables share in `js/content/quest-steps.js` | §15e |
  | the scenes `ch8-lampround`, `ch8-granny`, `ch8-thief` | `js/content/scenes/duskwick.js` | §15c |
  | who says what and when; every word | `js/content/dialogue/duskwick.js`; `js/text/en/cc.js` (`cc.*`), `quests.js` (`qt.ch8.*`, hints) | §15b |
  | who lives there, how they look, where they stand and at what hour | `js/content/folk.js` (`FOLK`, `PLACES`), `js/content/looks.js`, `js/realms/duskwick/people.js` | §10.6 |
  | what is on its horizon, and which windows burn | a row of `SKY_TABLES`, `js/sky-home.js` | §14.3 |
  | the stilt lamps and their module | `js/realms/duskwick/stories.js`, `js/lamp-round.js`, `js/lamps-mod.js` | §15c |
  | Kinako: his rows and prices, when he is in, his boat | `js/content/shops/kinako.js` (through `SHOPS`, `js/shops.js`, and `SELLERS`, `js/content/economy.js`), `js/content/bazaar.js`, `js/bazaar-mod.js` | §10.6, §12b |
  | its flags; its place on the chart and what comes after it | `js/content/flags.js`; `js/chart.js` (`CHART_NODES`, `ISLES`, `darkBeacons`) | §9.6 |

  *The passes after the recipe* (`isleFinds`, S-086a, b), each on `new RNG(seed × 71 + c)`; none is in the land's print. New ones for later steps take the `seed × 73 + c` family: the table and its next free number are in `atlas-isles.md#passes`.

  | Runs | Pass | c | Writes | Duskwick has |
  |---|---|---|---|---|
  | 1 | `placeIsleBenches` | 1 | `W.waystones` | 5 |
  | 2 | `placeIsleChests` | 3 | `W.chests` (and the `W.rocks` round one) | 10 |
  | 3 | `placeIsleKeepsakes` | 5 | `W.secrets` | 4 |
  | 4 | `placeIsleHollowDoors` | 15 | `W.portals`, `W.rocks` | 2 |
  | 5 | `placeIsleRootGate` | 17 | `W.rootGates`, the spawn `rootgate` | 1 |
  | 6 | `placeIsleGates` | 23 | `W.gates` | 9 |
  | 7 | `placeIsleAcorns` | 7 | `W.acorns` | 6 |
  | 8 | `placeIsleVistas` | 9 | `W.vistas` | 2 |
  | 9 | `placeIsleBottle` | 11 | `W.bottles` | 1 |
  | 10 | `placeIsleLogs` | 13 | `W.logs` (its bit of wall in `W.rocks`) | 2 |
  | 11 | `placeIsleSites` | 19 | `W.sites` (`named: true`) | 15 |
  | 12 | `placeIsleCurios` | 21 | `W.curios` | 39 |
  | 13 | `placeIslePeople` | 25 | `W.npcSpots`, `W.spots`, the houses' doors in `W.interact` (S-088) | 8 people, 8 houses |
  | 14 | `placeIsleFill` | 29 | `W.curios` (`fill: true`), the last of the finds | 4 |
  | 15 | `placeIsleStories` | 7 of `seed × 73` | `W.storyMarks`, and what they offer in `W.interact` (S-091b) | 8 stilt lamps |

## 9b. Dungeons and interiors (`js/realms/dungeon-compile.js`, `recipes/dungeon.js`, `recipes/interior.js`, `dungeons/*.js`, `interiors/*.js`; `js/dungeon-mod.js`, `js/dungeon-puzzle.js`, `js/props-interior.js`) — bible: `docs/roadmap/bible/dungeons.md#format`, `atlas-home.md#interiors`

A dungeon is a text map in a data file. The compiler turns it into a grid, rooms and entities, the solver proves that
Pip can finish it whatever he does first, and the recipe makes it a realm (§9a). To write one, go to 9b.10 and use the
rest as its reference. Numbered 9b, like 9a, so §10 - §20 keep their numbers.

| Stage | File | What it does |
|---|---|---|
| data | `js/realms/dungeons/<id>.js` | `export default { … }` (9b.1): the map, rooms, entities, waves, the intended solution. No code |
| compile | `compile(data)` | the layout: `{ id, size, cells, tiles, rooms, walls, ceilings, ents, spawns, exits, warps, lamps, waves, warnings, … }`, or an Error listing the faults (9b.6). Pure |
| prove | `solve(compiled)` | `{ ok, errors, warnings, states, blocks }` (9b.5). Pure; run by `tests/dungeon-maps.test.js` for every data file, never in the game |
| realm | `DungeonWorld` (`recipes/dungeon.js`) | a `RealmWorld`: heights, walk grid, one region per room, wall and ceiling colliders, the exit portals, torches, the light profile. `W.dungeon` is the compiled layout |
| look | `InteriorKit`, `layoutDungeon` (`js/props-interior.js`; pieces one dungeon brought: `js/props-dungeon.js`) | every piece instanced by type; the floor is the terrain mesh under the kit's floor material |
| rules | module `dungeon` (`js/dungeon-mod.js`) over `js/dungeon-puzzle.js` (pure) | doors, keys, plates, switches, blocks, levers, chests, hidden bridges, stairs, the flip, waves, pits, dark rooms, the name card, the save |

`js/realms/dungeons/sandbox_dungeon.js` is the worked example (four rooms, most entities),
`interiors/sandbox_cottage.js` the house; the small fixtures in `tests/fixtures/dungeons/` each show one puzzle or one
fault.

**9b.1 The data file.**

| Field | |
|---|---|
| `id`, `name`, `sub` | `id`: letters, digits and `_`, the same as the file, the `REALMS` key and the bible's map block. The card on the first entry shows the `REALMS` entry's `name` over `sub` |
| `kind`, `tile` | `'dungeon'`, `'hollow'`, `'cave'` (a home interior that is no house: 9b.12) or `'interior'` (only `'interior'` changes the compiler: 9b.9); `tile: 2`, documentation: a tile is always 2 m |
| `levels` | `{ L1: { at: [col, row], base, map: [rows] } }`. `at` (whole tiles ≥ 0) places the level on the dungeon's one grid, `base` lifts it (m). Levels may not overlap; only stair warps `^` join them. `mapFromBible: false` with a `reason` lets a level differ from its bible block |
| `levelsToCome` | `{ LA: 'reason' }`: a level of the bible's map that a later step builds, for the map test. A `^` whose `pair` is in a room the data does not have yet is then a **sealed hatch**: it stands there shut and leads nowhere |
| `flip` | what the dungeon's one flip changes (S-060b, below) |
| `size` | the realm's grid in m (even, at least what the map needs, at most 192), for a dungeon built in several steps: its rooms, views and prints stay put as the map grows. Without it, the map's own (`compiled.size`) |
| `rooms` | `[{ id, name, level, box: [col, row, width, height], dark, ceil }]`. The box **includes the walls round the room**, in its level's own columns and rows. Neighbours share a wall, so their boxes overlap by one. `dark: true`: 9b.8. `ceil`: ceiling height over the level's base in m, default 5. `bright`: the condition (`lit`, `flag`, `flip`, `always`) that ends its dark for good (S-077); `back: [col, row]` with `facing`: where Pip comes out who fell into its water or its pit, in place of his last safe tile. `echo: [s, dB]`: while Pip is in it every sound comes back once, that much later and quieter (`G.audio.echo`, §14.4) |
| `entities` | `{ '<room>:<glyph><n>': { … } }`, the fields in 9b.3. A bare string is short for `{ when: '…' }` |
| `chests` | the same ids for chests: `{ gems }` (default 40; paid in fives, at least 10), or for a `$` `{ item, tool }`: `item` is what the game gives (an `ITEMS` id; an unknown one pays gems), `tool` the ability the solver then has (default: the one `item` gives, `abilities.js` `abilityOf`) |
| `spawns` | waves by room: `{ r4: [{ wave: 1, species, n, at: 'e' }] }`. `species` is an `ENEMY` key, `at` the glyph of the tiles they rise from (default `e`), or a list of the room's own tiles `[[col, row], …]`, used in turn. `alt`: a flyer's height over the floor there (m; over a pit, over its rim). `roost: true`: a `swooper` hangs there asleep until Pip comes within `roostNotice` (4.5 m) or hits it |
| `entryIn` | metres past the `@`, the way he looks, that Pip is put down (`W.spawns.entry`): with 1 a third-person camera has room between him and the wall (every dungeon, Hollow and house players reach). The solver starts on the `@` |
| `hints` | Ask the Tree's own pairs for this dungeon, in the order Pip meets the puzzles: `[{ id, after: [ents], until: [ents], has: ability }]`, texts `ht.<id>.n` / `.a` (§15f). `rooms: [ids]`: while Pip is in one of them the pair goes before the others |
| `solution` | the intended way through: `[action, entity id, direction?]` steps (9b.5) |
| `needsOnEntry` | tools Pip surely has on the way in, for the solver: `['lantern']` (the only one it uses today) |
| `litFlag` | a save flag that counts the wall-lanterns Pip has lit here, written before the lantern's `EV.PUZZLE` (a quest's "n of 4", S-077) |
| `legend` | extension glyphs: `{ g: 'glowbud' }`. A letter may stand for a **thing** (S-077, 9b.12): `'npc'`, `'item'` or `'curio'`. A letter the engine knows (`EXT` in `dungeon-compile.js`; today only `g`) needs no more than its name here. Any other is accepted without a rule: `{ q: 'thing' }` is plain floor, `{ q: { kind: 'thing', door: true } }` stands in a wall and never opens. The step that ships the entity adds it to `EXT` |
| `palette` | `{ stone, trim, accent, dark }` colours (`#rrggbb`) and `{ wall, floor }` texture sets of the kit: `wall_stone` (default), `wall_brick`, `wall_moss`, `plaster`, `planks`, `floor_earth`, and `wall_rootwood`, `wall_glowroot` from the bundle `under_roots` (`KIT_TEX`), and an isle's own ground, which its step adds there (Duskwick's: `js/props-dungeon.js`); `wash`: a colour over every wall and the floor, `water`: the deep water's (S-077) |
| `dress` | what only the eye meets (S-062): `{ walls: { r5: 'wall_glowroot_hd' }, curtains: { r1: [[col, row], …] }, drips: true }`: a texture set of its own for the walls of a room, roots hanging from its ceiling over those tiles, a drip a room. `props: [{ piece, room, at: [col, row], off: [x, z], y, rot }]` (S-077): kit pieces merged with the dressing. Nothing of it is solid |
| `low` | `{ r1: [[col, row], …] }` (S-093): wall tiles `#` that stand free in that room and are only 1 m high (`LOW_H`; piece `wall_low`, `compiled.low`). Side by side they are one wall, bevelled round its outside only (`wall_low:<sides><corners>`, `lowPiece` in `js/props-interior.js`). A wall to Pip, whose highest hop is 0.85 m, and to the solver; the third-person camera rides over it |
| `rough` | `{ r1: [[col, row], …] }` (S-093): floor with roots across it (piece `floor_roots`, `compiled.rough`): Pip walks there, no block is pushed there, for the game and the solver (`canPush`). It keeps a room of two blocks from being shut for good: round its lever, and inside the door (a new visit puts Pip on the `@`) |
| `light` | `{ ambient, sun, tod, fill, fillK, dark }`: 9b.8 |
| `music` | the track it plays; a track of its own comes from its `REALMS` entry's `tracks` |
| `ambience` | the ambience bed of every room; its own comes from its `REALMS` entry's `beds` |
| `boss` | the name the hall of the boss at `M` goes by in `W.arenas` (S-061a; 9b.4). Without it an `M` is only a mark on the map |
| `exit` | `{ realm, spawn }`: where every `X` leads that has no `to` of its own (9b.3). Without it, `{ realm: parent, spawn: door }`, the bible's two fields |

**Coordinates.** Column 0 is a row's first character, row 0 the first row; + column is east (+x), + row south (+z). The
realm grid is the map plus 8 m each side, rounded up to an even number, 48 to 192 m (`compiled.size`), centred on (0,
0): tile (col, row) of a level at `[ax, az]` has its centre at **x = 2·(col + ax) + 9 − size/2, z = 2·(row + az) + 9 −
size/2**.

**Entity ids** are `<room>:<glyph><n>`, n counting that glyph in that room in reading order from 1: the second torch of
r4 is `r4:t2`. A door belongs to the room **above** it, or **left** of it in a wall that runs north-south; an outer door
to the only room it touches. Moving a tile can renumber its glyph, and a shipped dungeon's ids are in saves, so only
append to one, or name the old tiles in `first`: `{ 'r1:l': [[1, 9], [9, 9]] }` numbers these two 1 and 2 and the room's
other lanterns from 3 (S-093b, `hollow_home_2`).

**9b.2 The tiles.** `floor` is walked on, `solid` is used from a tile beside it, `door` stands in a wall. The last
column is what the game does with it today: a letter whose step has not shipped is compiled, drawn and solved, but does
nothing.

| Glyph | Meaning | Tile | In the game |
|---|---|---|---|
| `#` | wall, 3.2 m over the highest floor beside it (one of the data's `low` tiles: 1 m) | wall | ✓ |
| space | nothing: no floor, no wall, never drawn | void | ✓ |
| `.` | floor at height 0 | floor | ✓ |
| `1` - `9` | floor at 0.3 m × the digit | floor | ✓ |
| `_` | pit, 4 m deep: fade, back on the last safe tile, no damage | gap | ✓ |
| `~` | deep water: a pit with a splash sound | gap | the fall; no water is drawn indoors yet |
| `w` | shallow water, floor at −0.3 m | floor | a low floor: no water, no wading yet |
| `=` | plank bridge, floor at 0 no block may enter; the tiles of a **hidden bridge** (9b.3) are a pit until it is raised | floor (a hidden one: gap) | a plain floor to look at; a hidden bridge ✓ |
| `@` | the entry: where Pip arrives, wakes when dizzy and Continues. Exactly one | floor | ✓ |
| `X` | a way out (`exit`, or its own `to`); any number | door | ✓ `Enter · <realm name>` |
| `O` | open arch | door | ✓ |
| `D` | door, open while its `when` holds | door | ✓ |
| `L` | locked door: one small key, open for good | door | ✓ |
| `B` | boss door: needs the Root Key and keeps it | door | ✓ |
| `k` | small key, there while its `when` holds | floor | ✓ |
| `K` | big chest: the Root Key | solid | ✓ |
| `$` | big chest: a tool or prize (`chests`: `item`, `tool`) | solid | ✓ |
| `c` | small chest: gems | solid | ✓ |
| `&` / `%` | small chest: the dungeon map / the Chime Stone | solid | ✓ |
| `H` | big chest: a heart container | solid | ✓ |
| `+` / `*` | heart petal / gem bag on a pedestal | solid | in a Hollow ✓ (9b.11); elsewhere the bare pedestal |
| `p` | plate: down under Pip or a block | floor | ✓ |
| `P` | hold plate: down under a block only; with `kind: 'pitplate'` a boss's (9b.3) | floor | ✓ |
| `b` | push-block | floor | ✓ |
| `r` | lever: sends the blocks that began in its room back to their start | solid | ✓ |
| `s` | crystal switch: a sword hit flips it | solid | ✓ |
| `t` | torch on the wall beside its tile, always lit | floor | ✓ |
| `l` | wall-lantern, unlit; hangs on the wall beside its tile; with none there (a low one holds nothing) it stands on a post of its own (S-093, `compiled.posts`), which Pip walks round and no block is pushed on to; a torch too | floor | ✓ Kindle with the Lantern within 2 m, or a switch's `lights` |
| `g` | glowbud door (an extension letter: declare it in `legend`) | door | ✓ its `lit` lanterns, or Kindle within 3 m |
| `e` | where a wave's enemies rise | floor | ✓ |
| `M` | the boss's spot | floor | ✓ with `boss` in the data; the map card's spiral |
| `^` | stair warp to its `pair`: `Enter · <the room it leads to>`, in a house (S-075b, 9b.9) `Climb · Stairs`, offered only while its `when`, if it has one, holds. In a dungeon one with a condition or `lanternOnly` is a **hatch** (a lid over a well), with `up: true` is steps up: both solid, used from beside | floor (those two: solid) | ✓ |
| `I` | pillar | solid | ✓ |
| `?` | sign | solid | ✓ `Read · Sign`, with a `say` |
| `!` | beacon or great lamp | solid | a cold brazier; S-095a kindles it |

**Heights.** An entity's tile takes the commonest floor height among its eight neighbours (`.` and digits; a tie goes to
the higher), a door the height of the floors it joins (draw both sides level).

**Reach.** Straight steps between tiles, never diagonal: **up one digit** is a walk, **up two** a hop, three or more a
wall; down is always possible (and is a trap if there is no way back up); a hop crosses **one** gap tile and lands at
most one digit higher. In the game a rise of two digits has roots or stones along its foot (`ledge`, placed by `layoutDungeon`)
and no walk goes up it (`W.ledge`); any hop does, a tap too. A pit has no ground from its very edge, so Pip has the moment
every edge gives him (`TUNE.move.coyote`) to still hop, and lands if his feet are at most 0.4 m under the far rim. Over a pit or deep
water a roll carries him no faster than a sprint (`js/player.js`), so nothing he can do clears two tiles. A solid is used from one of its four neighbours, a switch from any of its eight, at most one
digit up or down. The solver and the game share these rules (`reachStep`, `pushTo`).

**9b.3 Entity fields and conditions.**

| Field | On | |
|---|---|---|
| `when` | `D` `k` `^` `B`, a bridge | the condition below. A `D` with none is open whenever Pip is within 4 m (and gives a warning); a `k` with none is always there. On a dungeon's `^` it makes a hatch. On a `B` it is a **second bar** beside the Root Key: both at the moment he unlocks it, then open for good |
| `kind: 'bridge'`, `when`, `tiles` | an id of its own, `<room>:<any name>` | a **hidden bridge**: `'r7:bridge': { kind: 'bridge', when: 'lit:[…]', tiles: [[6, 20], [5, 20], …] }`. The `=` tiles named (default: all of the room's) are a pit until `when` has held **once**; then root planks rise in 1.0 s in the order listed (`bridge_rise`) and stay for good (`open[id]`), a plate in the condition or not. A root end waits on each bank from the start, and each lantern `when` names sends a gold vein toward it as it is lit |
| `live: true` | a hidden bridge | it follows its `when` both ways, like a door (S-073): up while a plate or a switch holds it, sinking (`creak`) and a pit at once when it lets go. Only `plate`, `plates` and `switch` may be in its `when`, and `lit` beside them; it is never in the save; its plates send the vein |
| `stays: 'across'` | a `live` bridge | until Pip has been over it (S-093b): the moment he is on any tile that only the bridge leads to (`e.beyond`, worked out by the compiler) it is marked `open` and stays. Such a bridge, or any live one, may wait for lanterns (`lit:`) beside its plates |
| `reliquary: { when, say }` | a Hollow's `+` `*` | a cage of four roots over the prize (S-093b, 9b.11): opens for good once `when`, any of the conditions below, has held. `say`: what it answers to `Look · Root cage` |
| `log: n`, `trace: '<id>'` | `?` | not a sign but a Lamp Log pinned to a stone (`W.logs`, §15h; `piece: 'page_stone'`), or one of Mote's jam jars (`W.storyMarks`, §15c; `piece: 'jar_stone'`) (S-093b; the recipe's `things`) |
| `kind: 'pitplate'` | `P` | a **pit-plate**, a round grate (radius `PIT_R`, 1.2 m) only a boss presses: `game.dungeonPress(id, true)`, and `null` to let it up. Neither Pip nor a block holds it, and for the solver nothing does |
| `steps: true` | an `X` | the `piece` in it is a flight of steps (`'root_stair'`): the outer half of its tile is a wall to Pip too |
| `piece` | any prop, a door | a kit piece drawn in place of the letter's own (`'heartwood'` on an `I`), or a list, `[name, y]` one off the floor (`['wick_wheel', ['wick_rim', 0.7]]`); a door keeps its arch and stands it in it (`'root_lift'` on an `X`) |
| `say` | `?` | a text id: what the sign reads. Without one it is only drawn |
| `facing` | any prop | the way it looks (rad, as for `@`; quarter turns), a chest's lid and a sign's board included. Default: toward its room's middle. A chest opens only from its front half |
| `to`, `name`, `verb`, `portal`, `needs` | `X` | a way out of its own: `{ realm, spawn }`, the prompt's name and verb (default the realm's name, `Enter`), the portal's id `<id>:<portal>` (default `<id>:exit` for the first X, `<id>:<ent>` for the others) and its condition |
| `done: true` | `X` | going through it finishes the dungeon (`S.dungeons[id].done`), as the swap begins |
| `say` | `D` | a text id: while the door is shut it answers Use with that line (`Look · Door`, `W.interact` kind `shutdoor`). Without one a shut `D` is silent, so give one to a door whose key is not in the same map (the Nook's Hollow) |
| `opened` | `D` | a text id: a line in the feed as it opens before Pip (`r8:D1`: the way on) |
| `lifts` | a `B` with a `when` | a text id: its own line as that second bar lifts (`r7:B1`: its plate is in the same room). Without one it is `dg.latch`, "A bar lifts somewhere far off." |
| `seal: true` | `D` `L` `B` beside a wave room | glowing vines close it while that room's wave is live. `clear` doors do it by themselves |
| `lit: [ids]`, `lanternOnly: true` | `g` | it opens for good once all these lanterns `l` are lit; with `lanternOnly` (or no list) only Kindle opens it. No `when` |
| `lampsOnly: true` | `g` | only its lanterns open it: Kindle on the bud says that it waits for them |
| `dry: true` | `l` | no oil: nobody kindles it, and it says so (`dg.dry`) |
| `stays: true` | `b` | it never leaves its room, nor stands in a doorway. Give it to every block of a dungeon with more than one (9b.5) |
| `flip: '<flag>'` | one `s` | hit once, for good: the dungeon's flip. Use turns it as well as a hit does (`Use · <name>`; `name`: a text id). `say`: the line after it |
| `piece: 'block:root'` | `b` | the block is bound in two roots (S-062) |
| `lights: [ids]` | `s` | wall-lanterns `l` its first "on" lights for good, with a gold vein along the floor |
| `pair: id` | `^` | the warp at the other end (write both). A plain one with `facing` is taken from the floor tile on that side and steps off there (`stairFoot`); a house's stair must have it, and a `piece` of `STAIRS` (`js/realms/recipes/interior.js`). Pip looks at the middle of the room he comes out in, from a house's stair the way it faces, and from any along its `look` (rad) when it has one |
| `lanternOnly`, `up`, `pipe`, `say`, `facing` | `^` | `lanternOnly: true`: a hatch that Lantern light opens for good, the raised Lantern within 3 m or Kindle. `up: true`: steps out of the room. `pipe: [[col, row], …]`: the corners of an oil pipe along the floor (halves too), to show what opens it. `say`: its line while shut. `facing`: the side the well or the steps open to; Pip comes out there |
| `facing` | `@` | the way Pip arrives looking, in radians (0 south, π north, π/2 east). Default: away from the room's `X` |
| `to`, `piece` | `u`, `O` in a house | 9b.9 |

| Condition | Holds | In a door |
|---|---|---|
| `always` | always | opens when Pip comes within 4 m |
| `plate:<id>`, `plates:[a,b]` | while the plate is (all of them are) down | follows it |
| `switch:<id>` | while the switch is on | follows it |
| `lit:[a,b]` | all these lanterns `l` are lit | opens for good |
| `clear` | a wave room beside it is cleared this visit, or the boss's room (its `M`) once the dungeon is `done` (for a key: its own room); no waves there: at once | opens for good; sealed while the wave is live |
| `boss` | the dungeon is done (`S.dungeons[id].done`, set by going through an `X` with `done: true`). A door between the boss and that `X` is the boss's own to open (`open[id]`, S-061a) | opens for good |
| `flag:<name>` | the save flag is set | opens for good |
| `flip` | the dungeon's flip has been hit | opens for good |
| `['a', 'b']` | all of them | for good only if no part is a plate or a switch |

Ids inside brackets take no quotes: `'lit:[r7:l1,r7:l2]'`.

**The flip** (S-060b; bible `#depth-common`): one hit on one switch changes rooms Pip has already solved. The entity:
`'r10:s1': { flip: 'ur.wick', say: 'dg.ur.flip', piece: … }`. What it does is the data's `flip`:

```js
flip: {
  shut: ['r2:l1', 'r2:l2', 'r3:g1'],               // once, as it is hit: lanterns out; doors, hatches, switches, bridges shut
  then: { 'r2:s1': { lights: [] }, 'r3:g1': { lampsOnly: true }, 'r3:l1': { dry: false } },   // these fields from then on
  cues: { r2: 'dg.ur.flip.r2', r3: 'dg.ur.flip.r3' },   // rooms where it is seen: a line as Pip first walks in
},
```

A door that opened by a lantern in `shut` keeps its mark for good, so it must be in `shut` too (the compiler asks for it). `then`
makes the entity's `after`; rules read an entity through `now(e, flipped)`, never `e.when` or `e.lit` themselves. The marks go and
`state.flip` comes in one save. The **looks** wait (`held()` in `js/dungeon-mod.js`): what the flip did beside a room of `cues` still looks as
before until Pip steps into one, so that he sees the lanterns go out; colliders and rules do not wait.

**9b.4 At play** (bible `dungeons.md#rules`, `#entities`). Pip leans on a block for 0.35 s and it slides one tile in 0.3
s, if the next tile is floor of the same height and free; it never enters `w`, `=` or a gap. It keeps still while its room's
wave is live, and for whoever stands in that room before the wave is cleared or its boss calm (`heldFrom`, `blockHeld`): from the
doorway it moves, so a block left before the way in on an earlier visit is no wall. On a plate it rests: Pip lets go before he pushes it on. A block enters an open door, but not one that only Pip's own weight on a `p` holds
open. A switch cools down for 0.5 s. A wave starts when Pip steps into its room, once per visit, at most four enemies
alive, each kept to its room; the last poof clears it. A block pushed while its room's wave is live stays put, and Pip is told once (`ui.dungeon.blockbusy`). A visit ends when Pip leaves the realm. At no hearts he wakes at
`@` with everything he solved kept. The rooms never show a name card; the map card draws those he has seen, all of them
with the map, and chests, Root Key and boss room with the Chime Stone; the minimap shows the same rooms (`drawRooms`,
`js/terrain.js`, drawn again as they change). A lit lantern joins `W.lamps` and lights 4 m round
it for the ghosts, as a torch does; in a room that is not `dark` they can be hit anywhere (`game.roomLit`). A small key
that comes out sparkles and chimes where it stands. A hidden bridge is raised by `W.setBridge(e, up)` (`DungeonWorld`): the tiles, cells, heights, slopes and the walk and reach grids change together once the last plank lies, so until then it is a pit for
everyone; the terrain mesh keeps its pit under the planks. Leaving the realm puts it down again, and the next view reads the save.
A stair is a 0.35 s fade to the first of its pair's `lands` (the tile it opens to, then the others) no block stands on; the wave of the room he leaves stays there.
Over a pit nobody is stuck, only falling (`js/player.js` `safety`): `fall()` has him, with the sound; after a hop let go of early he is told to hold it
(`ui.dungeon.whoops.hop`). What a chest throws comes out of its front, and nothing dropped in a dungeon flies off the floor into a wall or a pit
(`js/entities.js` `Pickup`). `W.wayOut` (`wayOut(c, room)`: an `X` of the room, the steps up of a cellar, else the way he came in) is on the compass and
the maps, pinned at the compass's edge like the Great Tree outdoors: in a dark room it is the charter's exit marker. Dungeons, caves and Hollows have it, a house does not.
Every change emits `EV.PUZZLE { dungeon, id, on }`. `G.debug.dungeon` (§17) plays with all of it.

**A boss's hall** (S-061a). `DungeonWorld.bossHall` makes the room of the `M` an arena, `W.arenas[<data.boss>]`: `{ shape: 'rect', x0,
z0, x1, z1` (the floor between its walls)`, x, z, h` (the `M`)`, r` (half the shorter side)`, entAng, outside, room, door: { id, x, z, nx,
nz }` (its `B`, else its first door; the unit way in)`, doors` (every door's place)`, plates` (its pit-plates) `}`. The boss is the def whose `realm` is this dungeon
and whose `arena.anchor` is that name (§10.5). The fight starts in the middle of the second tile in (`js/boss/arena.js entered`).
While it runs, `dungeon-mod.js bossSeal` closes the way in, and any other door of the hall that stands open, with the glowing vines;
once he is beaten, only the way in, till the fight has wound down: the door he then opens is the way on, and no vine grows over it.
A save in the hall, in the middle of the fight too, Continues at the dungeon's entrance (9b.7), not at the arena's `outside` as home's do. A pit-plate (`P` with `kind: 'pitplate'`) answers to the boss alone, through `game.dungeonPress(id, true | null)`. A calmed boss opens
his door by his handover's `reward.open`; the scene looks at the door as it rolls up. `G.debug.dungeon.solve` calms him in its `clear r8` step
(`G.debug.killBoss`, his handover skipped), and `seat` writes him as the solver has him: calmed and thanked, or never met.

**The save** (R12 of `docs/roadmap/steps/M05-M08.md`; `js/save.js` `dungeon()`, `dungeons.md#state`).
`S.dungeons[<id>]`, every field optional, absent until first written:

| Field | |
|---|---|
| `keys` | small keys in the pocket, 0-9 |
| `bigKey`, `map`, `compass`, `done` | `true`: has the Root Key, the map, the Chime Stone; finished |
| `open { ent: true }` | doors and hatches open for good, hidden bridges raised, and small keys taken |
| `lit { ent: true }` | lanterns lit (glowbud doors are in `open`) |
| `blocks { ent: [col, row] }` | moved blocks, in the whole grid's tiles (the level's `at` included). One tile that no longer fits sends every block home |
| `state { ent: value }` | switches: `true` on, `false` off; `flip: true`, and `'flip:<room>': true` once that room has shown what it changed |
| `rooms { room: true }` | rooms visited |

Opened chests are not here but in `S.chests['<dungeon>:<ent>']`, like every container. Plates and waves are never saved.
Loading checks shape only, so an unknown dungeon keeps its record. None of this needs a save version.

**9b.5 The solver.** `solve(compile(data))` searches every state the dungeon can get into: which tiles Pip can reach,
keys taken, doors unlocked, chests open, switches, lanterns, cleared waves, hidden bridges, where each block stands (a `live` bridge only stands while blocks hold it; any other rises
as soon as its condition holds: it never costs anything, and a gap of one tile it fills can still be hopped). It fails unless:

1. every `X` (and a house's `u`) and every `B` can be reached from `@`;
2. every chest, petal and gem bag can be opened;
3. from every state he can get into, each of those is still possible: no key spent on the wrong door, no block stuck, no
   drop without a way back. Every such state is also taken as the start of a **new visit** (Save & Quit and Continue, home and back):
   Pip at `@`, the waves about again, everything the save holds as it is. Nothing may be lost there either, and a visit is never
   counted as the way out of a dead end;
4. before each `L` there are enough small keys;
5. `solution` replays, each step legal when it comes.

**Stairs** are steps like any other, so rooms joined by open ones are one place. **The flip** is a bit of the state: every state searched may hit
it, and because the search has Pip do all he safely can before anything else, `solve` starts a second time from the state in which he
hit it as early as the `solution` allows (`earlyFlip`): a thing the flip shuts away for good from him who left it behind is found. A room with **one
block that `stays`** and a lever is searched by itself: the tiles where the block changes nothing for anybody (`looseTiles`) are passed over, so
such rooms add up instead of multiplying (`under_roots`: 519 states, half of them new visits, where the full search, `solve(c, { exact: true })`, had 124,491
before it knew of visits). A doorway that shuts with Pip in it lets him out on either side, and he cannot come back through it.
`tests/dungeon-compile.test.js` holds both searches against each other on 250 random little dungeons (`tests/lib/dungeon-fuzz.js`).

**What it leaves out.** The search has Pip take every key, chest and lantern as soon as he safely can, so it does not see a player who leaves a chest
shut and then shuts himself off from it. `solve(c, { idle: true })` also plays the one who takes only what his next move needs. It is
slower (about 5 s for `under_roots`, 944 states), so only `tests/dungeon-maps.test.js` asks for it, once for every dungeon.

`machine(c)` gives the rules move by move and `replay(c, steps)` runs a list; the depth test (`tests/dungeon-depth.test.js`, bible
`#depth-test`; its own row per dungeon in `LANDED`, tests/lib/dungeon-depth.js) counts beats in that replay.

It assumes the sword clears any wave (a ghost species needs the `lantern`, a lit room or a lamp), and that every `flag:`
is set (a warning). It looks only at the targets of rules 1 and 2: **a key nobody can reach or needs, or a door that
never opens on an empty room, passes silently**.

`solution` actions: `take` (`k` `+` `*`), `open` (a chest), `unlock` (`L` `B`), `hit` (`s`), `kindle` (`l` `g`), `pull`
(`r`), `warp` (`^`), `clear` (a room id), `push` (a `b`, plus `'N'` `'E'` `'S'` or `'W'`) and `goto` (walk to any
entity, or beside it). Walking is implied: `goto` only records where the way leads. `replay` also knows `['visit']`, a new visit; `G.debug.dungeon.solve`
goes home and back for it, or (`['visit', 'quit']`) quits and Continues.

**9b.6 Every message and its fix.** Each starts with `<id>: ` and names a tile as `(col,row)` of its level. `compile`
checks in four rounds and stops after the first round with faults, so mending one lot can show the next. In a `needs …`
message, `or` lists alternatives: any one of them would do.

| `compile` error | Fix |
|---|---|
| **1** `level L1 has no map rows` | `map` must be an array of strings |
| `level L1 at must be whole tiles ≥ 0` | `at: [col, row]`, whole and not negative |
| `room r1 needs a box [col,row,w,h]` | four numbers |
| `solution must be a list of [action, entityId, dir?] steps` | each step is itself an array: `[['take', 'r1:k1']]` |
| **2** `grid 194 m over 192` | the map is over 88 tiles across or down: place levels in a block (`at`), or split the dungeon |
| `size 96 must be an even number of metres from 98 (the map) to 192` | the data's `size` is under what the map needs, odd or too big |
| **3** `levels L1 and L2 overlap at (c,r)` | move L2's `at`; leave a column or row between them |
| `unknown glyph 'Q' at (c,r) in L1` | a typo, or declare the letter in `legend` |
| `room r2 is on unknown level L9` | `level` must be a key of `levels` |
| `room r2 box [0,4,7,3] does not match its tiles (found [0,4,7,4])` | if the map is right, copy the `found` box. If it is far too big, a wall has a hole and two rooms ran together; if `[]`, the box holds no floor |
| `rooms r1 and r2 claim the same tiles` | two boxes on one room, or no wall between two rooms: close it with `#` or a door |
| `tiles at (c,r) belong to no room` | a closed-off space with no entry in `rooms`: add one, or fill it with `#` |
| **4** `door (c,r) joins no room` / `window (c,r) joins no room` | it stands in the open or in a corner: put it in a wall with floor straight in front |
| `r2:c2 is named in the data but is not on the map` | the id is miscounted (9b.1), or a door belongs to the other room. List the ids with the command in 9b.10 |
| `r1:D1 condition plat:r1:p1 has unknown kind plat` | one of 9b.3's conditions |
| `r1:D1 condition plate:r1:P2 names unknown r1:P2` | no such entity, or the wrong kind: `plate` takes `p` `P`, `switch` takes `s`, `lit` takes `l` |
| `r1:^1 warp pair r2:^1 is not on the map` | give both `^` a `pair` that exists (in a house, one with `to` needs none: 9b.9; a room still to come: `levelsToCome`) |
| `r1:s2 is a second flip (one a dungeon)` / `r1:l1 has a flip but is no switch s` / `no switch has a flip` | one `s` with `flip`, and the data's `flip` or a `flip` condition only with it |
| `the flip puts out r2:l1, which r3:g1 listens to: name it in shut too` | add the door to `flip.shut` |
| `the flip shuts r1:c1, which is no lantern, door, hatch, switch or bridge` / `the flip changes unknown r1:s9` / `the flip's cue names unknown room r9` / `after the flip r1:g1 names unknown r1:l7` | the ids in the data's `flip` |
| `r1:g1 opens by its lanterns only (lampsOnly), but its lit list names none` | give it a `lit` list |
| `r1:s1 lights unknown lantern r1:l9` | `lights` takes ids of `l` |
| `r1:g1 lit names unknown lantern r1:l9` / `r1:g1 lit must be a list of lantern ids` | `lit: ['r1:l1', 'r1:l2']`, ids of `l` |
| `r1:g1 is a glowbud door: it opens by lit and lanternOnly, not when` | take the `when` out |
| `bridge r9:bridge names no room (its id is <room>:<name>)` | its id starts with the room its tiles are in |
| `r7:bridge is a hidden bridge: it needs the condition that raises it (when)` | give it a `when` that is not `always`; planks that are always there are plain `=` |
| `r7:bridge has no = tiles in r7` / `r7:bridge tile (3,1) is not a free = of r7` | draw `=` there; no two bridges share a tile |
| `r1:s1 is a pitplate but no P` | only a `P` can be one |
| `r1:bridge is a live bridge: its when may only name plates and switches` | what `live` follows must be able to let go again: take the other conditions, or the `live`, out |
| `an interior has no enemies (spawns, e or M)` | take them out: a house is safe |
| `spawns name unknown room r9` | the keys of `spawns` are room ids |
| `spawns r2 wave 1 (slime) cannot start at (15,12)` | a tile of `at` must be floor of that room (a flyer's may be a pit) |
| `room r4 echo must be [seconds up to 1, dB up to 0]` | `echo: [0.25, -8]` |
| `no entry '@'` | add one `@` |

| `compile` / `solve` warning | |
|---|---|
| `door (c,r) joins floors at different heights` | draw both sides of a door at one height |
| `r1:q1 glyph 'q' has no solver rule; treated as a closed door` (`… as floor`) | expected for a `legend` letter until its step adds the rule |
| `r4:s2 stands where the hop over (27,13) comes down` | he hops straight at it, meets its side in the air and slides into the pit: a tile of floor before it (an error in `tests/dungeon-maps.test.js`) |
| `r1:D1 has no condition; it is always open` | give it a `when`, or `'always'` / an `O` if you meant it |
| `320 wall boxes (over 300)` | straighten ragged walls: each straight run is one collider |
| `flags are assumed set (flag:x)` | make sure the story sets it before Pip needs the door |

| `solve` error | Fix |
|---|---|
| `r3:c1 (3,7) unreachable; needs r1:L1 opened` | nothing ever opens that door: a key too few, or behind it |
| `… needs r1:D1 opened (plate:r1:p1)` | its condition cannot stay true. On a `p`, Pip steps off to walk through: use a `P` and a block, or a `switch` |
| `… needs r7:bridge raised (lit:[…])` | its condition can never hold from this side |
| `… needs r1:b1 moved` | a block stands in the only way and cannot be pushed out of it |
| `… needs r7:bridge raised (lit:[…])` | its condition can never hold from this side |
| `… needs r4:^1 opened (the lantern)` | the only way there is under that hatch, and nothing ever opens it |
| `… needs a way to (3,4)` | an open tile nobody gets to: a rise of 3 digits, a height with no step, a prop in the only tile |
| `… needs a way in` | cut off altogether: walls, props, or a gap 2 tiles wide |
| `r1:L1 (3,3) needs 1 small key, 0 reachable before it` | put a `k` before the door, or make it a `D` with a plate or a switch |
| `r2:L1 (3,4) needs 2 small keys, 1 reachable before it` | it is the second lock Pip meets and only one key comes before it: add a `k`, or take a lock away |
| `after r1:L1 unlocked, r3:c1 (6,3) can no longer be reached` | he can spend the key on the wrong door: as many keys as doors in reach at once, or put one door behind the other |
| `after r1:b1 pushed N to (2,1), r2:c1 (3,6) can no longer be reached (no reset lever in r1)` | the block sticks: add an `r` **in the room the block starts in**, or make room round it |
| `after r2:b1 pushed N to (5,1) and a new visit, r2:c1 (8,3) can no longer be reached` | he leaves the block before the only way in and quits: the lever is inside with it. Room behind that tile, so that he can push it in from the doorway |
| `after r2:s1 hit, r2:c1 (4,1) can no longer be reached` | the flip shuts something he cannot open again from where he is, or had not used yet |
| `after a drop to (4,1), r1:X1 (3,0) can no longer be reached` | he can fall where there is no way back: a step of 2 digits up, or a door out |
| `solution step 3 (open r2:c1) is not legal here` | the first step that cannot be done at that point: a missing step before it, the wrong action for the glyph, or a wrong id. Mend it and run again |
| `state space over 200000` | too many blocks and switches free at once: give the blocks `stays` and their rooms a lever, or put a door between them. Nothing else is checked until it fits |

| `generateRealm` error | Fix |
|---|---|
| `unknown realm <id>` / `realm <id>: no recipe <name>` | the `REALMS` entry, its `recipe` |
| `realm <id>: no dungeon data <name>` | the file is not in `DUNGEON_DATA` (a house: `INTERIOR_DATA`), or `data` is misspelt |
| `realm <id>: size 48 but the map compiles to 56 m` | set `size` to the second number |
| `<id>: unknown furniture <piece>` / `<piece> at (c,r) is on no wall beside a room` | a `FURNITURE` key; `wall: true` needs `at` on a wall tile with floor in front |

**Nothing warns you about these**; look for them yourself:
- a missing wall. A floor tile beside a space, the edge of the map or a short row compiles: Pip stops at an invisible
  edge and sees outside. Every floor tile needs a `#` or a door on each side;
- no `X`, or a second `@` (the first one counts);
- a wall of three or more digits: the floor's slope at its foot is 1 m wide, and Pip can hop onto it and hop again. No map has one
  yet; the first that does (d2) must stop that in `W.ledge` (`js/realms/recipes/dungeon.js`);
- a room whose wave must be cleared before its block moves: the solution needs its `clear` step;
- a `species` that is not in `ENEMY`, or an `at` glyph the room does not have: that wave is over as it starts;
- a field name that does not exist (`cond:` for `when:`), or an unknown wall texture (stone is used);
- a key on a plate Pip stands on (`k` with `plate:<p>`): the solver lets him take it later, in the game it is gone as he
  steps off. Use a `P` and a block;
- a pit one tile deep in front of a hidden bridge: he hops it. Two rows, or the bridge is for nothing;
- a letter 9b.2 marks as not in the game yet.

**9b.7 The realm** (`DungeonWorld`). Built by the pipeline of §9a.2 with the compile counted in `genMs` (budget 150 ms).
`W.walkable` is the compiled walk grid. Pip alone may step off an edge into a gap (`W.hazard`) and is kept from walking
up a ledge (`W.ledge`). What fills a tile (a pedestal, a crystal, a chest) stops his middle at the tile's side, and he
slides along it: a dungeon's `walkNormal` gives a closed cell the normal of that side, not the gradient of the floor's
slope, which beside a wall or on a mound pointed along the side and stopped him dead (`tests/dungeon-realm.test.js`
walks past every one). Reachability is the solver's: every floor cell counts as reached and nothing is carved (on the
island a corridor would be). `W.roomAt(x, z)`, `tileAt` and `cellKind` ask where something is. Its spawn is `entry`, its
portals `<id>:exit`; a save inside a dungeon or Hollow Continues at the entrance. `W.palette` is registered under the
data's id, `S.dungeons` ids in `DUNGEON_IDS`, both from `DUNGEON_DATA`. `recipes/*.js` must not import
`js/realms/index.js` (it imports them all): `REGISTRY.realms` (`world-realm.js`) is the table.

**9b.8 Room camera, light and look.**
- **Camera** (`TUNE.view.interior`, on while `W.palette.interior`): third-person boom 1.9 m (wheel 1.4 - 2.8), pitch
  −12°, lock-on within 12 m. Walls stop it up to the highest ceiling, each ceiling is an `over` box it stays 0.15 m
  under, and pieces marked `occ` fade when they stand before Pip. A room under 3 tiles wide is tight in third person:
  look at it in both.
- **Light** (`dungeonPalette`, `INTERIOR`): no sky, no sun and no shadow pass (unless `light.sun: true`), the clock held
  at `REALMS[id].tod`; no ceiling is drawn, above the walls is the `dark` colour; one hemisphere light, warm from above
  and `stone` from below, × `light.ambient` (default 0.55); `light.fill` with `fillK` (0-1) mixes a colour into both ends, for a
  dungeon whose own stone is so dark that its walls go black (`under_roots`); fog 6 - 60 m in the `dark` colour, far plane 120 m. Torches
  join the lamp pool: the nearest 4 give light, so four or five a room is plenty.
- **Dark rooms** (`dark: true`; R10): over 0.6 s ambient goes to **0.22** and fog to 2 - 14 m (`game.roomDark`). With no
  lamp at all the mean luminance at the entrance must stay ≥ 0.10 (tested for r3 of the sandbox, for every way into Under the
  Roots' four and for both Hollows, in both cameras). `light.dark` asks for more ambient where the stone itself is dark (`under_roots`, the Hollows: 0.34; never less
  than 0.22). The fog closes on the `dark` colour exactly as the empty space beyond shows it. A **lit** lantern's glass has a
  material of its own whose fog stops at a quarter (`LAMP_FOG`), so the ones Pip has lit can be counted from across the room; a torch's flame too.
- **The kit** (`PIECES`): what is carved or painted by itself (a keystone, a block's inlay) goes on the `prop` part: on `wall` it is a patch of the wall's painting. Four shared material programs and a lit lantern's glass (a fifth, warmed with the realm), so nothing compiles
  in play. Veins that breathe go on the `pulse` part (2.5 s, `PULSE_T`; the prop program). Budget **120 draw calls
  and 150 k triangles** in any view, asserted by the `realm` suite. A new piece: a `PIECES` row and a `<name>Parts`
  builder, its `GLYPH` entry, a commented `models` slot with its ART BRIEF.
- **A GLB in a piece's slot** (`modelParts`; the briefs: `docs/roadmap/briefs/batch-02.md`) replaces the code model, instanced, with no ink hull and **no
  glow**: `makeModel`'s material has none. What must shine or burn over it is drawn by the kit: an `OVERLAY` entry (or an added piece's
  `overlay`, as the fireplace's fire), read by `overlayOf`: the flames, a lit lantern's glass, the switched-on crystal. The heartwood's veins have none yet. The slot's `height` is the piece's own for a GLB from
  `tools/normalize_glb.mjs` (feet at the origin, its middle over it), and **1** for a piece that hangs, hinges, joins its neighbour or lies flat:
  that GLB is exported in metres in the piece's frame. The kit reads no node of a GLB; `boss_rollo` (six nodes), `dimling` (`wick`) and
  `tool_lantern` (`bulb`) do, so those never go through the normaliser, which joins all meshes.
- **Lit roots** (S-067, `dress.roots: [{ piece, ent }]`; `ROOTS` in `js/props-dungeon.js`, `RootLights` in `js/dungeon-roots.js`): a root placed at an entity and merged with the dressing (no draw call and no GLB slot of its own, because the light needs
  its line), and over it a thin tube of the veins' material, hidden until `game.rootLight(piece, seconds)` lets a window of its draw range run from one end to the other with a spark at its head (its glow hangs on the camera's side of the root, which would cut it in half). `null` puts every light out.
- **Dressings** (S-062, the data's `dress`): `wall_face` pieces lie a hair in front of a wall's own face (a round post is drawn in the set itself), and
  a plate among root walls keeps the kit's stone (`wallOf`); a set in `KIT_GLOW` shines
  where its painting is light (`toonMat` `glowLum`), one in `KIT_TINT` is tinted, because the warm lamps turn a brown painting
  brick red (its flat fallback does neither). Hanging roots and drips (`js/dungeon-drips.js`) show in the room Pip is in only: above
  3.2 m nothing closes a room, and those of the next one would hang over its walls. A drip keeps clear of what Pip uses and of the straight way in from a door (`dripSpots`). The bud door is painted (two leaves that swing
  toward its own room) where `decal_glowbud_door` is loaded, else the code bud.

**9b.9 Home interiors** (S-054; bible `atlas-home.md#interiors`). `kind: 'interior'`, `recipe: 'interior'`, `data` a key
of `INTERIOR_DATA`: a tile map in the dungeon format with `kind: 'interior'`, built by `InteriorWorld extends
DungeonWorld`, so the compiler, the room camera, the kit, the map card and the puzzle entities are the dungeons' own.
What differs:
- **Letters**: `w` a wall tile with a window (an entity, `<room>:w<n>`), `u` a door to a deck spawn (a wall until its
  entity has `to: { realm, spawn }`, then an exit), `O` a solid prop (a 1.8 m box; draws `piece`, default `crate`). An
  interior with `spawns`, `e` or `M` does not compile, and `regions[].max` is 0.
- **Clock and light**: no `tod`, so `S.tod` runs. `PALETTES.home_interior`: fog 6-60 m, far plane 120 m, `hemi` `{ sky,
  ground, full, fill, fillK, night }` (the ambient colour mixed into both ends; × `night` at night), `floor` (the
  boards' tint), track `nook` and bed `nook` (both core, `js/audio.js`). No fireflies or petals (`updateAmbient`).
- **Furniture**: `data.furniture: [{ piece, at: [col, row], off: [x, z] m, rot: degrees, wall }]` (`wall`: its back on
  that wall tile's inner face) → `W.furniture`, a `dprop` box collider per solid piece (`FURNITURE`), and `clearAt(x,
  z)`, which keeps the spots Pip is put down on (`standable`, `js/realms/dress.js`: arrivals, Continue) 0.3 m out of
  them. `walkable()` stays the compiled floor: his steps meet the boxes and slide along them (a margin in the walk gate
  stops him dead at a corner). `home_fireplace` is also a `W.lamps` record (`light`, `halo` heights, `power`).
- **View**: `layoutDungeon` places `home_wall`, `home_ceiling` (at `HOME_CEIL`, 3 m: give each room `ceil: 3`),
  `home_window` and a shut `door_leaf` in the way out, whose collider is solid. The window card is a canvas with a day
  and a night half: `kit.setNight` at `TOD_EDGES` (19:48 and 04:36). The fire card's glow flickers 0.6-0.9
  (`FIRE_GLOW`).
- **Saves**: Pip's own spot (not in `ENTRANCE_KINDS`), and the rooms visited in `S.dungeons[<id>]` for the map card
  (which shows no legend in a house).
- **Doors and the first knock**: a house door of home's stays a door until its portal is offered. Then the first Use
  says the door's own line once more and sets `seen:door:<n>`, and from then on it reads `Enter`. `DOOR_PORTALS`, the
  resident realm and the way back are §9a.6 "Doors".

- **Pip's Nook** (S-056a, `js/realms/interiors/nook.js`; tests `tests/nook.test.js`) is the first real house and uses what the
  test cottage does not:
  - `arrivals: { <spawn>: { at: [col, row], facing } }` adds spawns to `entry` (the Nook's `stair` and `lift`).
  - `^` with `to: { realm, spawn }` is a **stair to another realm**, not a warp: it needs no `pair`, `compile` lists it
    under `exits`, the solver wants one of its sides reached. Its tile is solid, with a `use` portal `<id>:<portal>`
    (fields `portal`, `name`, `needs`, `back`, `facing`: the side it opens to). `W.holes` has `dungeon-mod.js` cut the floor
    mesh over the well (`cutFloor`); `nook_lid` lies on it while the portal is `hidden` (`lids()`), so nobody meets an open
    stair he cannot take. `under_roots` (S-059) has the same `hiddenTill` as the Nook, so both open together.
  - The well (`nook_stairwell`) fills the 2 m tile `cutFloor` takes out, edge to edge: a narrower one shows the void.
  - A `cam` box in a furniture row (`nook_sconce`) is a `dhang` collider only the cameras meet: for a piece that is not solid but
    stands far enough out of its wall to hang before a third-person camera.
  - A house's minimap image is its floors and walls in the map card's colours (`buildMapCanvas`, `drawHouse`), on `#ui.in-house`'s
    dark ground.
  - `furniture[].use: { kind, say }` makes a piece answer Use with a line (`W.interact`; the bed). `furniture[].room` says
    which face of a wall between two rooms a piece hangs on.
  - `shell: { wall, ceiling, window, arch, exit }` names the pieces the house itself is drawn with (default `home_wall`,
    `home_ceiling`, `home_window`, `arch`, `door_leaf`). Texture sets `wall_rootwood` and `floor_earth` (flat colours until
    painted).
  - Its furniture's footprints are `NOOK_FURNITURE`; `js/content/nook.js` holds the 24 furnishing spots (S-302) and the
    `WALKWAY` tiles that stay clear.
  - `shell.card` names a painted window: billboards `<card>` and `<card>_night` (deferred), drawn onto the window card's two
    halves (`windowCard`, `js/window-card.js`), the drawn sky in place of a missing one and until they land (`onTex`).
- **The Keepsake Hollow** (S-056b; n2 of the Nook):
  - `KEEPSAKE_SHELVES` (`js/content/nook.js`): `{ land, tile, ids, line }` × 11, in shelf order. `nook.js` turns each row into
    furniture `nook_shelf` with `land` and a Use record of kind `plaque` (in front of the shelf, `W.interact[].land`).
  - `js/shelves.js` is the rule, pure: `shelfState(S, shelf)` → `{ found, n, visited, lit, name }` and `plaqueOf(S, land)` → `{ verb,
    line, frame }` or null for a blank plaque. `targeting.js` labels and `interact.js` speaks from `plaqueOf`. S-067: nothing is `found`
    before `keepsakesHome(S)` (scene `ch7-keepsakes`); a third argument overrides that, for the scene itself. Until then the plaque of a shelf he has found keepsakes for has the land's name alone, no count.
  - `js/shelves-mod.js` (module `shelves`, after `dungeon`) draws what changes, in the dungeon module's kit: `secretModel(id)`
    fitted to 0.3 m on the niche's sill, else the dotted ring; the plaques, one canvas of eleven strips whose vertex colours
    and `glow` light a strip over 0.6 s once Pip has stepped into the Hollow. It looks at the save four times a second and at
    each session start, and sets `off` on a blank plaque's record. `game.keepsakes(on)` is a scene's hand on the shelves: false empties them, true lets the found ones pop in one after the other, null gives them back to the save. `SHELF` (`js/props-interior-home.js`) has the niches' and the
    plaque's places, for the model and the module both.
  - A land's keepsake step: its rows in `js/content/keepsakes.js` (§12) and its models in `SECRET_MODELS` (`js/props.js`) under the ids `<land>:k1`-`k4`. Its atlas step: the text
    `<short>.nook.plaque`. The name on the plaque is `REALMS[land].name`, shown once `realm:<land>.visited` holds.

- **Pinch's Lighthouse** (S-075b, `js/realms/interiors/lighthouse.js`; tests `tests/lighthouse.test.js`) is the first house of two floors:
  - Two levels side by side (L2 at `base: 3.2`), joined by a pair of `^`. In a house such a stair needs a `facing` and a `piece` of
    `STAIRS` (`recipes/interior.js`): the solid box round it, where Use aims, and `well: true` for one that goes down (its tile
    goes to `W.holes`; `stairWell` in `js/props-interior-home.js` builds the well under it). `reachability()` follows the stairs.
    A solid piece right behind Pip as he steps off leaves the third-person camera no room (on a phone it slid until he was out of the
    picture): `look` turns him, as the spiral's does, across the room. `tests/lighthouse.test.js` runs the camera's rig at both ends.
    The fade is every dungeon's (`dungeon-mod.js` `stairs()`, `climb(w)`; `w.house` is its row of `STAIRS`): a house's stair has no lid, says
    `Climb · Stairs` and sounds four treads.
  - A furniture row's `use` may be a list, each with `at: [x, y]` (m on the piece's face): the shelf's twelve niches. `use.name` (a text id)
    names a `look` (`Look · Hammock`), `use.tall` lets a look anywhere along the piece find it.
  - An `O` with `lamp: { light, halo, power }` is a `W.lamps` record as well as a solid tile. `haloOut` on a lamp record is how far along its
    `rot` the halo hangs (0.52 m, under a lantern's arm, without it); an `O`'s is 0, round the lamp.
  - Furniture `lh_corner` cuts each corner of a square room across, so it reads as round. Any kit piece may be furniture once it has a
    footprint row (`LIGHTHOUSE_FURNITURE`): the Lamp Room's portholes beside the shelf are.
  - Module `lighthouse` (`js/lighthouse-mod.js`, after `dungeon`, drawn with its kit) stands the chain's bottle, tinted with its letter's `paper`,
    in the slot of every bottle in `S.collect.bottle` (`BOTTLE_SLOTS`, `js/content/lighthouse.js`) and opens its card again
    (`Read · Bottle n`; a bottle whose letter has no text yet is only shown). The great lamp's glass turns and glows, and its light
    burns, by `lampLevel(nightAmount(h), healFor(S).dayLamp)`: the rule of the lamp seen from outside.
  - S-102 gives `l2:u1` its `to` (Pinch's Lookout): the wall in column 0 of L2 becomes its door, and the prints change then.

**To add one**: the six steps below with `js/realms/interiors/<id>.js`, `kind: 'interior'` and a row in `INTERIOR_DATA`
(`recipes/interior.js`); its `REALMS` entry has `kind: 'interior'`, `recipe: 'interior'`, `palette: 'home_interior'`,
`music: 'nook'` and no `tod`. Then its door's portal (§9a.6). New furniture: a row in `FURNITURE`, a builder and a
`HOME_PIECES` row (≤ 600 tris, ≤ 24 types a realm), a commented `models` slot and its `FALLBACKS` row.

**9b.10 How to add a dungeon in 6 steps.** The example is a dungeon `my_cave` reached from the sandbox.

1. **Draw it**: `js/realms/dungeons/my_cave.js`. Copy the fields of `sandbox_dungeon.js`, then the map, one box per
   room, `entities`, `chests`, `spawns`; `exit: { realm: 'sandbox', spawn: 'centre' }`. A bible dungeon's rows are
   copied from its ` ```map my_cave L1 ` block, never retyped. Leave `solution: null` for now. Then ask the compiler,
   and again after every edit:

   ```sh
   bun -e "import d from './js/realms/dungeons/my_cave.js'; import { compile, solve } from './js/realms/dungeon-compile.js'; try { const c = compile(d), r = solve(c); console.log('size', c.size, 'states', r.states); console.log(Object.values(c.ents).map((e) => e.id + ' (' + e.col + ',' + e.row + ')').join('  ')); for (const m of [...c.warnings, ...r.warnings]) console.log('warning', m); for (const m of r.errors) console.log('ERROR', m); } catch (e) { console.log(e.message); }"
   ```

   It prints the realm's `size`, every entity's id and tile, the warnings (no test shows them) and the solver's errors;
   while the map does not compile, only the faults, one per line. Mend them with 9b.6. When no error is left, write the
   `solution` from your own way through and run it once more. Last, read "Nothing warns you about these".
2. **Register it.** In `js/realms/recipes/dungeon.js`: `import MY_CAVE from '../dungeons/my_cave.js'` and a row
   `my_cave: MY_CAVE` in `DUNGEON_DATA`. In `js/realms/index.js`, its `REALMS` entry:

   ```js
   my_cave: {
     id: 'my_cave', name: 'My Cave', kind: 'dungeon', size: 48, seed: 9005, recipe: 'dungeon', data: 'my_cave',
     palette: 'my_cave', music: 'sandbox', hidden: true, debug: true, parent: 'sandbox', arrive: 'entry', tod: 0.5,
     tracks: { sandbox: { from: 'meadow', transpose: 2, bpm: 96, drop: ['perc'] } },
     views: [{ x: -7, z: -13, yaw: 0, pitch: 0 }, …],
   },
   ```

   `size` is the number step 1 printed, `seed` any unused integer, `palette` and `data` the id, `parent` the realm its
   door is in (it stays loaded), `tracks` only if the music is not a core track. **Views**: four, on floor, with x and z
   from 9b.1's formula: the entry looking in, the busiest room, a dark or long one, the biggest room. Yaw 0 looks south,
   π north, π/2 east, −π/2 west. `hidden: true` stays until the whole dungeon is done. `debug: true` is for a test realm
   only: without it an `X` that leads to a hidden realm, as here to the sandbox, is not offered. `bundle`: the art bundle it
   loads, when that is another realm's (a set in `KIT_TEX` that is not core shows flat without it).
3. **Freeze it**: `bun tools/realm-print.mjs my_cave` writes `tests/fixtures/realm-prints/my_cave.json`. While the realm
   is hidden a step that edits the map writes it again on purpose; once players can enter, never.
4. **Unit tests**: `bun test tests/dungeon-maps.test.js tests/realms.test.js`. The first finds the file by itself: it
   compiles, solves, and matches each level with the bible's block line for line (no block: only compiled and solved).
   Add its own test to `tests/dungeon-realm.test.js`: the prints as frozen, `unreachable` and `carved` empty, every view
   on `walkable` ground.
5. **The realm suite**: `INPAGE_GPU=1 node tests/inpage.mjs realm` gives the new entry its gates with no test code: in
   and out twice with no leak, fog, the budgets at the four views in both cameras. Keep the rows for the PR.
6. **Play it**, then test that: open `?debug=1&realm=my_cave`, or `await G.debug.realm('my_cave')` in the console;
   `G.debug.dungeon.warp('r3')`, `.state()`, `.give('key')`. Walk your own solution in both cameras. Then add to the
   `dungeons` suite (`js/debug/tests/dungeons.js`) a test that plays the map's `solution` as "full solution" does for
   the sandbox, and one for anything new in it. A dungeon players reach also needs its door: a portal in the parent
   (§9a.6) whose back spawn is `exit.spawn`.

**9b.11 Hollows** (S-073, S-093, S-093b; bible `dungeons.md#hollows`): puzzle caves of one room and two stages, or, one a land, of three rooms (a **Deep Hollow**, 78 m). The data is a dungeon's, `kind: 'hollow'`, in `js/realms/hollows/<realm id>.js`
with a row in `DUNGEON_DATA`; the `REALMS` entry has `kind: 'hollow'`, `size: 48` (a Deep one 78), `music: 'hollow'` (a core track), `tod: 0.5` and the land it is in as
`parent`. What differs from a dungeon:
- **The prize** is the map's one `+` or `*` (module `hollow`, `js/hollow-mod.js`), taken by walking up to its pedestal; a soft light over it (`SHINE`, a card the
  fog takes at most 0.4 of) is seen from the way in, whatever draws the prize. A heart
  petal, key `<realm>:p<n>` (a `W.pickups` record for `js/collect-mod.js`, §10.9), or a bag of 60 gems.
- **The second stage** (S-093b). A `reliquary` on the prize: four `reliquary` pieces round the pedestal (`loosePlaces`, `CAGE_AT`), folded back in 1 s by `cages()` in `js/dungeon-mod.js` (`CAGE`, `chime_up`) once its condition has held.
  `state.stage = 2` says so in the save until the prize is taken (`openCage`, `cageOpen` in `js/dungeon-puzzle.js`); while it is shut `game.prizeShut()` keeps the prize from Pip (a petal's `W.pickups` record has `shut()`). Its lanterns, plate or crystal send it a vein that
  stays. A wave may wait: `when` on a row of `spawns` (one a room; `waveWhen`, `waveBegins`): it begins once that holds with Pip in the room and holds the blocks only from then on; `lamp: true` makes its ghosts solid in lamplight only (`e.lampOnly`, `js/ai/ghost.js`), in a
  room that is not dark too. The solver has a bit for each cage and each waiting wave. **A Deep Hollow** has its second stage in room 2, no cage, and room 3 with a Lamp Log (`log`), a note (`trace`, a row of `HOLLOW_NOTES` in `js/content/mote-notes.js`) and an `X` of its own.
- **Solved** is `S.collect.hollow[<realm>]`, marked as the prize is taken and before the save. At that moment `S.dungeons[<realm>]` goes (`settle`), so nothing
  of the puzzle may be read from the save any more: `dstate` (`js/dungeon-puzzle.js`) answers with the state the Hollow rests in instead, kept in memory only: as
  it stands with every bridge open for this visit, and `restOf(compiled)` on the next ones: lanterns lit, bridges up, the reliquary open, blocks and switches where `solution` leaves
  them. What Pip still moves there is not saved. No wave starts in it, and Ask the Tree has nothing to say of it.
- **The light tells of the bridge** (R7; `js/dungeon-mod.js` `buildVeins`, `bridgeLight`). In a dungeon a vein shows for 0.6 s; in a Hollow it stays while its lantern is
  lit or its plate is down, and one more lies over each bridge as far as that has risen: the buds at the near bank, a line down the deck, the far buds. Their fog
  stops at `VEIN_FOG`, so a raised bridge and a lowered one differ from the way in and from wherever Pip did the last thing. Nothing of it is saved.
- **No name card, no rooms in the save**: a toast has its name each time he comes in, and the map card draws its room at once, without a legend. No map, Chime Stone,
  keys or chests.
- `hints` is a pair for each stage, `ht.<realm>` until the bridge is up and `ht.<realm>.2` after. A live bridge is never in the save, so `entDone` (`js/dungeon-hints.js`) reads it off the stones and lanterns there (`stoneRaises`).
- **Its door on home** is a row of `HOLLOW_DOORS` and a record of `W.hollowDoors` (§9.2). Module `hollow` draws it once Pip has the Lantern. With `game.lantern.on` its Spiral
  glows within 6 m (`cairnHum` once an approach); within 3 m the panel sinks in 0.8 s and, down, sets `gate:<door id>` and saves; the portal needs that flag.
  Shut, a `look` record answers Use. Both records carry `front`, the bearing the panel looks: `js/targeting.js` offers a record with one only from before it
  (the hood is blank bark on its other sides). The third-person camera goes through the door (its collider's `camTop` is the ground), which dithers away while it
  stands between the camera and Pip (`inWay`, `hide`: the near fade of its own materials), as it does each time he comes out. On the back of the open doorway the Spiral is gold once the Hollow is solved, and the map card draws one at the door
  (`MapCard.spirals`). `kit_spiral` in the billboards takes the drawn Spiral's place by itself. 
- **An isle's door** (S-093) is a row of `hollows` in the land's finds (`js/realms/isle-finds.js` `placeIsleHollowDoors`): a portal of `W.portals` with `piece: 'kit_hollow_door'` and `needs: 'item:lantern'`,
  drawn and solid from the start, offered once its Hollow is in `REALMS` and not hidden. Module `kit` lights the lamp over it from `S.collect.hollow`, and the map card draws its gold Spiral. **To give a land its Hollow**: the data file and its row in `DUNGEON_DATA`, the
  `REALMS` entry with the land as `parent`, the land's own `hidden` (whoever opens the land opens its Hollows; `tests/hollows.test.js` holds Duskwick's together) and a `bundle` that names the land's, since its floor and rock are the land's ground;
  the print, `node tools/realm-stats.mjs`, the hint pair, and `tools/hours.mjs` (§12c).

**To add one**: the six steps of 9b.10, then its prize in the petals' table (S-072) or the gem ledger, its door, and `needsOnEntry` with every tool its puzzle takes.

**9b.12 Puddle's Grotto** (S-077; bible `atlas-home.md#puddles-grotto`, `side-content.md#ss-07`; tests `tests/grotto.test.js`): a home interior that is a cave. Its `REALMS` entry has
`kind: 'interior'` (a save keeps Pip's own spot, the map card has no legend) with `recipe: 'dungeon'`, its data `kind: 'cave'` with a row in `DUNGEON_DATA`. What it needed is there for every dungeon:
- **Things** (`THINGS` in `dungeon-compile.js`; `DungeonWorld.things()`): a letter of the map's own that its `legend` calls `'npc'` (`who`, `lift`: a place in `W.spots`, `<realm>:<who>`, for a row of `js/content/folk.js`),
  `'item'` (`item`: `Pick up · <its name>`; `S.dungeons[id].open[ent]`, given, held up and saved in one go) or `'curio'` (`name`, `say`: `Look`). They stand on floor; `piece` draws them, `r` and `h` give them a body
  (`clearAt` keeps arrivals out of it), `off` moves them off their tile's middle, `lamp` lights them. The solver wants every one reached and never lost.
- **Deep water** `~` is drawn by `Pond` (`js/dungeon-water.js`; `ring(x, z)` opens a ring on it), 0.3 m under each tile's own floor (`pondGeometry`, `pondLevel`). Pip is out of it once he is 0.65 m down (`WATER_BELOW`). A bridge beside `~` tiles is `water` too while it is down.
- A `g` with `near: true` opens as the lit Lantern comes within 3 m; a bridge's `piece` and `rise` (s) make it stones that come up all at once. All of its tiles is floor, so such a piece must look it: a shy stone is as wide as its tile, with moss where four meet. A piece may bring its own `open(slot, k, pos, scale)` or `rise(slot, k, pos)`.
- **The story**: `peekWell` (`js/interact.js`) asks `peek(S, ctx)` what the well shows; the first Peek sets `ss07.peeked` and calls `game.quests.begin('ss-07')` (§15e). The lanterns count into `ss07.lamps`. Puddle's `Give` is a dialogue entry with a
  `prompt` (§15b); his hello is a `prepend` one, since who follows the objective has the pad before he meets him. Module `grotto` draws the rest.
- **Somebody tiny** (a look record with `h` under 0.5: `npc.tiny`): a finer ink line (`sharedOutline('tiny')`), a smaller hop, found by a look anywhere over him (`lookOver`), and a Talk's camera that dips to him (`TUNE.view.talk` `tinyDip`, `tinyNear`, …;
  `Shots.fpTalk`, `twoShot`). On an upright phone the picture is his alone: a shot with `noPip` fades Pip's body out as it blends in (`Shots.noPip`, `view.bodyFade`). The rig family `frog` (`frogDef`) is built a metre tall and scaled (`def.scale`): its shapes are too fine to weld at 12 cm.

## 9c. Abilities and gates (`js/abilities.js`, `js/abilities-mod.js`, `js/gates.js`, `js/gates-mod.js`, `js/progress-graph.js`) — bible: `docs/roadmap/bible/systems.md#abilities`, `#gates`

A tool gives Pip an **ability**; a **gate** in the world asks for one; the **progression solver** proves that nobody can
be stuck because of the two (S-048). `abilities.js`, `gates.js` and `progress-graph.js` are pure. A dungeon's own doors
and plates are not gates: they are §9b's and save in `S.dungeons`.

**9c.1 Abilities.** `ABILITIES` maps an ability to the tool item that gives it (`{ from }`). The first `items.give` of
that item sets `S.abilities[id] = true`; nothing takes it away. `DERIVED` ones are worked out from the save and never
stored. Everything asks through `has(S, id)`; content does with the condition `ability:<id>` (§12a).

| Ability | From | Ability | From |
|---|---|---|---|
| `lantern` | item `lantern` | `starsong` | `starsong` |
| `glide` | `glider` | `sling` | `sling` |
| `tide` | `tide_bell` | `climb` | `gloves` |
| `hook` | `hook` | `cloudstep` | `cloudstep` |
| `sunglass` | `sunglass` | `sword2` / `sword3` | derived: `S.swordLevel` ≥ 2 / ≥ 3 |
| `dig` | `mitts` | `boat` | derived: flag `ch14` |

**`player.mods`** is the only way an ability changes how Pip moves: no tool edits `js/player.js`. Each step, module
`abilities` puts the fields back to `MOD_DEFAULTS` and then runs the `intent(game, it)` of every movement ability the
save has.

| Field | Default | Meaning |
|---|---|---|
| `gravityK` | 1 | × gravity, rising and falling |
| `airCap` | null | cap on sideways speed in the air, m/s |
| `fallCap` | null | cap on falling speed, m/s |
| `extraHop`, `climb` | 0, false | reserved: read once S-268 and S-248 ship them |

`registerMove(id, { intent })` (`MOVE_ABILITIES`) adds one. The only one today is `debug_float`, which crosses the gap
of the debug realm `sandbox_gates`. `G.debug.ability(id, on)` switches any stored ability; with no arguments it lists
what the save has.

**9c.2 Gates.** `GATES` has one frozen row per type, so a kind of gate looks, asks and answers the same everywhere:
`needs` (a condition), `size` in m, `verb` (a Use prompt) or `toolVerb` (a `{tool}` prompt), `by` (how it opens), `name`
and `no` (text ids `ui.gate.<type>.name` / `.no`; `no` is what Pip hears without the tool), `cue` (the first-person
sound and its radius).

| Needs | Types (`by`) |
|---|---|
| `sword2`, `sword3` | `thornvine`, `thornglass` (sword) |
| `lantern` | `glowbud_door` (use: Kindle; a dungeon's own are `g`, §9b), `dark_mouth` (walk) |
| `glide` | `updraft`, `gap` (glide) |
| `tide` / `hook` | `tide_stone` (tool: Ring) / `hookbloom` (tool: Hook) |
| `sunglass` | `receiver` (beam) |
| `dig` | `soft_earth`, `root_gate` (tool: Dig) |
| `starsong` | `star_door` (song) |
| `sling` | `bell_target`, `cold_brazier`, `ice_wall` (sling) |
| `climb` / `cloudstep` | `ivy` (walk) / `cloud_mote` (hop) |

A gate in the world is a record in `W.gates`: `{ id, type, x, z, rot, flag? }`. Open is a save flag, for good: the
record's own `flag`, else `gate:<realm>:<id>` (`gateKey`). Today's records are home's four thornvine rings
(`thornGates`, with their shipped flags), the `sandbox_gates` gap and Duskwick's nine (9a.11).

Module `gates` runs them: `game.openGate(g)` sets the flag, calls **`GATE_OPEN[type](game, g)`** (what opening does in
the world) and saves; false when it was open. Once the need holds, Use opens a gate with a `verb`, and the tool button
one with a `toolVerb` (the nearest within 3 m that Pip faces, before the equipped tool). Every other `by` waits for its
tool's step to call `openGate`. Without the need, the `no` line is said once per approach, within 2 m (a sword gate
answers with the bounce). Cues sound once per approach, in first person only. `G.debug.gates()` lists the realm's.

**To add a gated find**: push the record onto `W.gates` in the land's finds pass or recipe, with an id that never
changes. **To ship a tool**: its item (§15d; the ability sets itself), then either `registerMove` or a tool handler
(`registerTool`), and `registerGateOpen(type, fn)` for each gate it opens. `thornvine` and `glowbud_door` have openers so far; the latter puts out every
collider with `gate: <its id>`, and no glowbud door stands outside a dungeon yet.

**9c.3 The progression solver.** `solve(graph)` plays a graph from a fresh save: open every edge and take every item
whose `needs` hold, apply its effects, until nothing changes. A graph is `{ nodes, edges: [{ from, to, needs }], items:
[{ id, at, needs, effects, main, find, tool, land, v6 }], lands: { id: { act, tool } }, start }`: a node is a zone, an
edge goes one way, `effects` are §12a's strings, `v6` patches an old save field no effect writes. It answers `{ ok,
order, unreached, errors, opensByAbility }`.

| Error | Meaning and fix |
|---|---|
| `main quest <id> never completes; stuck at <needs>` | a `main` item is never taken. The key lies behind its own gate, or nothing gives what it names: move the source before the gate |
| `<land>: critical path <id> needs sibling tool <ability> (from <other>)` | a land's main path needs a tool of a land of the same or a later act, but lands of an act are visited in any order: gate it by the land's own tool, the Lantern or an earlier act's |
| `<id> unreachable; needs <needs>` | a `find` is never taken: nothing gives that ability or flag |
| `… no way to <node>` | as `<needs>`: no edge leads there; add the portal or path |

**The report**, `opensByAbility[ability][land]`, counts the finds that go missing when that ability is withheld: what
each tool opens. It fails nothing until S-108.

`graphFromContent(W)` builds the shipped game's graph from the home world (`generateWorld(7151)`): one node `home`, the
steps of `mq-act1` as main items, the guardians, the Shiny Sword, every chest, and each thornvine gate with the pouch in
it. It passes, and reports `sword2` → 4 finds on home. A quest step it has no model for throws (`graphFromContent: no
model for mq-act1 step …`): add it to `ACT1_DONE`. A new land adds its nodes, edges and items here.

`graphFromLand(W)` (S-086a) builds an isle's, from the World as it is played (`attachPost` first): every chest, keepsake, bench, vista, bottle, Lamp Log, Sleeping Acorn (the Sunglass's) and the root-gate as a find
whose need is its gate's tool, each with `walk`: can Pip stand by it with no tool at all. `walkFaults(graph)` lists where the ground and the gates disagree (`… is
reached without ability:hook`, `… cannot be walked to`). `bun test
tests/progress-graph.test.js` runs it with four fixture graphs (`tests/fixtures/graphs/`: one passes, one fails each
rule).

## 10. Actors and combat — detail: [WP4](wp/WP4.md), [WP5](wp/WP5.md)

**10.1 Sword hit test** (`combat.js`). `game.resolveSword(dt)` runs each step inside the hit window. `swordTest(hb, s)` is
a pure test from the eye (`game.swingState(dt)` from `view.aim()` and the feet), so it works in the air too:

| Rule | Value (`TUNE.combat`) |
|---|---|
| Horizontal, A/B | the target's edges meet the bearing swept this step: ±55° in 36–136 ms (A right → left, B left → right) |
| Horizontal, C | target edges within ±35° |
| Vertical, A/B | the target's elevation interval meets [pitch − 50°, pitch + 16°] |
| Vertical, C | the chop sweeps from pitch + 45° to pitch − 50° in 80–160 ms |
| Reach | `CFG.reachWood` 1.6 m, `reachShiny` 2.0 m, to the target's surface (+0.3 m slack in 3D) |
| Vertical reach | never a target wholly above eye + 1.4 m; a flyer never wholly below feet − 0.45 m; a walking critter never across a wall-sized terrain step, nor far above or below Pip's ground at the swing start (a lunge or a jump never adds reach to a ledge) |
| Line of sight | any clear ray from the eye to the target's contact point, edges or upper part (terrain, colliders, trees by their trunk) |
| Bubble | within 0.45 + 0.5·r of the eye axis at body height: hit in any direction (and only this after the sweep) |
| Magnetism | `aimAssist` off 0° / low 10° / high 20° (touch 25°); auto = mouse low, pad high, touch 25°. Widens the test toward one enemy per swing; a locked target gets ≥ 15°. Never moves the camera. One table for both views |
| Damage | wooden sword A/B 1, shiny 2; C +1 (`dmgC`), knockback 9 m/s (A/B 6.5) and it breaks the crab's guard |
| Hit-stop (whole steps) | enemy 3, boss 4, kill 4, clink 2, hurt 4; simultaneous hits take the max |

`swordTest` writes `s.contactT` (when the blade met the target); the viewmodel freezes at that pose during the hit-stop.
FP contact feedback is the one punch from `wp1-feel` on `EV.HIT`; combat adds kill / clink trauma (0.15) and, in TP, a
0.15 shake. Exports: `swordTest, vReach, walksOnGround, trunkR, sweepAt, sweepT, chopAt, chopT, hudFields`.
`hudFields(e)` keeps `hp ≥ 0`, `maxHp` and `name` filled on every enemy and boss for the HUD.

**10.2 Lock-on and assists** (`targeting.js`, module `wp4-targeting`). Q / middle click / pad R3 toggle; right button /
pad LT hold (`lockMode: 'hold'` makes Q and R3 hold too). It acquires emerged, living enemies within 18 m inside ±45° of
the crosshair ray (TP: measured from the camera) with line of sight, scored by angle + 1.5 per metre; TP falls back to
the nearest within 6 m. In a boss fight one press always locks the boss; `autoLockBosses` (auto = pad and touch players)
locks it at `EV.BOSS_FIGHT`. A lock breaks beyond 22 m (never the fight boss), after 1 s without line of sight, in FP
after the look stays > 40° off it for 0.35 s, on release, on `EV.DOWN / RESPAWN / FIGHT_END`, at session start and on
the title. A dead target hands over to the best candidate within 8 m and ±60°. Pressing again switches to a candidate
≥ 10° nearer the crosshair, else unlocks; in a framed TP lock a mouse or horizontal stick flick switches sides
(`game.switchLock(dir)`). In TP the `intent` hook faces Pip and every swing at the target; with framing on, W walks at it
and stops at contact, A / D circle it at ≤ 150 °/s. Methods: `lockPoint, lockEye, lockFramed, lockCandidates, setLock, releaseLock, switchLock,
updateLock, lockIntent, autoLockBoss`. Aim friction: pad and touch look × 0.6 while the crosshair is within 5° of an
enemy within 12 m (off with `aimAssist: 'off'`). Touch auto-face (FP, touch, assist auto / high): a swing turns the view
toward the best enemy within ±30° and 4 m.

**10.3 Interaction** (`targeting.js`, `interact.js`). `game.findTarget()` → `game.target = { o, kind, px, py, pz, R, range,
x, y, z, h, ang, dist, verb, name, label, key: '{interact}' }`: the crosshair ray (cone tolerance `clamp(atan(R/d) + 6°,
8°, 25°)`, × 1.6 on touch), line of sight past colliders lower than Pip's eye, a 150 ms grace while the look stays within
35°, and in TP a proximity fallback (1.4 m, ±70° of the body). E / F / Enter, pad Y, touch Use or a tap interact; attack
never interacts. `interact.js` keeps every name stable (`gameplayInput, faceSubject, drinkPotion, collect, itemGet,
sessionIntro, clearHeldItem, interact, talkTo, buy, openChest, usePedestal`) and owns a sim-time scheduler
`game.later(sec, fn, cancel) / tickLater / clearLater` (it holds under menus). A chest's reward and `S.chests[id]` come at
the end of its 0.42 s lid beat.

**10.4 Enemies** (`entities.js`). `Enemy` has `hurtbox(out)`, `blob(out)`, `emerge(kind)` (`'ground'|'sky'|'water'|'bush'|'fade'|'sand'`,
0.7 s, harmless and only hittable in its second half), `hit(dmg, fx, fz, knock, breakGuard, swing)`, `render(alpha, t)`,
`remove()`, and `hp, maxHp, name, token, attacking, noticed, emerging`. An enemy starts an attack only within its reach
(`TUNE.actors.reach`), holding one of at most 2 attack tokens; every wind-up emits `EV.TELEGRAPH` (`t` = seconds until it
can hurt) with a coral halo, body pulse, glint and pose; one off the screen first announces for 0.7 s (`announce: true`,
then a 0.25 s longer wind-up). Only attacks hurt (the slime's hop, bat swoop, bee dive, crab charge, projectiles); other
contact bumps it away (`TUNE.actors.passiveContact` false). Projectiles cast blob shadows, can all be popped by the sword,
and an aimed snowball shows a landing reticle. Each projectile kind draws as one `InstancedMesh` and its outline hull
(`projBatch` in `js/entities.js`, S-047): a volley costs 2 draw calls whatever its size; `p.root` is only its transform. Helpers: `telegraph(source, kind, x, y, z, t, extra)`, `offView(x, z, y)`,
`hint(id, text)`.

**Archetypes** (`js/ai/`, S-040). What a species does lives in its archetype module, so a species is an `ENEMY` entry
(`js/data.js`: `archetype`, `params`, `model`, `gems`, `poof`, `realm`) plus a model. `js/ai/index.js` exports `AI`
(id → module), `registerArchetype(mod)`, `NEUTRAL` (the default hooks) and `paramsOf(type)`. A module is `{ id,
defaults, attack: { wind, states, kind }, glint, hurtY, aura, init(e), update(e, dt, ctx), render(e, alpha, time, k),
hooks }`; `Enemy` sets `this.ai` and `this.p` (`defaults` with the entry's `params` over them) and runs the shared
rules, calling `update` for the behaviour and the hooks (`windup`, `armed`, `onAttackStart`, `lead`, `onWind`,
`onBlocked`, `hurtsOnContact`, `guarding`, `onHit(e, brk)`, `emergeFx`, `emergeScale`, `emergeY`, `targetable`, `onPoof`) for every
species-specific rule. The six shipped modules are `hopper` (slime), `shooter` (mushroom), `swooper` (bat; asleep on a roost: §9b.1 `spawns`), `diver`
(bee), `charger` (crab, Sizzle Beetle) and `lobber` (snowpuff, Coco Clonk). A module never reads a species id; `tests/creatures.test.js` checks the
table against the registry, and each module's `ranges` (param → `[lo, hi]`, the bible's "allowed" column) against every
species.

S-041 adds four modules with no shipped species yet: `burrower` (travels underground as a `G.fx.ground.mound`, not
`targetable`, which lock-on, the crosshair, magnetism and the sword all respect; a ring at Pip's feet for `tell`, the
pop, then `exposed` as a gold opening), `shield` (turns at `turn` °/s; `guarding` within ±`guardArc`°, the C chop
staggers it; a `stripe` bash), `splitter` (the hopper's behaviour; `onPoof` spawns `n` `childType` children with
`e.child`, outside the region `max` but inside `CFG.maxEnemies`) and `kiter` (keeps `band`, retreats along walkable
ground, throws; cornered for `cornerT` → dizzy). `e.opening` pulses an enemy gold (`TUNE.actors.chance`) with
sparkles, like a boss's, and the HUD shows its pips with a "Now!" (S-089, `hud/feedback.js addOpen`). Their debug test species (`test_burrower`, `test_shield`, `test_splitter`, `test_kiter`,
`realm: 'debug'`, a blob rig from their `tint`) live in `js/ai/test-species.js`, which only `js/debug/debug.js` loads,
under `?debug=1` (`G.debug.testSpecies`); the in-page suite `species` runs them in the sandbox, and the content lint
fails a spawn table that names a `test_*` id. Home's 36 m village keep-out (`Enemy.canGo`) applies to home only.

S-042 completes the fourteen with `swarm`, `turret`, `mimic` and `ghost`, and the hooks they need (all default to the
shipped rule in `NEUTRAL`): `hittable` (false: the sword whiffs through, `sfx('whoosh')` at 0.6 and no hit-stop or
`EV.HIT`; lock-on still keeps it, since that is `targetable`), `focus` (the body that stands for the enemy in its
hurtbox, glint, halo, '!' and off-view test), `parts` / `hitPart` (a group's members, each with its own hurtbox, HP and
i-frames: `CombatMixin.swordEnemy` tests every member, `Enemy.hit(…, part)` routes the hit, and the group has no contact
of its own), `whileAnnounce` (a step during the off-view announce), `anchored` (no walk, knockback or bump),
`noticeRange`, `gems` (a poof's drop) and `onRemove` (`Enemy.remove`). A module may name a wind-up `cue` (played on its
`TELEGRAPH` instead of the kind's boss cue) and be `placed`: `PLACED_ARCHETYPES` (`js/data.js`, turret and mimic) are
never rolled by `trySpawnEnemy`, and the content lint fails a spawn table naming one.
- `swarm`: one `Enemy` is the group (one token, one cap, one `EV.KILL` at the last member, `e.group`, no body at its
  centre, which trails Pip at `trail` m); its members (`e.makeRig`, small) orbit it, and the one nearest Pip that a
  dart can reach glows (coral pulse, a stripe, `swarmBuzz`), darts, rests as a gold opening and flies back.
- `turret`: never moves; turns at `turn` °/s; lined up within 1°, an aim stripe `range` m long for `aim` s (locking for
  the last `lock`), `burst` spores at `shot` m/s along it, then a gold `reload`.
- `mimic`: the `mimic_chest` model (`props.js chestParts` with a lid hinge and eyes shown only in light); disguised it
  is not targetable, never notices or moves; within `notice` m a '?' (`G.fx.ground.alert(…, { glyph: 'ask' })`) for
  `spring` s, then hops and bites along a stripe (the shield's `lungeShape` / `inLunge`), tired after `bites`; a poof
  drops `gems` and leaves the empty chest in the scenery. `findable: false` is for the Chime Bell.
- `ghost`: drifts; swells with `ghostChime` and bumps; unlit (`game.litAt`) it is drawn at `alphaUnlit` without its ink
  hulls and is not `hittable`; the first light makes it flinch back once with a `squeak`. Its body and hurt volume stay
  between the two heights of `params.alt` (`e.alt` is the lower), bobbing `bob` m. `params.solid` (`Enemy.canGo`, `move`):
  it goes where a walker could, plus over pits and deep water, and collides with props and walls. "Ghost" is a code word: a
  player never reads it (charter N2).

**The Dimling** (S-058, `ENEMY.dimling`, `enemyDef('dimling')`) is the first real `ghost`. What came with it:
- **`emerge: 'fade'`**: it stays in place while its archetype fades it in (`ghost.js render`, 0 to its opacity over the 0.7 s;
  harmless as every emerge). Only the ghosts draw it.
- **`voice: { wind, shy }`** on an `ENEMY` entry: sounds of its own over its archetype's (`dimChime`, `dimSqueak`).
- **The poof**: `G.fx.linger(root, dur, step, end)` keeps a gone actor's rig in the scene for `dur` s, `step(k)` posing it each
  frame; `clearLingers()` (called by `game.resetEntities`) drops them all. The ghost's `onPoof` uses it for a rig with a
  `wick` node: the wick's own material turns `#ffd98a` (emissive 1.2), the body fades and the lit wick floats up for 0.9 s,
  with one glow particle moved along (`fx.glow` returns it; one spawned per frame would shine with the frame rate). A
  GLB does the same if its `wick` object has a material nothing else wears; its `tail` sways in the code rig.
- **Over a pit** (`W.hazard`): any flyer stays at the height of the rim (`DungeonWorld.rimY`) without a blob shadow, and what a
  poof there drops falls straight down on Pip's side of it (`killEnemy`).
- `DARK_SPAWNS` (`js/data.js`): what a realm's dark places roll; home's row waits for S-073 and S-077, Duskwick's (S-089) is
  read below.

**A land's species** (S-089, Duskwick's Sizzle Beetle and Coco Clonk). `js/realms/<land>/enemies.js` is pure data with no
imports: the `ENEMY` entries (`gems` a gem tier), the region tables and the dark zones' row. `js/data.js` merges the first into
`ENEMY` and exports the others as `REALM_SPAWNS[<land>]` and `DARK_SPAWNS[<realm id>]`. An entry may bring its own `body: {
hurtY, glint, aura }` over its archetype's (`Enemy.shape`), and `from` as above.
- **Region tables**: `REALMS[id].enemies: '<land>'` makes `RealmWorld` lay `REALM_SPAWNS[<land>]` over the recipe's `REGIONS`
  rows by region id (`withSpawns`; a row with `town: true` is never touched), so a recipe leaves `enemies: [], max: 0`.
- **The spawner away from home** (`js/spawn.js`): no spawn in a town region or within `TUNE.combat.townGap` (12 m) of one, in a
  region without a table, or in a dark cell; `Enemy.canGo` also keeps every wild critter out of `town` regions. Home keeps its
  38 m circle and its night bats. A species with `params.perch` (a prop kind, `tree_palm`) comes only at the foot of such a prop
  within `perchSnap` m, in the same region. A land's species emerge as their entry says (`emerge`), not by the archetype's rule.
- **Dark zones** (`js/dark.js`): `W.dark`, a byte per walk cell (`size × size`) or per height vertex. `trySpawnDark` rolls the
  realm's `DARK_SPAWNS` row at a dark cell `darkNear` to `spawnFar` m from Pip, by the view cone's rule and with a `max` of its
  own; such an enemy has `e.inDark` and never leaves the dark cells.
- **`charger`** gained params the crab leaves at 0: `stripeLock` (its lane, `e.lane`, is drawn from the start of the wind-up and
  follows Pip until that long before it goes; as long as `chargeRun(W, e, a)` says it will get, plus its reach), `bonkOpen` (a
  charge into any body collider or a cliff's foot flips it on its back for that long, `e.opening`; water, a drop and a town's
  edge only stop it), `missCool` and `scuttle` (it walks where it looks). `chargeRun` takes the charge's own steps by the rule
  the charge itself asks (`meets`), and `meets` stops where `moveCircle` would: what the lane shows is what happens. A cliff is
  told from a drop by the ground up to 1.5 m past the refused step (`W.slopeAt` refuses the level ground before a sheer face).
- **`lobber`** with `keep: [lo, hi]` walks: it sits under its `perch`, hops (`state 'hop'`) to one that is `lo`-`hi` m from Pip
  when he is further off, hops back `hopBack` m in `hopBackT` s when he is within 3 m, once before each throw, and throws `shot`
  from `hold` m up. The free bearing of a step or hop is `js/ai/walk.js` (the kiter's, moved there).
- **Up on a high deck** (`W.highDecks`, §9a.8) more than `TUNE.actors.aloft` (2.5 m) over or under a creature's feet Pip is out of its reach
  (`Enemy.aloft`): it does not notice him, and forgets him at once if it had (a lobber lowers its shot); it notices him again
  `aloftSlack` m nearer. Everything else measures in x and z, up and down a hillside too. A `Projectile` pops on a high deck's planks from
  both sides. A new archetype needs nothing as long as it attacks only when `ctx.ready`.
- **The `coconut`** projectile cracks where it lands (or is swatted) into two halves drawn by `fx.linger`: no hurt, gone in 1.5 s.
  On Pip in first person they start 0.75 m back along its way and low (`pop(fx, on)`), or they would fill his view.
- **`G.fx.ground.layStripe(it, W, x, z, ang, len)`** moves a live stripe and lays it over uneven ground (its two edges follow
  the ground at nine points, `uLay`); a plain `stripe` stays flat, as every boss floor is.
- A rig part with `own: true` (`instRig`) gets a material to itself: the beetle's belly, whose `glowK` follows the wind-up.
- In-page: `js/debug/tests/duskwick-species.js` exports `duskwickSpecies(enter)`, `spawnRules` and `littleDuskwick`; the
  `species` suite runs them in the sandbox, and a land's own suite can pass its own `enter`.

**Light sources** (`js/lights-mod.js`, module `lights`): `game.lightSources` (`{ id, x, z, r, on }`),
`game.litAt(x, z)`, `game.addLightSource(src)` and `game.removeLightSource(id)`. Each world keeps its own list (a WeakMap
keyed by `game.world`): a swap shows the new world's, and a return to a resident world finds its own again. Dungeon
torches and lit lanterns (r 4 m, S-057), the raised Lantern (`lantern`, r 6 m, §15d) and the test light
`G.debug.light(x, z, r)` add theirs; the Sunglass (S-160) and moon-lanterns (S-218) will.

**10.5 Bosses and fights** (`bosses.js`, `fight.js`, `fx-ground.js`). `Boss` has `name, maxHp, hp, opening` (a free-hit
window: stunned or recovering), `enraged` (hp ≤ half), `busy`, `room` (personal space, 2.55–2.75 m), `keepOut`,
`colliderR`, `restR` (its body for Pip while it sleeps or sits: never inside `keepOut`, and out to the def's `restOut`), `touchR`, `shrug(wind)`, `snapLen / slideLen`, `forceAtk` (debug), `rematch` (`new Boss(id, arena,
{ rematch: true })`: `REMATCH.hpK` × HP, `enraged` from `REMATCH.enrage` of it). Telegraphs are exact ground shapes from
`G.fx.ground`: `shockwave` rings (advanced in the fixed step with `stepRings`; a jump with `player.alt > 0.30` clears
them), `band`, `stripe` (charge, snap, slide paths), `zone` (Frostbun's landing disc, rim wall and pillar), `crack`,
`alert`, `aura`, `glint`, `arrow` (where a ball goes next, S-061a). Every telegraph mesh carries `userData.cull = { dist: Infinity }`. Fight flow: entering the
arena (within r − 2.5) starts a 2.4 s intro (`EV.BOSS_INTRO`, `CUTSCENE_START`, vine gate rises, Pip walks in, look
locked), then `EV.BOSS_FIGHT`; defeat → `EV.BOSS_DEFEATED`, the Starseed drops, `EV.FIGHT_END` after 3.2 s; a respawn
resets an unbeaten boss (`endFight(true)`). The Catchers' handover (S-005): a first win over a guardian with a
`data.js HANDOVER` entry (all three since S-006) sits it down instead (`updateSitting`: 1.0 s, lowered 0.35 m and tilted back,
dizzy stars, `bossSit`), then `onBossDefeated` keeps it in `game.bosses` (`sat`, state `'sat'`, `dying` kept true so
no fight path touches it, its collider kept), drops no seed and calls `startHandover(b)`, which plays the scene script
`handover-<id>` (S-034, `js/content/scenes/home.js`; also started by `BOSS_DEFEATED`, its `start`): wide shot, the hold,
a two shot, its lines with the seed held out (pose `holdOut`), the pov hand-back, the flag `calm:<id>` ('next'), the
item-get emit (`giveSeed(id)`, the shipped item-get), then `after` `handover:<id>` and `scene:<id>`. `game.skipScene`
(or Use held 0.8 s) skips to the same save state. Until the bloom a sat Catcher is a Use target (`Talk`, `interact` → `talkCatcher`: `CATCHER_TALK`),
a Continue rebuilds it sitting 3 m from the arena centre toward its entrance, a save with a beaten Catcher and no seed
(mid-scene or migrated from v2–v6) plays the scene again from its first line on Talk (`startHandover(b, { resume })`), and `finishEnding` removes it before the rematch nap. The bloom watchers
(S-006): `startEnding` spawns the three Catchers as scene actors (`spawnWatchers` → `game.watchers`; `bosses.js
bossBody`, the GLB else the procedural rig, at `WATCH.scale` 0.6) at `WATCH.marks`, each moved to the nearest walkable
spot ≥ 3 m from every collider (`watchMark`), facing the Tree; `renderCutscene` poses them after the bloom (`watchPose`)
and drops them whenever no ending runs, and `finishEnding` removes them (`clearWatchers`: their own materials
disposed, the geometry is the shared template's). Rematches (after the ending): `spawnRematches` keeps a napping rematch `Boss`
in each beaten guardian's arena (at session start, after the ending, and once Pip is clear of the arena's middle after a
win). The walk-in trigger skips them; targeting offers a napping one as a Use target (`kind: 'guardian'`, verb `Wake`)
and `interact` → `wakeRematch` → `startFight`. A rematch win drops no Starseed and calls `rematch.win(S, id)` (40 gems
once, `S.rematches`); a respawn puts it back to sleep.

**Boss framework** (`js/boss/`, S-043, S-044, ENGINE F18, F19). A boss is one def plus one module. `js/boss/defs.js` exports
`BOSS_DEFS` and `BOSS_MODS` and `registerBoss(def, mod)`, which refuses a def whose phase tables name an unknown move, a
missing predicate or a move with no `start` in its module. The def schema is creatures.md `#boss-def`: `id, name, title,
kind, realm, model, height, r, hp, enrageAt, cool` (a `TUNE.actors.cool` key or `[lo, hi]`), `arena` (`anchor`: a `W.arenas` key), `reward` (`{ seed }` for the Catchers), `phases` (`[{ below,
table }]`, a row `[move, weight, predicate?]`) and `moves` (`telegraph, wind, act, recover, open, dmg, threats, tool?`:
the grammar `tests/creatures.test.js` checks; the module reads the shipped `TUNE.actors` numbers itself). A module is `{
moves: { name: { start(b, ctx) } }, states: { name(b, dt, ctx) }, predicates, always?(b, dt) }`. `Boss` reads `this.def =
BOSS_DEFS[id]` and builds `this.runner` (`js/boss/runner.js` `MoveRunner`); `update` calls `runner.always(dt)` before
the shrug checks and `runner.tick(dt)` (which clears `b.onEdge`, then runs the state) after them. The runner owns the cool-down (`ready(dt)`), the pick (`pick()`: the phase with the smallest `below` still
≥ hp / maxHp, a queued `forceAtk` first, then one `Math.random()` over the weights, as the shipped `pickAttack`) and
`attack(ctx)` (the move's `start`, which calls `b.windUp`); `Boss` keeps tells, openings, the shrug, contact, `enraged`
and `speedK`. The three Catchers are ported, their states moved verbatim from the old `aiShroom` (`js/boss/grumble.js`),
`aiCrab` (`pinch.js`; the near / far snap weight is two rows with the predicates `snapNear` / `snapFar`) and `aiFrost`
(`frostbun.js`). **HP by count** (`defs.js`): `hp(def, S)` is `def.hp` when it is a number (or `null`, a puzzle-boss),
else `base + perCalmed ×` the other keys of `GROUPS[def.hp.group]` with `S.bosses[key]`; `hpMax(def)` is that with the
whole group calmed, and a rematch has `round(hpK × hpMax)` (`def.rematch.hpK`, else `REMATCH.hpK`). **Arenas from realm
anchors** (`fight.js`): `realmBosses()` lists the defs whose `realm` is the loaded world's (`'home'` on the island)
and whose `arena.anchor` is in `W.arenas`; `spawnWorldActors` (on every realm swap), `spawnRematches` and
`buildVineWalls` iterate it, and `arenaOf(id)` finds one boss's arena. `game.bosses` and the vine walls are keyed by
boss id; seeds, the HUD and saves keep `SEED_ORDER`. `G.debug.actors.boss(name)` takes a def's move names. The in-page
suite `bosses` checks each port against the states, telegraph kinds and leads recorded before it, and that a boss
registered for the sandbox spawns at its anchor there.

**Handover, plushie and rematch as def data** (S-045). The defs' pure half is `js/boss/rules.js` (`BOSS_DEFS`, `GROUPS`,
`hp`, `hpMax`, `handoverScene`; no imports), which `defs.js` re-exports, so `data.js` reads the defs without loading a
boss module. A def may carry `handover` (`{ scene?, lines?, title?, speaker?, reward: { seed?, item?, open?, flag? },
sit }`), `after` (`{ anchor, talk }`), `plushie` and `rematch` (`{ hpK, enrage, gems, verb? }`). `registerBoss` adds the
key to `BOSS_KEYS` and the plushie key to `PLUSH_IDS` (`js/content/registry.js`), and for a handover with `lines` and no
`scene` registers `handoverScene(def)`: the story-format script `handover-<short>` (the key after its last `:`) that
starts on `BOSS_DEFEATED` while `boss:<key>` and `!flag:handover:<key>` hold, and ends with `flag handover:<key>` and the
reward (an `item` or `open` emit, or a flag step); `unregisterBoss(id)` takes it all back (in-page tests). The Catchers
keep their shipped scenes (`handover.scene: 'handover-<id>'`), `PLUSHIES` rows and `REMATCH`. Any def with a `handover`
sits down on its first win (`bosses.js startDying`); while it sits, Talk plays its `after.talk` lines (or resumes an
unplayed handover). `data.js`: `plushieRows()` is `PLUSHIES` then every other def's `plushie` (100 gems unless it names a
price; `when`, a `cond.js` condition handed in through `setCondTest`, defaults to its boss beaten), and `shop` keys on
`row.key`; `rematch.available` is the shipped `S.ending` rule for a Catcher and `flag:nap:<key>` for any other def, which
the quests module sets on `EV.REALM` when Pip leaves the boss's realm after its handover (`rematch.napOnLeave`);
`rematch.hp` and `startHp` share `rematchHp(def)`; `rematch.win` pays `def.rematch.gems` once (a save while the beaten boss still bursts
has paid it already: `saveData`, `fight.gems`, S-061b); `rematch.count` and `shop.plushies` (the tracker) count every def that the save may know of
(`from`, a story flag on the def, S-061b: until it is set or he is calmed, `plushieRows(S)`, `rematch.total(S)` and the Bestiary leave him out), while `rematch.guardians` and `shop.guardianPlushies` (Elder Shellby's and
Miso's "every guardian" lines, the `rematches` / `plushies` condition counts) count the three Catchers only.
`spawnRematches` spawns a napping boss at its nap spot (`napArena`: `after.anchor` in `W.arenas`, or a spot its arena moves
onto; else its arena) with the prompt `[E] <rematch.verb> · <name>`. `save.js normalize` keeps every `ID_RE` key as
before and never reads the registry.

**Halls, and the first puzzle-boss** (S-061a; `js/boss/arena.js`, `js/boss/rollo.js`). An arena is round (home's) or a **hall**, a
dungeon room (`shape: 'rect'`, §9b.4). In a hall the room's walls hold Pip (no `arenaClamp`) and `clampArena` / `runTo` keep the boss
`b.wallR ?? b.r` m off them; `game.vines[id]` has no mesh there, only the `target` the dungeon's doors follow. Beside `moves`,
`states`, `predicates` and `always`, a module may have `init(b)`; `step(b, dt)`, run every step in any state; `pose(b, alpha, time)`,
after the body is posed (a GLB's nodes are in `b.nodes` by name for such a module, `bosses.js namedNodes`, each with its place at rest in
`userData.rest`: `pose` must do with the brief's nodes alone); `onHit(b, { dmg, fx, fz, yaw, kind })`, which returns what the hit did (`'knock'`: moved, not hurt; `null`:
nothing) or `undefined` for the common rule; `clear(b)`, which takes away what it drew (called by `clearTells`: every end of a
fight); `rush`, the states that hurt on contact; `tell`, `glints`, `sit { drop, lean }`, `headAt(b)`; and `warm(b)`, what the swap's
warm-up should draw. A def may set `keepOut`, `restOut` (how near Pip's eye comes to it asleep: Sir Rollo's face is low and well before his middle), `room`, `coolP2` and `guard` (S-061b): the states in which its armour turns the sword.
`b.hit` returns `'clink'` there, which costs no HP and still counts for the string the shrug ends; `combat.js clinked` answers it as a crab's guard
(`EV.CLINK`, "Clink!", Pip steps back). While `b.ballR` > 0 the boss is a ball of that radius for the sword,
for Pip and for its own room. `b.lined` (the next hit does it) makes the body pulse gold, as an opening does but softer. `combat.js` gives `b.hit` the swing itself, and a knock is an `EV.HIT` with `dmg: 0` and no `BOSS_HIT`.

**Sir Rollo** (`under_roots:rollo`, 44 HP) curls up and rolls along a stripe to the wall, where he bonks and lies dizzy; drops pebbles
into circles (`pebbleSpots`); and sulks at 75, 50 and 25 % (`always`: at once, or after the opening he is in). Sulking he is a ball the
sword knocks along the swing. `knockPath` (pure) gives the whole way: straight, off the walls as a mirror sends it, into the first
pit-plate it comes within 1.2 m of. The ball follows it, and `G.fx.ground.arrow` / `setArrow` shows it beforehand, from the yaw the next
swing will take (`game.intent.faceYaw ?? lookYaw`), gold when it ends in a plate; a fainter copy is drawn over everything, because
from Pip's own eye the ball hides the floor behind it. An arrow that ends in a plate goes on to the plate's middle, is never shorter than 1.4 m however near
he lies (`arrowLine`), is as bright through the ball as beside it, and has two more signs with it: the ball pulses gold (`b.lined`) and that
plate's ring stands up while the other two fade. A sulk never begins within `SULK_GAP` (4.4 m) of a plate's middle: one that falls due there waits
while he trundles off (`offPlates`), and after a plate it waits for one more move of his own (`b.owes`), or the plate that has just held
him would have him again on the first hit. As he sits down beaten he slides off to 3.4 m from any door (`offDoors`), or he
would sit in the way out. Between moves he trundles to Pip's side toward the hall's middle, so that
Pip mostly has a wall behind him: the hall is 38 × 30 m, and a roll across all of it would leave nobody near him for the 1.2 s of
gold. He bounces 1.8 m off the wall, so Pip can get behind the ball that follows. The falling pebbles are `Projectile`s marked `harmless`
(only seen); the circle does the hurting. His rig is `models.js rolloRig` (nodes `loaf`, `bands`, `head`, `eyes`, `shut`, `dizzy`,
`feelerL/R`, `plume`, `legs0-2`, `ball`, `roots`; at most 4,000 triangles), posed by `rollo.js pose`. His `guard` is `walk`, `rollWind` and
`roll` (S-061b): rearing up, getting his breath back and dizzy he is open to the sword. His rematch (`Wake`) is the same fight with 55 HP, in his second phase from
75 % on; it seals both doors of the hall. A calmed boss whose def has no `rematch`
naps too once Pip has left (`rematch.naps`, `new Boss(id, arena, { nap: true })`), with nothing to wake it for.

**10.6 NPCs and encounters.** `NPC` (`npcs.js`): head (or body) turns to Pip within 4 m, waves within 2.6 m, faces him
while talking, hops back when a talk starts closer than 1.1 m (never one with `wander: 0`: Miso at her counter, Nell at her door).
**Newcomers** (S-068a): the six villagers are `NPCS` (`js/data.js`) at `W.npcSpots`; everyone after them is a row of `FOLK`
(`js/content/folk.js`: `{ id, name, key, portrait, r, berth, wander, talk, realm, spot, when, cue }`; `berth`: what Pip's
body keeps out of where that is more than her own `r`, as Nell's bill needs) at a `W.spots` entry (without a `spot`: at `W.npcSpots[id]`, S-088), and is in `game.npcs` only while
`when` holds for the save. `game.syncFolk()` adds and drops them: at a session's start, after a world is rebuilt, and every 0.25 s in play
outside a scene or a talk. `cue` is a sound of their own with its visual twin: Nell's `reel` every 12 s within 10 m, her rod's node `tip`
jumping 8° with each of its four clicks. **Places** (S-068b): `PLACES[id]` lists where one of them, or of the six, stands instead of his own spot while a condition holds
(Nell on her jetty 05:00-18:00 from `jettyOpen`, Mayor Ribbit on the beach from his call to his speech). `syncFolk` moves him when neither he nor the place is in the picture
(`game.watched`: nor within 2 m of Pip), at once at a session's start and as a scene sends him back. Where somebody stands on the very spot a realm swap puts Pip down on (Continue, or a spawn that is her place at that hour: the Tower's), `game.stepAside()` puts
him on the nearest free ground round her, on the same floor. No villager is drawn past `TUNE.actors.npcFar` (100 m) of the camera. **Rig families**: `npcDef(id)` builds any id of `NPC_LOOKS` (`js/content/looks.js`: `{ rig, h, pal, acc,
… }`) with `LOOK_RIGS[rig]`. `birdDef` is the first (`beak`, `tall`, `neck`; the pieces `rainhat`, `scarf`, `jumper`, `patch`, `rod`), scaled to
`h`, hat included, at most 1,800 triangles and one material. A new bird is a record. **Moths** (S-088): `mothParts(look)` (`js/moth.js`) has `wings: 'cloak'` or `'spread'`, `drowsy`, `tails`, `flutter` (Hz) and the pieces its header lists; at most 1,600 triangles, two materials and the
glow round a lamp. `NPC.renderMoth` moves one: `npc.drowse` 1 lets her lids (the node `lids`), wings and head hang and sways her, 0 is awake (`setDrowsy`, or `wake` to see it happen: S-091b), and near Pip the short ones look up. Past 23 m of the camera (20 on the way back) she is `npc.still`, the whole rig in one piece
(`stillBuilt`, two draw calls). Her `cue` has other twins than a part's kicks: `glow` and `for` (the node `lamp`, a material of its own, brightens, and the node `flame` goes out and catches), `flicker`, `stir` (the wings) and `glints` (dust). Several may share one model slot (`model` in `FOLK`; `key` stays each
one's own). **Cats** (S-092): `catParts(look)` (`js/cat.js`) has `eyes: 'shut'` or `'open'`, `head`, `ears`, `tail` and the pieces its header lists. `MISO` there is the shipped cat, to the bit (`tests/bazaar.test.js` holds her print), and no row of `NPC_LOOKS`; Kinako's piece `spoon` builds his right arm raised, and
`npc.shows` keeps the walk's and the hello's swing off it. **Somebody who sells** has `shop: '<seller>'` in his row: Use says his lines, then `ui.openShop(S, onBuy, onClose, seller)` opens the counter. To add a shop: rows, a line in `SHOPS` (`js/shops.js`), a line in `SELLERS` (§12b). A row's `icon` is a sprite or an atlas cell.
The counter opens on the press that closes his last line, so for `SHOP_QUIET` (0.6 s) after it, and after every further press in that time, no key, click or tap buys (`ui.hurried`; a test that buys by input waits 630 ms first, `ui.buySelected()` does not ask). On a phone only the list of rows scrolls.
**The Floating Bazaar** (module `bazaar`): `DOCKS[<land>]` (`js/content/bazaar.js`) is the condition under which both he (`FOLK`) and the boat are there, asked four times a second. She bobs; every `BELL.every` s `bazaarBell` plays within `BELL.r` m (`ref`, `max`: the two options of `G.audio.sfx` for a sound that carries
further than 45 m), the bell swings and the flags snap (`waveFlags` moves their corners on the page's side: 23 flags in one mesh). To moor her in another land: `addBazaar` in its recipe's `postPasses`, a line in `DOCKS`, a spot for him. To somebody under `TUNE.view.talk.lowH[1]` m the first-person talk camera bends down and leans in (`lowDip`, `lowNear`). A GLB in the manifest's `npc_<id>` slot replaces the rig, and is moved as a whole.

  | Rig family | Built by | Who | Moved by |
  |---|---|---|---|
  | (none: a `case` of `npcDef`) | `js/models.js` | the six villagers when their painted models are missing | `NPC.render` |
  | `bird` | `birdDef`, `js/models.js` | Nell, the ducks | `NPC.render`; her `pouch`, her `cue` |
  | `frog` | `frogDef`, `js/models.js` | Puddle | `NPC.render`; his `pad`, `js/grotto-mod.js` |
  | `moth` | `mothParts`, `js/moth.js` | Granny Wick, Flick, six Wicklings | `NPC.renderMoth` (wings, lids, lamp, candle, flight) |
  | `cat` | `catParts`, `js/cat.js` | Kinako (and Miso without her model) | `NPC.render`; `npc.shows` |
  | `starkin` | `starkinDef`, `js/models.js` | Mote, no `NPC`: he is unlit, in no list, and nothing hits him | `Starkin`, `js/starkin.js` (`STATES`: which nodes show; §15c) |

  A family is a function of a look record (`js/content/looks.js`: `rig`, `h`, `pal`, `acc`, and what its header lists), so somebody new of a family that exists is data only. A new family: a row in `LOOK_RIGS` (`js/models.js`), its limits (1,600-1,800 triangles, two materials; Kinako's 5,370 are the exception, beside the painted Miso)
  and a test of its own.

Spawning
(`spawn.js`, `trySpawnEnemy(game) → Enemy | null`): never in the village; never inside the view cone (hFOV/2 + 15°, from
the camera in TP) closer than 24 m; weighted 2:1 toward the direction of travel; region tables from `REGIONS` (+ bats at
night in the woods and meadow), at most `CFG.maxEnemies` 8 and the region's `max`; despawn only out of view beyond 44 m
or anywhere beyond 70 m; cut grass, bushes and pots regrow out of view beyond 20 m (anywhere beyond 90 m).
`inViewCone(game, x, z, addDeg)`. Away from home (towns, perches, dark zones): §10.4, "A land's species".

### 10.7 How to add a species

A species is data plus a model; its behaviour is an archetype module (§10.4) it never changes. Bible:
`docs/roadmap/bible/creatures.md` (its entry, `#archetype-table` for the allowed params, `#spawn-tables`).

1. **`ENEMY` entry** (`js/data.js`): `<id>: { hp, r, flying, name, emerge, archetype, params, model, gems, poof, realm,
   lore, tip, card }`. `archetype` is a registered module id; `params` are only the keys that differ from its
   `defaults`, each inside the module's `ranges` (`tests/creatures.test.js` fails otherwise); `gems` a drop table
   (`GEMS` for the home tier); `poof` the poof colour; `realm` the realm that owns its assets. A land's species live in
   `js/realms/<land>/enemies.js` (S-089, §10.4), where `gems` is the tier's number.
2. **Model** (`js/models.js` `enemyDef`): a `case '<model>'` that builds the rig with `GB` parts and `buildRig`, in the
   bible's model rules (chunky, toon, an ink outline, a face). A GLB slot is optional and stays commented in
   `assets/manifest.js` until the owner's file lands.
3. **Card** (a species without a shipped sprite also gets a small SVG in `DRAWN`, `js/hud/journal-best.js`, for its fallback):
   `card_<id>` in the manifest's `ui` section (384² webp under `assets/ui/cards/`, or under
   `assets/realms/<realm>/` with `realm: '<realm>'`) and its `'ui.card_<id>'` row in `js/realms/fallbacks.js`
   (`tests/assets.test.js` checks both); the prompt goes in the PR's art brief.
4. **Bestiary text** (`js/text/en/best.js`): `best.<id>.hoot` and `best.<id>.clover`, named by `lore` and `tip`. The
   Bestiary lists every `ENEMY` entry whose realm is not `'debug'` (`js/bestiary.js entries(S)`); nothing else registers
   it. An optional `from: '<story flag>'` keeps the page out of a save until that flag is set or Pip has seen the creature.
5. **Spawn-table row**: `[id, weight]` in the region's `enemies` (`REGIONS` for home, the land's
   `js/realms/<land>/enemies.js` otherwise, copied from creatures.md `#spawn-tables`), with the region `max` ≤ 7 and none in a town. A placed archetype (`PLACED_ARCHETYPES`: turret, mimic) is
   placed by its realm's pass instead; the content lint fails a table that names one.
6. **One `species` test** (`js/debug/tests/species.js`): spawn it with `G.debug.actors.spawn('<id>')`, assert the
   telegraph is drawn ≥ 0.55 s before the first damage frame (`leadRun` from `wp5.js`), a poof at 0 HP and the bestiary
   count (`G.debug.bestiary()`). A land's in a file of their own that the land's suite can run too (S-089,
   `js/debug/tests/duskwick-species.js`).

### 10.8 How to add a boss

A boss is one def plus one move module (§10.5, "Boss framework"). Bible: `creatures.md#boss-def`, its entry,
`#balance-targets`.

1. **The def**: `registerBoss(def, mod)` (`js/boss/defs.js`, or the realm's own module that imports it), with `id`
   (`<realm>:<name>` outside home), `name`, `title`, `kind`, `realm`, `model`, `height`, `r`, `hp` (a number, or
   `{ group, base, perCalmed }` for HP by count, `GROUPS` in `js/boss/rules.js`), `enrageAt`, `cool`, `arena`
   (`{ anchor, r, shape, seal }`), `reward`, `phases` (`[{ below, table }]`, each row `[move, weight, predicate?]`) and
   `moves` (`telegraph, wind, act, recover, open, dmg, threats`). `registerBoss` throws on an unknown move, a missing
   predicate or a move with no `start`; `tests/creatures.test.js` checks the move grammar. Pure rules (HP, groups,
   the handover script) belong in `js/boss/rules.js`, which has no imports.
2. **The move module** (`js/boss/<name>.js`): `{ moves: { <move>: { start(b, ctx) } }, states: { <state>(b, dt, ctx) },
   predicates, always? }`. A `start` calls `b.windUp` (the telegraph, ≥ 0.55 s ahead of any damage); states read their
   numbers from `TUNE.actors` (a new boss: from its own def's `moves`). What else a module may bring (a puzzle, poses, a ball) is in
   §10.5, "Halls, and the first puzzle-boss". Phases are the def's `phases` rows: the runner picks from the one with the smallest
   `below` still ≥ hp / maxHp.
3. **Arena anchor**: a dungeon's boss needs only `boss: '<anchor>'` in its map data and an `M` in his room (§9b.4); an
   overworld realm's generator puts `W.arenas[<anchor>] = { x, z, r, h, entAng, outside }`;
   `realmBosses()` spawns the boss there on every swap into its realm (`spawnWorldActors`).
4. **Handover**: `handover: { lines: [three text ids], reward, sit }` registers `handoverScene(def)` (`handover-<short>`),
   or `handover.scene` names a hand-written story scene; `after: { anchor, talk }` is what Talk says while it sits and
   where it naps.
5. **Plushie and rematch**: `plushie: { name, desc, got, price?, icon?, when? }` adds Miso's row (`plushieRows()`; `desc` and `got` come from the
   text table under `home.npc.miso.plush.<short>`, where her `~` is allowed; `icon` a sprite or a `ui` picture, the painted card until there is an `icon_plush_<short>`, a ♡ without art);
   `rematch: { hpK, enrage, gems, verb? }` makes the nap and Wake rematch, available on `flag:nap:<key>` once Pip leaves
   the realm after the handover.
   Its painted face (S-062): `portrait: 'portrait_<castId>'` on the def, a manifest `ui` key with a row in `FACES`
   (`js/hud/portraits.js`: the colour and initial of the disc that stands in for it); without one the box shows the model's sprite.
6. **Bestiary page**: `bestiary: { card: 'card_boss_<short>', lore, tip }` on the def, the card in the manifest with its
   fallback row, the `best.<short>.hoot` / `.clover` lines in `js/text/en/best.js` and its realm's name, `ui.realm.<id>`. `from: '<flag>'` on the def
   itself while its land is still to come: no page, and nothing of it in the tracker.
7. **Tests**: the `bosses` suite (`js/debug/tests/bosses.js`) forces each move with `G.debug.actors.boss(name)` and
   checks its states, telegraph kinds and leads; a balance test in the WP5 style (`wp5.js` `r3 balance`, `rematch
   balance`) holds the bible's `#balance-targets` row for its loadout: Sir Rollo's players, `js/debug/tests/rollo-bots.js`, play whole fights
   from the door (S-061b: `bosses-heavy`, local; one seed of each in `bosses`); `bosses-perf` (heavy, local) adds it to the
   checkpoint fights when it is in a shipped realm.

### 10.9 Finds in the world: heart petals (`js/collect-mod.js`, S-072) — bible: `docs/roadmap/bible/systems.md#collectibles`, `#hearts`

To put a petal somewhere, push `{ kind: 'petal', key, x, z }` onto `W.pickups`, its key one of `PETALS` (`js/content/collect.js`).
Nothing else is needed: module `collect` keeps an entity in `game.pickups` for each record the save lacks, so it is updated, drawn,
shadowed, held under a dialogue and dropped at a realm swap or a session's end like a gem.

- `y`: what it floats 0.6 m over (default the ground). `r`: how near Pip must come (default 0.8 m). **A dungeon's pedestal is a solid
  2 m tile, so Pip gets no nearer than 1 m to its middle: give such a record `r: 1.3`**, and the pedestal's top as `y`. `off: true`:
  not there yet. All of them may change while it waits.
- Within 8 m, once per approach (again after 9 m): `petalChime` and a pink star (`fx.glint`), the star again every 2.4 s.
- It is taken on the ground only, walked, rolled or swung into (the item-get ends the roll or the swing), with play free: never in the air, under a line, a menu, a cutscene or while dizzy.
- `game.givePetal(key)` (`js/tool-run.js`) marks it, gives the heart if it is the sixth (+2 HP, every heart full) and saves, all at once;
  then come the item-get's one box (deaf to presses for its first 0.8 s, `say`'s `hold`: the sword key turns pages) and, as it closes, `Heart petal n/6` or `✿ Your max hearts grew by one!`. An activity's tier may
  call it too, or carry the effect `collect:petal:<key>`: both queue behind an open line, and until a dizzy Pip has woken (`game.itemBeats`).

### 10.10 Hoot's vistas and his Board (`js/vistas-mod.js`, S-076) — bible: `docs/roadmap/bible/atlas-home.md#vistas`, `side-content.md#act-vistas`

To add a view: a row in `VISTAS` (`js/content/vistas.js`: `{ id, text, pitch, art }`, in id order: a row's place in the table is its place on
the Board), its texts `<text>` and `<text>.caption` (at most 130 characters), its painting `sketch_<realm>_<n>` (512 × 288, manifest and
fallback rows), and a post in the realm's `W.vistas` (§9.2). Then `node tools/realm-stats.mjs`. The posts, the prompt, the pay, the pages,
the Board, the Lore tab and the Completion row need nothing more.

- **Offered** by `js/targeting.js` as kind `vista` while `inView(post, x, z, yaw, pitch)` holds: within 1.5 m of the post, ±20° yaw and ±15°
  pitch of its `look`. It has no aim point: `aimCheck` only ranks it, by how far the look is off the view. A look at the easel itself, from before its card and within `vistaRange`, offers it too (aimed at like a sign; third person's body fallback leaves it out). No prompt while a card is up.
- **`game.vistas.sketch(post)`**: `sketch(S, id)` marks `collect.vista[id]`, pays `SKETCH_PAY` and opens a due page (flags `vista:ch1`-`3`), the
  first time only, and the save is written at once; then `EV.SKETCH { id, first, n }` (quests may wait on it) and `EV.COLLECT { kind: 'vista', key }`.
  The card (`ui.sketchCard`) is drawn for `DRAW` 1.2 s and stays for `STAY` 3 s of play; the feed's line and the easel's own card come when the
  pencil is down. A modal, a scene, `EV.DOWN` or a new world ends it early, with its words said (`finish`); a session or the title drops it.
- **The coach line** until the first sketch: once a session, after 1.5 s within 3 m of a post on the side its card faces (`ui.vista.hint`); at its
  back `ui.vista.hint.back` sends Pip round first, once too, and does not use up the other.
- **The Board's card** (`BoardCard`): the cork's rows are `max-content`, so a full Board scrolls inside `.bgrid` and never shrinks a row under its
  cards; `pick` brings the chosen place into sight, `top()` does when the card opens.
- **"(n/N)"** is `tally(S, STATS, REALMS)`: the posts that stand where the save can go, and those of them sketched, as the Completion page counts.
- **One sheet.** Every picture of a world's posts and Board is on one canvas (`sheetLayout`), and the wood reads a white strip of it, so a post is one
  draw and the Board one, whatever is pinned up, plus an ink line within 9 m. `paint()` redraws the sheet: on a session, a new sketch, and as a
  painting, the cork or the font lands. A painting that is absent is `drawSketch` there and the `.vsk` page in the DOM: cream paper with the view's name.
- `G.debug.vistas`: `go(id, back?, side?)` stands Pip at a post with the look on its view; `state()`.
- **A GLB** in `kit_vista` or `hoots_board` (S-079) is the wood alone, in metres: the card and the cork are still a quad of the sheet laid on it (`cardFace`, `corkFace`), and its ink follows the same 9 m.

### 10.11 The collectible kinds, and how to add to them (S-071 - S-079) — bible: `docs/roadmap/bible/systems.md#collectibles`; what a player sees: DESIGN §9c

| Kind | In the save | In the world | Drawn and offered by | Counted from | More |
|---|---|---|---|---|---|
| keepsakes | `secrets[id]` | `W.secrets` | `world-mod.js`, `interact.js` | `STATS.<land>.keepsakes` | §9.2 |
| bottles, Lamp Logs | `collect.bottle` / `.log` `['<land>:<n>']`, n its number in the Chain or the Book | `W.bottles`, `W.logs` | `letters-mod.js` | the texts there are (`letterCount`) and `STATS` | §15h |
| heart petals | `collect.petal[key]`, a key of `PETALS` | `W.pickups` `{ kind: 'petal' }`, a `+` in a Hollow | `collect-mod.js` | `STATS.<land>.petals`; hearts by `HEARTS` | §10.9 |
| vistas | `collect.vista['<land>:v<n>']` | `W.vistas` | `vistas-mod.js` | `STATS.<land>.vistas` | §10.10 |
| Hollows | `collect.hollow[<realm id>]` | a realm of kind `hollow`; its door in `W.hollowDoors` (home) | `hollow-mod.js` | `STATS.<land>.hollows` | §9b.11 |
| Sleeping Acorns | `collect.acorn['<land>:a<n>']` | `W.acorns` | `acorns-mod.js`; nothing wakes one before the Sunglass (S-161a) | `STATS.<land>.acorns` | §9a.11 |
| fish, dash, dream | `collect.fish`, `.dash`, `.dream` | nothing yet | - | their rows show once `STATS` or a table has one | `COLLECT` in `js/save.js` |

One more of a kind that exists: put its record in the world (the last column), its text or row in the kind's table, then `node tools/realm-stats.mjs`. That feeds the Completion page, the percentage and the gem ledger (§12b); a find whose count the plan does not have
fails `tests/economy.test.js`, and a step that ships finds goes into the playtime model (§12c). Mark it with `mark(S, kind, key)` **before** its toast and call `game.save(true)`, then emit `EV.COLLECT { kind, key }`, which quests and other modules wait for.
A new kind also needs its map and key pattern in `COLLECT` (a save version, §12), a picture in `icons_collect` and a row in `completionV2`.

## 11. Input (`js/input.js`, `js/touch.js`, `js/input-lock.js`) — detail: [WP6](wp/WP6.md)

Actions: `up down left right attack jump dash sprint interact potion view shoulder lockOn lockHold sprintToggle map tool journal
pause click tap navUp navDown any`. `tool` (S-035b) uses the context or equipped tool (§15d); `journal` (S-037a) opens
Hoot's Field Notes (§15f). `BINDINGS = { kbm, pad, touch }` (labels); the HUD's glyph tables are in `js/hud/keys.js`.

**Keyboard bindings** (`js/keybinds.js`, setting `keys`). The player picks the primary key of each action in
`KEY_ACTIONS` (Settings → Controls → Keys): `up down left right attack jump dash interact potion view shoulder lockOn
map tool journal`, defaults W S A D J Space Shift(left) E R V X Q M T L. The held `sprint` follows the roll key. **Fixed** (`FIXED`,
never rebindable): the arrows move (or look, with `arrowLook`), Enter / NumpadEnter interact, Esc / P pause, so the
menu is always reachable. **Reserved** (refused as a binding): the fixed keys plus Tab and the debug `` ` ``. **Extra
keys** (`SECONDARY`: K and Right Shift roll, F use, Tab map) work only while their action keeps its default key: rebinding
the action drops them, and a key bound to any action wins over another action's extra key. Mouse buttons and the wheel
are not rebindable. `buildKeymap(keys)` gives `input.js` its code → action map and the sprint keys; `input.js`,
`hud/keys.js` (`GLYPHS.kbm`, `ALL.kbm`) and `BINDINGS.kbm` rebuild on every change of the setting (no reload), and
`wp6-hud` drops the text it formatted once per device (prompt, coach, key chips, dialogue line). `keyLabel(code)` names
a key from its `KeyboardEvent.code` (`KeyT` → `T`, `Digit1` → `1`, `ShiftLeft` → `Shift`, `Semicolon` → `;`).
While the Settings card waits for a key, `input.keyCapture = fn(code)` takes the next key press instead of the game.

**Controller buttons** (`js/padbinds.js`, setting `pad`: `{ action: Gamepad button index }`, standard mapping). The
player picks the button of each action in `PAD_ACTIONS` (Settings → Controls → Buttons): `jump dash attack interact
potion view shoulder lockOn lockHold sprintToggle map tool`, defaults A B X Y LB RB D-pad ← R3 LT L3 Back D-pad ↑.
`journal` has no pad button (every one is taken): a pad opens the journal from the map card with `{tabNext}` (RB). The held `sprint`
follows the roll button; `lockHold` is held-only (no press edge). The shoulder swap is one rebindable action: D-pad ←
with D-pad → as its extra button. **Fixed**: Start pauses (`PAD_FIXED`); the sticks are not buttons. **Reserved**: Start
(9) and Home (16). **Extra buttons** (`PAD_SECONDARY`: RT swing, D-pad ↓ potion, D-pad ↑ view, D-pad → shoulder) work only
while their action keeps its default button, and a button bound to any action wins over them: D-pad ↑ is the `tool`
action's default (S-035b), so the view has it only once the tool is rebound elsewhere. `buildPadmap(pad)` gives
`input.js` its button → action map (`PADMAP`) and the held-only actions (`PAD_HELD`); `input.js` (`BINDINGS.pad`) and
`hud/keys.js` (`GLYPHS.pad`, `ALL.pad`, face buttons keep their `PADCLS` colour) rebuild on every change of the setting.
`padLabel(i)` names a button (`0` → `A`, `6` → `LT`, `12` → `D-pad ↑`).
**Menus keep the standard layout.** Every pad press gives two edges: a gameplay one from `PADMAP` (into `pressed(a)`) and
a menu one from `MENU_PADMAP`, the default map, which never changes (into `menuPressed(a)`). Keyboard, mouse, touch and
debug presses go to both. Menus, dialogue, the shop, the map, the title, the log and the Settings / Controls cards read
only `menuPressed` (and `confirm()`, `cancel()`, `menuNav()`, which use it), so A confirms, B goes back, LB / RB switch
tabs and the D-pad / stick move whatever the bindings are; `navUp` / `navDown` stay the physical D-pad ↑ / ↓ and the
stick. With the default bindings both edge sets are the same. The per-frame toggles that also run under modal UI (view
and shoulder in dialogue, the sprint latch) read `framePressed(a)`: menu edges when the frame began with dialogue, the
shop or a menu open (`input.modal`, set by Game), else `pressed`, so a button remapped onto A / B does not also toggle
while it confirms or goes back. Lock-on (`updateLock`) skips such a frame altogether. While the Settings card waits for a button,
`input.padCapture = fn(index)` takes the next pad button press (once) instead of the game and the menus; Start (9)
cancels the wait, and so does B (1) while an action has B (a B nothing is bound to binds, or it could never be reached
again); Esc and the other keyboard / mouse / touch presses stop it too.

| Device | Bindings |
|---|---|
| Keyboard + mouse (default keys) | WASD / arrows move (with `arrowLook` the arrows look instead), mouse look, LMB / J attack, Space jump, Shift / K roll (held: sprint), E / F / Enter / NumpadEnter interact, R potion, V view, X shoulder, Q / MMB lock toggle, RMB lock hold, wheel zoom, M / Tab map, T tool, L journal, Esc / P pause |
| Pad (standard mapping, default buttons) | L stick move, R stick look, A jump, B roll (held: sprint), X / RT attack, Y interact, LB / D-pad ↓ potion, RB view, D-pad ↑ tool, R3 lock toggle, LT lock hold, L3 sprint toggle, D-pad ← / → shoulder, Back map (then RB: the journal), Start pause |
| Touch | floating move stick (left zone; right with `touchLeftHanded`), drag elsewhere to look, Swing, Roll (held: sprint), Hop, Use (only with a target, labelled with its verb), Pause, Map, View, Potion, Lock (only near enemies or in fights), Tool (only with a tool equipped), Notes (the journal); a quick tap is `click` + `tap` |

| `Input` | |
|---|---|
| `update(dt)` | per frame: held set, pad poll (look dead zone 0.15–0.92 with the `padCurve` exponent, move 0.18–0.95), edges, arrow look, last device (`EV.DEVICE` after 300 ms) |
| `pressed(a)`, `menuPressed(a)`, `framePressed(a)`, `held(a)`, `keyPressed(code)`, `consume(a)`, `consumeAll()`, `confirm()`, `cancel()`, `menuNav()`, `axis() → { x, y, l }` | `menuPressed` = the menus' edges (the pad in its default layout); `confirm` = attack / interact / click / jump, `cancel` = pause / dash, both menu edges |
| `keyCapture`, `padCapture` | `fn(code)` / `fn(buttonIndex)` or null: the next key / pad button press goes to it (once) and is no input; set by the Settings card's Keys / Buttons rows |
| `addMouse(dx, dy, k)`, `takeMouse()`, `takeTouch()`, `takeWheel()`, `lookStick`, `keyLook`, `arrowStick(kx, ky, dt)` | look accumulators; single mouse events > 300 counts are dropped. Arrow look feeds `view.applyLook`'s pad path as a stick deflection (yaw 60 → 140 °/s over 0.25 s, pitch 90 °/s), so it counts as look input everywhere |
| `lastDevice` (`firstDevice()`: `'touch'` on a coarse-only pointer, else `'keyboard'`), `cursorMenu` | set by Game; closing a cursor menu keeps canvas presses inert for 300 ms |
| `setTouchMode(mode)`, `setTouchVisible(on)`, `showTouch()`, `layoutTouch()` | Game sends `'hidden'` (title), `'modal'` (menu or shop), `'dialogue'` or `'play'` every frame; a `'play'` during a cutscene, fade, boss intro or with the HUD off becomes `'cinema'`. Only `'play'` shows the controls |
| `debugPress / debugHold / debugRelease / debugAxis / debugStick` | tests |

`PointerLock` (`G.lock`): `supported, locked, wanted, veil, fallback, request(gesture), release(), onCanvasDown(),
onUserGesture(e), update(wanted, mouseUser), hasActivation(), giveUp(why), info()`. The lock is kept for play,
dialogue, cutscenes and fades and released for pause, settings, shop, map, controls, chat log, ending and title. Losing it
in free play opens pause; while busy (dialogue, cutscene, fade, dizzy, boss intro) the "Click to play" veil shows and
pause opens once play resumes without it. Without the API, with `?nolock=1`, or after repeated refusals, the mouse looks
by dragging (right button, or a left-button drag over 6 px). Gameplay ignores attack / dash / jump for 120 ms after a
modal closes.

## 12. Settings (`js/settings.js`, `G.settings === game.settings`) — UI: [WP6](wp/WP6.md)

`settings.get(k)`, `set(k, v) → effective value` (coerced to the schema, persisted debounced 250 ms, only non-default
values stored, emits `EV.SETTINGS`), `on(k | '*', fn(value, key)) → off`, `reset(k?)`, `all()`, `flush()`; `SCHEMA`,
`SETTINGS_KEY`. Unknown stored keys are kept. Two keys are object-valued: `keys` and `pad` (schema rule `obj`: a
sanitizer). A stored `keys` that is no plain object is ignored; otherwise unknown actions, non-strings, odd or reserved
codes and codes equal to the default are dropped, and actions that would share a key fall back to their defaults
(`sanitizeKeys`); an empty result is not stored. `pad` works the same way (`sanitizePad`): non-integers, indices outside
0–16, Start (9), Home (16) and buttons equal to the default are dropped, and actions that would share a button fall back
to their defaults. Older builds keep it as an unknown key and ignore it. Device defaults: a coarse pointer in portrait → `view: 'tp'`;
`prefers-reduced-motion` → `reduceMotion: true`. The Settings card is generated from `SCHEMA` with labels and groups
from `META` (`js/hud/menus.js`); a key without `META` still gets a row.

| Key | Default (range / values) | Read by |
|---|---|---|
| `view` | `fp` (`fp`, `tp`) | view |
| `fovFP`, `fovTP` | 100 (80–115), 90 (75–100), horizontal at 16:9 | view |
| `sens`, `invertY`, `invertX`, `rawInput` | 1 (0.25–4), false, false, false | view; pointer lock (`unadjustedMovement`) |
| `padSens`, `padInvertY`, `padInvertX`, `padCurve` | 1 (0.5–2), false, false, `default` (`linear`, `default`, `precise`) | view; input |
| `touchSens`, `touchLeftHanded` | 1 (0.5–2), false | view; touch, HUD, viewmodel |
| `arrowLook` | false | input |
| `keys` | `{}`: an object `{ action: KeyboardEvent.code }` with only the rebound actions (`js/keybinds.js`) | input, HUD key glyphs |
| `pad` | `{}`: an object `{ action: Gamepad button index }` with only the rebound actions (`js/padbinds.js`) | input, HUD key glyphs |
| `headBob`, `shake`, `speedFx` | 1 (0–1 each) | view feel, viewmodel, HUD speed lines |
| `cameraRoll`, `reduceMotion` | true, false | view feel, viewmodel, HUD (`#ui.calm`; flashes capped at `TUNE.hud.flashCap`) |
| `dialogueLookAt` | true | view feel (dialogue look assist) |
| `crosshair`, `crosshairSize`, `crosshairColor` | `dot` (`dot`, `ring`, `off`), `m` (`s`, `m`, `l`), `cream` (`cream`, `yellow`) | HUD |
| `aimAssist` | `auto` (`auto`, `off`, `low`, `high`) | combat (magnetism), targeting (friction, touch auto-face) |
| `lockMode`, `lockTurnsCamera`, `autoLockBosses` | `toggle` (`toggle`, `hold`), true, `auto` (`auto`, `on`, `off`) | targeting; lock-on camera |
| `tpShoulder`, `tpBodyFacesCamera`, `tpAutoRecenter` | `right` (`right`, `left`, `center`), false, true | view; view feel |
| `musicVol`, `sfxVol`, `ambVol` | 1 (0–1 each) | audio bus |
| `textSpeed` | 52 (30, 52, 90 characters per second) | dialogue |
| `hudScale`, `minimap` | 1 (0.8–1.2), `heading` (`heading`, `north`, `off`) | HUD |
| `quality`, `dynRes` | `auto` (`auto`, `low`, `high`), true | perf (DPR, grass, shadow map, dynamic resolution), assets (HD / lo, anisotropy), atmosphere (terrain layers) |

Save (`game.S`, key `starseed-isle-save-v2`, `v: 9`): seed, position, facing, hp, maxHp, coins, potions, swordLevel,
seeds (0 none, 1 carried, 2 placed), chests, bosses, shopHeart, ending, time of day, visited regions, playTime, intro and
controls flags, `errands` (errand id → 1 started, 2 done; `ERRANDS` and the `errands` helpers in `js/data.js`), `shells`
(the errand item flags: item id → true, a rainbow shell picked up `shell1`… or a parade lantern lit `lantern1`…; no two
errands share an id), `plushies` (v4: Miso's guardian plushies bought, guardian id → true), `rematches` (v5: guardian
rematches won after the bloom, guardian id → true; `REMATCH` and the `rematch` helpers in `js/data.js`), `secrets` (v6:
landmark keepsakes found, keepsake id → true; `SECRETS` and the `secrets` helpers in `js/data.js`), `flags` (v7: story
flags, seen lines, gates and choices, key → `true` or a finite number; keys match `FLAG_KEY`
`/^[A-Za-z0-9:_.-]{1,48}$/`; docs/roadmap/bible/systems.md#flags), `realm` (v8: `{ id, spawn }`, the realm the saved
position belongs to; always `home` in play in this build, `sandbox` only after a debug swap, §9a) and the v8 content containers `items`, `quests`, `abilities`,
`travel`, `bestiary` and `dungeons` (docs/roadmap/bible/systems.md#save-v8; empty until their steps use them), `collect` (v9: the collectibles found, a map per
kind, read and written through `js/content/collect.js`), plus the optional `pitch` (restored clamped ±0.6
rad), `controlsV` (< 2 → the first-run coach marks once)
and `waypoint { x, z }` (the map marker). `owed` is in the stored string alone: the gems a chest threw that still lay on the floor at the
save (its lid is saved open at once); `normalize` adds them to `coins` and drops it. Non-numeric optional fields fall back to defaults. Autosave every 30 s outside
fights and at key events. `wp9-world.onSession` moves a Continue whose saved spot is now inside a collider to the
nearest free spot.

Every read of the save goes through `loadSave(raw, seed)` in `js/save.js`: `Game.hasSave`, `Game.continueGame` and the
seed lookup at boot in `main.js`. It migrates older versions (`MIGRATIONS`), rejects unusable saves (treated as no save)
and fills, clamps or coerces the known fields; unknown fields such as `pitch`, `controlsV` and `waypoint` pass through.
`js/save.js` imports only `js/data.js`, so `bun test` can load it. To change the layout, bump `SAVE_VERSION` and add a
`MIGRATIONS[old]` step with a test (`docs/DESIGN.md` §15). `MIGRATIONS[2]` (v2 → v3) adds `errands: {}` and
`shells: {}` and keeps every v2 field; `MIGRATIONS[3]` (v3 → v4) adds `plushies: {}`; `MIGRATIONS[4]` (v4 → v5) adds
`rematches: {}`; `MIGRATIONS[5]` (v5 → v6) adds `secrets: {}`; `MIGRATIONS[6]` (v6 → v7) adds `flags` from
`v7Flags`: `bloom: true` when `ending`, and for each guardian beaten, numbered in `SEED_ORDER` order, `calm:<id>` = n and
`handover:<id>` = true. `normalize` keeps a flag only for a `FLAG_KEY` key with `true` or a finite number (0 included).
`MIGRATIONS[7]` (v7 → v8) adds `v8Fields()`: `realm: { id: 'home', spawn: null }` and the six empty containers.
`normalize` is shape-only for them (any `ID_RE` key, the value's shape checked; `js/save.js` imports nothing from
`js/content/` or `js/realms/`). `MIGRATIONS[8]` (v8 → v9) adds `v9Fields()`: `collect` with its nine empty maps. `Game.startSession` restores the saved spot only when `realm.id` is home
(`Game.savedAtHome`). A save in a realm this build has (`REALMS`; a debug realm, or one still hidden for this save, only on a `?debug=1` load) Continues
there: the session starts at the Tree and `RealmManager.afterSession` enters the realm under the opening fade, at the
saved spot when it is walkable (S-021, §9a.4). Any other id is a newer build's: Pip plays at home and `saveData` leaves the
realm and its spot as they were (`Game.inSavedRealm` false). In a known realm `saveData` writes
`realm: { id, spawn }` (the spawn Pip last arrived at; a dungeon or Hollow: its entrance, with that spot) and Pip's spot
(`realmSave`, `js/realms/place.js`). In a world with decks (`W.decks`, §9a.8) it also writes the optional `py`, the height of his feet: on the Tower's stair or under a
boardwalk x and z do not say which floor he is on. Continue asks `standable(W, x, z, y)` and `player.place(x, z, facing, y)` with it; without it (home, other lands, an older
save) both answer for the ground as before. Saves and New Game always use home's seed (`game.homeSeed`).
Before `loadSave`, `Game.continueGame` copies the raw string of a save whose `v` is below `SAVE_VERSION` to
`SAVE_BAK_KEY` (`starseed-isle-save-v2-bak`, `js/data.js`), overwriting an older backup; nothing reads it yet. Save
fixtures for tests are in `tests/fixtures/saves/`: `v6-bloomed`, `v7-act1` (the v7 copy of `act1-2seed`) and `v8-ch7` (the end of
chapter 7, saved in the Nook by the v8 build) stay at their version for ever; the Act I chain `act1-fresh`, `act1-1seed`,
`act1-2seed`, `act1-3carried`, `act1-bloomed` and the chapter starts (`sandbox-start`) are kept at the current one, so a bump
adds its new fields to them.

**Save rules for new state** (S-024, S-031; bible `docs/roadmap/bible/systems.md#save-v8`, `#save-where`, `#ids`).
Every content step from M05 on follows these:

| Version | Adds (`MIGRATIONS[n]`, `js/save.js`) | `normalize` |
|---|---|---|
| v7 (S-003) | `flags` (`v7Flags`: `bloom` for a bloomed save, `calm:<id>` = n and `handover:<id>` for each guardian beaten) | a key matching `FLAG_KEY` (`/^[A-Za-z0-9:_.-]{1,48}$/`) with `true` or a finite number (0 included); anything else dropped |
| v8 (S-024) | `realm: { id, spawn }` (`'home'`, null) and the containers `items`, `quests`, `abilities`, `travel`, `bestiary`, `dungeons` (`v8Fields`) | **shape-only**: any `ID_RE` key (`/^[a-z0-9_-]+(:[a-z0-9_.-]+)*$/`, ≤ 64 characters) is kept, only its value's shape is checked (`items` integer 1-999, `quests` integer 0-63 or `'done'`, `abilities` `true`, `travel` a `TRAVEL_KEY` key → `true`, `bestiary` integer 0-9999, `dungeons` the dungeon record: R12's `{ keys 0-9, bigKey, map, compass, done, open, lit, rooms (entity / room id → true), blocks (→ [c, r] 0-255), state (→ string ≤ 64, finite number or boolean) }`, entity keys matching `ENT_RE` (`r1:L1`, `r3:&1`), S-052; dungeon chests go in `chests` as `'<dungeon>:<ent>'`); `bosses`, `plushies`, `rematches`, `secrets` take the bare v6 ids and any `ID_RE` key; `visited` takes `"0".."4"` and `"<realm>:<regionId>"`; a malformed `realm` → home with the position dropped, a well-formed unknown one is kept |
| v9 (S-071) | `collect`: the maps `acorn`, `bottle`, `log`, `petal`, `vista`, `fish`, `hollow`, `dash`, `dream` (`v9Fields`); the `maxHp` clamp `CFG.maxHp` 20 → 32 | per kind only the keys and values of `COLLECT` (`isCollect(kind, key, v)`): `true`, or a whole number for `fish` (1-999) and `dash` (1-36000, tenths of a second); any other key, value or kind is dropped, never clamped; `secrets.bottle` → `collect.bottle['home:12']`, on every load |

- **Never delete progress.** `normalize` never consults a content registry (`js/save.js` imports nothing from
  `js/content/` or `js/realms/`), so an unknown, renamed or lazily loaded id survives; the registries serve the content
  lint (§12a, §18). Clamps only widen, and a widening that stores progress rides a version bump (INDEX §3).
- **The backup**: before migrating an older save, `Game.continueGame` copies its raw string to
  `starseed-isle-save-v2-bak` (`SAVE_BAK_KEY`, §1), byte for byte; nothing reads it yet.
- **Id namespacing** (`systems.md#ids`): ids placed per realm are `<realm>:<id>` (chests `c<n>`, keepsakes `k1..k4`,
  acorns `a<n>`, benches `b<n>`, ...), numbered from 1 in the order the land's post-pass places them and never renumbered
  once the realm ships; boss keys are `<arena realm>:<boss>` (the three guardians keep `woods`, `shores`, `peaks`); items,
  quests, abilities, NPCs and story flags are global, bare and unique.
- **Where new state goes** ([systems.md#save-where](roadmap/bible/systems.md#save-where)): a beat, a seen line or scene,
  an opened gate, a choice or a toggle is a flag (`flags`, registered in §12a); tools, key items and consumables are
  `items`; quest progress `quests`; chests `chests`; keepsakes `secrets`; bosses, plushies and rematches their maps;
  benches, root-gates and chart nodes `travel`; acorns, bottles, Lamp Logs, petals, vistas, fish, Hollows, Dash times and
  Dreams `collect`. None of these needs a bump. A new **field** needs `SAVE_VERSION` + 1, a
  `MIGRATIONS[old]` step, its `normalize` rule and tests (v6 → new, previous → new, the fixtures Continue); the roadmap
  plans v10 (S-199) and v11 (S-233) only.

Errands (`js/interact.js`), driven by their `ERRANDS` entry (`js/data.js`): `item` (the id prefix and the scenery kind),
`list` (the world list of its spots), `how` (`'use'`: picked up with Use; `'walk'`: lit by walking past), `keep` (a found
item stays shown, in its found look), `follow` (the villager follows Pip while it is under way), and the feed texts. A
villager's lines (`NPCS`) read the errand state before a talk; when the talk ends, `errandTalk` calls `errands.talk(S, e)`,
which starts the errand (`syncErrands` shows its items) or, with every item found, finishes it and adds the reward to
`S.coins` once (the feed gets an `EV.COLLECT` gem line); either way the game saves. A `follow` errand also sets the
villager following (`npc.setFollow(errands.following(S, e))`), so a talk after Continue picks it up again.
`findErrandItem(e, it)` marks an item (`errands.pick`), sets its scenery (`scenery.setErrandItem`), counts it in the feed
and saves; the last one sends a following villager home (`npc.goHome()`). `syncErrands` runs at every session start, and
`resetErrandNpcs` puts a following or homing villager back on his spot (following is not saved).

- Clover's rainbow shells (`how: 'use'`): an interactable of kind `shell` from `interactables()` in `js/targeting.js`
  (`Pick up · Rainbow shell`, aim point `TUNE.combat.aimPts.shell`, range `shellRange`); Use calls `findErrandItem`,
  which hides it (`scenery.setShellShown`). The scenery draws each shell as a small group (`rainbowShellModel()` in
  `js/props.js`, procedural) that turns and bobs.
- Mayor Ribbit's parade lanterns (`how: 'walk'`, `keep`, `follow`; unlocked by `S.ending`): never a Use target.
  `tickErrands()` (each fixed step, free play only) lights an unlit one within `TUNE.actors.paradeLight` m (XZ) of Pip
  while Ribbit follows within `paradeNear` m of him; the motes and twinkles sit on the hanging paper (`it.paper`, with the post's turn `it.rot` from the world pass). Each is a post and a paper body on its own material
  (`paradeLanternModels()` in `js/props.js`, procedural); `scenery.setLantern(id, shown, lit, instant)` tints the paper
  and ramps its glow (`glowK`) from cream to warm over ≈ 0.8 s, or at once on a session start.
- Follow mode (`js/npcs.js`, `TUNE.actors.follow*`): `followUpdate` steps toward Pip (with moveCircle, Pip a dynamic
  circle), stopping `followGap` m short, at `followK` × the distance left up to `followSpeed` with a small hop every
  `followHop` s; blocked for `followStuck` s he stands (no walking on the spot). Closer than `followGap − 0.8` m (Pip
  walked back into him) he steps back out of the way, and while following he is left out of `dynamicColliders`, so he
  never blocks Pip in a narrow spot. Further than `followFar` m or blocked for `followStuck` s, he is put on a clear spot
  (`penetration` 0, walkable, inside the village) just behind Pip with a hop (`catchUps` counts them; no clear spot: a
  retry every 0.25 s). With Pip outside the village circle (`TUNE.world.paradeR`) his target is that circle's edge on
  Pip's side, and no catch-up. `homeUpdate` walks him home after the parade (blocked for a while: a hop home).

`tickErrandFx` twinkles each item still out within 40 m (each render frame, skipped while the clock holds or a dialogue is up; Motion comfort thins the lantern twinkles and stops their sway). The tracker's `errands` row
counts errands done (`errands.done(S)`) over `ERRANDS.length`.

Landmark keepsakes (`js/interact.js`, `SECRETS` and `secrets` in `js/data.js`): an interactable of kind `secret` from
`interactables()` in `js/targeting.js` while not found (`<verb> · <label>` from its entry, so the prompt does not name
it: `Look · Something glowing`; aim point `TUNE.combat.aimPts.secret`, range `secretRange`), before and after the bloom.
Use calls `findSecret(it)`: its lines through `ui.say` with its name as the speaker, then, the first time only,
`secrets.find(S, id)` (the flag and 25 gems in `S.coins`), `scenery.setSecret(id, true, keep)` (gone; the `keep` bottle
loses only its cork and message), a few motes, an `EV.COLLECT` gem line, a "Secret found n/4" feed note and a save.
`syncSecrets` sets the scenery from the save at every session start. `tickSecretFx` (with `tickErrandFx`) twinkles each
keepsake not found within `TUNE.combat.secretFx` (6) m, fewer with Motion comfort. The scenery builds each as a group
(`secretModel(id)` in `js/props.js`: `main` and an optional `lid`, procedural) scaled 1.4. The tracker's `secrets` row
counts `secrets.count(S)` over `SECRETS.length`. Digby has a hint line once a Starseed is home and a thank-you once all
four are found (`secretsHome>=4`: home's own, whatever else he has found).

Every other land's keepsakes (S-082b) go through the same code. A row of `KEEPSAKES` (`js/content/keepsakes.js`): `{ id: '<realm>:k<n>', name,
verb, label, gems: 25, lines, model?, keep? }`, its texts text ids of a table that is loaded at home too (the shelf and Field Notes are there), and
a `W.secrets` record `{ id, x, z, rot }` from the land's finds pass. `secrets.get` finds both kinds; `S.secrets['<realm>:k<n>']` keeps
the find (`ID_RE`). On top of the twinkle it shimmers (`keepShimmer`, two notes, where it lies) once each time Pip comes within 6 m;
home's four stay silent, as they shipped. "Secret found n/N": `secrets.tally(S, open)` counts home's four, those of every land that is not
`hidden`, of the land Pip is in, and any he has found, so home alone still reads n/4. The sandbox has one, `sandbox:k1`.

## 12a. Conditions and effects (`js/cond.js`, `js/content/flags.js`) — bible: `docs/roadmap/bible/systems.md#conditions`, `#flags`

One language decides "when" and "then" for every content table (dialogue, scenes, quests, portals, hints, items):
content never calls game code to decide what is unlocked. `js/cond.js` and `js/content/flags.js` are pure (no Three.js,
DOM or storage), so `bun test` covers them (`tests/cond.test.js`, `tests/content.test.js`). Built in S-025; numbered 12a
so §13 - §20 keep their numbers.

**Conditions.** `test(S, cond, ctx)`: a condition is an atom string, an array (all hold), `{ any: [...] }` (one holds),
or `null` / `[]` (holds); no whitespace inside an atom, and one leading `!` negates any atom. `ctx` is `{ realm, region,
hour, calm }` for the runtime atoms (`game.talkCtx()`; the scene runtime adds `calm`, `js/cutscenes.js` `sceneCtx`). The
atom table is the bible's ([systems.md#conditions](roadmap/bible/systems.md#conditions): `flag:`, `item:`, `ability:`,
`quest:` (`>=n`, `=done`, `.active`), the counts `seeds`, `seedsHome`, `beacons`, `stones`, `lanterns`, `secrets`,
`sword`, `gems`, `act`, then `boss:`, `collect:`, `realm:<id>.visited`, `in:<realm>[.<region>]`, `met:`, `tod:`,
`hour`, `ending`, `mainEnding`, `trueEnding`), plus the shipped game's own: `introDone`, `chest:<id>`, `rematch:<id>`,
`errand:<id>=0|1|2`, `errandItems:<id>>=n`, `shopOut`, `carried:<seed>`, the counts `carried`, `rematches`,
`plushies`, `plushStock` (S-032b, S-035a; the first two of the three guardians only), `plushiesNew` and `plushStockNew` (S-061b: the
plushies of anyone else, bought and on sale) and `calm` (S-034). A flag reads `true` as 1 and unset as 0, or as its
registry entry's `absent` (an unset tide is high). The `quest:` atoms read a quest's step through the hook
`setQuestStep(fn)`, which `js/quests.js` sets to its `stepOf` (S-036). `parse(atom)` throws `cond: unknown atom` on
anything else.

**Effects.** `apply(S, effects, ctx)` runs effect strings in order on `S` and returns events, never touching the game:
`set:<key>[=n]`, `inc:<key>`, `toggle:<key>`, `give:<item>[*n]`, `take:<item>[*n]` (both through `js/items.js`),
`gems:±n`, `heart`, `ability:<id>`, `quest:<id>.start|.next|.done`, `collect:<kind>:<key>` (marks it in `S.collect`; an event
only the first time; a petal's carries its count `n` and, as the sixth, `heart: true` with a `heart` event after it, S-072),
`travel:<key>`, `scene:<id>`, `toast:<textId>`, `journal:<page>` (S-090; or a note signed M, S-090b) ([systems.md#conditions](roadmap/bible/systems.md#conditions) has what each
is allowed on). The events are `{ ev: 'flag', key, value }`, `itemGet`, `itemTake`, `gems`, `heart`, `ability`, `quest`,
`collect`, `travel`, `scene`, `toast`, `journal`, and `{ ev: 'ITEM_BEAT', id }` for a new item whose `beat` is on, which
`game.itemBeats(evs)` plays as the item-get (§15d), as it does a petal's `collect`. **Nothing earned is taken back** (tone rule 7): a `set:` never
clears or lowers a flag (once set, only a `rewritable` one changes, and a counter only rises), `take:` takes only
`consumable` and `delivery` items, and gems go down only through `gems:-n`. `parseEffect` throws on an unknown effect;
which rows may carry which effect is the lint's job.

**The flag registry** (`FLAGS` in `js/content/flags.js`): one entry per exact `key` or per family `pattern`, where each
`*` stands for one `:`-free part (`gate:*:*` matches `gate:home:thorn-woods`). `matchFlag(key)` → the entry (an exact key
wins over a family) or null, also for a key the save would drop (not a `FLAG_KEY`). Fields:

| Field | |
|---|---|
| `kind` | `story` (true, set once, from one place only), `family` (a namespaced key, set once), `seen` (a once-line shown), `counter` (a number that only rises), `toggle` (0/1), `choice` (a number picked once), `debug` (`G.debug` only) |
| `setBy`, `doc` | the beat or step that sets it, and what it means (both required) |
| `rewritable` | the value may change after it is first set (`track`, `equip`, `mapMarker.*`, the tides, `stoneHeld:*`) |
| `absent` | a toggle's value while unset: a number or `(S) → number` |
| `debug` | `true` for a family only debug code and the in-page tests write (`test:*`): forbidden in content, like kind `debug` |

Memory flags are `mem:<n>` (S-031 settled the spelling for story.md's: systems.md's `memory:<n>` row was renamed and the
registry dropped `memory:*`); the 13th letter's picks are registered in both spellings until the step that ships the
letter (steps/M30-M33.md R2 picks `letter.<n>`).

**To register a flag**: (1) pick the key from the bible's `#flags` tables (systems.md, story.md; story owns beat
flags), within `FLAG_KEY`; if the bible lacks it, add its row there in the same PR; (2) add its `FLAGS` entry, or rely on
a family pattern that already covers it; (3) set it from content through an effect (`set:`, `inc:`, `toggle:`), or in
code as a literal key (`S.flags['wennaAwake']`) or a key built from a prefix in the lint's `ALLOWED_DYNAMIC` list
(`tests/content.test.js`); (4) `bun test tests/content.test.js`: it fails on a condition, effect, code-named key or
fixture flag (`tests/fixtures/saves/*.json`) that matches no entry, on a story flag set from two places, and on a
debug flag in content (§18).

## 12b. The gem ledger (`js/content/economy.js`) — bible: `docs/roadmap/bible/systems.md#economy`

What the game pays once and what there is to buy once, added up from the tables the game itself reads (S-078). What a later step has to do:

- **A gem chest, cache, keepsake, vista or Hollow**: nothing but `node tools/realm-stats.mjs`; the ledger reads `STATS`. A Hollow without
  a petal in `STATS.<land>.petals` counts as a gem bag (`HOLLOW_GEMS`). A new land needs its act in `LAND_ACT`, or the ledger throws.
  A chest behind a tool of a later act than its land's goes into `LATE_CHESTS` with that act.
- **A quest's `reward` or `set` (`gems:+n`), an errand, a rematch, a tier** (`tierEffects()` in `js/content/activities.js`): nothing. Gems paid
  or taken by a dialogue entry or a scene fail the test, since the ledger does not look there.
- **Something to sell** (how a shop works: §10.6): a new shop is a line in `SELLERS`: `{ id, land, items() }`, each item `{ id, name, price, desc, when, once, kind }`, with
  `act` when it comes later than the land. `when` is the stock rule (`null`: always); an item counts as a sink once that rule can hold in the
  game as built (`canHold`, on the save `tests/lib/built-save.js` makes). An item whose purchase another rule asks for (`item:potion_belt>=1`)
  has `item: '<item id>'`: what is on sale counts as bought. The test prints what is left out ("not in stock yet"). Miso's rules are checked against `shop.items`.
- **Anything the plan does not have** goes into `PLANNED` and the bible's table: the test compares the two, and fails when more of a kind is
  built than planned. The drops count the hours `tools/hours.mjs` models
  for the game as built (§12c), so nothing has to be moved on.
- **A prize chest** (`CHEST_PRIZES`) pays no gems: its land's `chestGems` does not have it.

## 12c. The playtime model (`tools/hours.mjs`) — bible: `docs/roadmap/CANON.md` §11

How long the game takes, counted from what is in it (S-078b). `node tools/hours.mjs` prints the game as built (hidden realms included), `--planned` the
whole game; `--act II` or `--bucket side` prints the whole game's rows behind a number, each `built` or with its step. The built half reads the game's own tables: quest steps and their `before` entries,
scenes (their waits, and their lines at 12 characters a second), every dungeon's compiled map, `STATS`, the shipped errands. The other half is
`PLANNED_HOURS`, a line per step still to come, taken from the bible.

- **What a room counts.** Its walk; a beat for each crystal, plate, block, locked door, mirror, tide stone, crank and the like, and one for all the lanterns
  that go to the same thing, all the mounds, all the clouds of a room; its waves; its boss. What a trigger works is none, nor a receiver that a skylight
  reaches by the mirrors. In a compound room the two that hang together are one 6-minute beat, any other is 3. Which rooms are compound the depth test says (`depth()`, once the dungeon has
  its row in `LANDED`); before that, two kinds of thing (or a thing and the room's wave) that feed one condition, or `compound: true` on a row of `rooms`, which the bible's list wants where the ids do not show it. The rooms a flip changes count once more, at a walk and a beat.
- **A step that builds something** takes its line out of `PLANNED_HOURS`, puts the ids into `BUILT_IN` with their milestone and their act or
  bucket (`null` for what a side story's minutes hold already, as Puddle's cave) and its own id into `NO_ROW`. What the data cannot say moves over by hand: how far a quest step is and what is to be
  worked out there (`WAYS`), a land's gated finds and the memories' minutes (`BY_HAND`). Until that is done the model stops with the id that is
  missing, or the test names the one that is in both. A new act-closing boss is a dungeon in `CLOSERS`; a side quest needs its `minutes`.
- **Then** `node tools/hours.mjs --json > docs/roadmap/hours.json`, `sh docs/roadmap/tools/build-step-index.sh`, and INDEX.md's overview over the
  README's (`docs/roadmap/README.md` §9). `tests/hours.test.js` and `tests/docs.test.js` fail while one of them is behind.
- **The limits**: each act's main path within 20 % of CANON §11, the whole game at least 90 h; the plan's rooms, side stories and finds are compared with the bible's maps
  and tables: the rooms' beats with the maps' glyphs, §5A.2's compound rooms for built dungeons too. The Interlude is held to 1.5 h, not CANON's 1.25 (R42).
- **Counted once.** What a tool opens on home has a row for each find, by the last word of its flag (`home/toolFinds:tern-stack`), built or planned; one whose prize is an acorn or a vista is in
  `PRIZE_HAS_ROW` and counts its beat only. A Hollow's `:stage2` line goes when its data has the second stage. `tools/vendored-three.mjs` lets a Node tool import the game's modules.

## 13. Viewmodel (`js/view/viewmodel.js`, module `wp2-viewmodel`) — detail: [WP2](wp/WP2.md)

Pip's hands and swords in FP are drawn in their own pass after the world: an own `scene` and `camera` (vertical FOV
`TUNE.vm.fov` 54°, widened on narrow screens by `vmFovFor(aspect)`, near 0.01, far 5) at the eye with the main camera's
orientation, drawn in `afterRender` after `clearDepth()` with `autoClear` and shadow updates off. It always uses the full
canvas size (dynamic resolution only scales the main pass).

- Rig (`js/vm/rig.js`): each arm is one skinned mesh and one ink hull (2 draw calls) with a fist, an open paw and a potion
  paw; procedural steel and shiny swords, each blade one closed surface from base to point (`toon.bladeGeometry`,
  colours from `models.swordCol`, shared with the world sword).
- Rest pose: solved per aspect from NDC targets (`TUNE.vm.restHand`, `restTip`, portrait variants blended in over aspect
  1.2 → 0.9); no blade pixel in the screen's centre box at any tested aspect. With touch controls up the rest moves until
  the paw clears every thumb button.
- Swings follow the simulation: the blade passes the sweep bearing (A/B) or chop pitch (C) of `combat.sweepAt / chopAt`
  at render time (`attackT` interpolated by alpha), so it crosses the crosshair in the frame the hit test does. On
  `EV.HIT` / `EV.CLINK` it shows the contact pose (`contactT`) through the hit-stop, then kicks back. After the sweep the
  A/B grip never sinks below `recFloor`, and every recovery ends exactly on the rest pose. A ribbon trail (`VmTrail`)
  follows the outer blade.
- Keyed poses, by priority: dizzy > item > seed placing > chest > dialogue (blade lowered under the dialogue box) > boss
  intro > dash / sprint > rest; potion drinking on `EV.POTION`; a bought item is held up after the shop closes. Hidden in
  TP, during shots, menus and the shop.
- The left fist holds a tool (S-057): `setLeftItem(item)` once, then `leftUp` true / false each frame. A code-built tool is
  baked into the arm's buffers (hand `item`), so it costs the arm's two calls and none of its own; an Object3D (a GLB) rides
  the hand bone. It shows at the lower left at rest, running and on guard; `leftBounds(aspect)` → its NDC bounds.
- Motion layers (× `headBob`, off under motion comfort): look sway, stride bob, strafe roll, breathing, jump lag, landing
  and hurt springs (sub-stepped, frame-rate independent).
- Lighting: hemisphere and sun copied from the sky (shaded under canopies), at night the nearest lamp and Pip's glow
  (`sky.pipLight`, 1.6 m over his feet) moved out to `TUNE.vm.glowDist`; the hands at 21:00 stay ≥ 30 % darker than at
  noon (smoke suite).
- FP boots (`js/vm/boots.js`): two boots in the main scene, faded in when the look pitch goes below −35°.

Interface: `vm.present(item, hold)` ('potion' | 'heart' | 'sword' | 'seed' or a build), `vm.info()`,
`vm.frameCheck(aspect)`, `vm.swords / scene / camera`. `G.debug.vm()` → `{ visible, mode, state, kind, swingId, tip, grip, item, hand, calls, tris,
cpuMs, fov, … }`; `G.debug.vm.pose(name)`, `vm.check(aspect)`, `vm.present(item, hold)`, `vm.relayout()`, `vm.T`.

## 14. Assets, rendering, atmosphere and audio

**14.1 Assets** (`js/assets.js`, `G.assets === Assets`) — detail: [WP8](wp/WP8.md). Manifest sections: `sprites` (DOM
images), `textures`, `billboards` (sky cards, grass and flower cards, effect cards), `models` (GLB), `ui`. An entry is
`'path'` or `{ src, lo?, atlas? (or json), loAtlas?, deferred?, eager?, wrap?, srgb?, mips?, avg?, height? }`; adding keys
needs no code change.

- Every key may be missing; a file that 404s or fails to decode is treated as absent (`Assets.missing`, `Assets.failed`,
  one `console.info` under `?debug=1`), never an error. Everything has a procedural fallback.
- HD / lo policy: `Assets.hdOk` = quality not low, no coarse pointer and `maxTextureSize ≥ 2048`; `Assets.lowRes` =
  quality low or a coarse pointer. `_hd` and `deferred` keys load after the title (`loadDeferred()`). Raising the
  quality fetches the full files; lowering it swaps resident `_hd` textures to their `lo` files. One slot per key;
  `texture.userData.lo` marks the small file. Anisotropy follows `TUNE.atmo.aniso` (16, GPU-capped; 4 on low / phones).
- `.ktx2` files (the 7 splat layers, the cliff, the cobble and realm ground tiles, both `src` and `lo`; encoded offline by
  `tools/encode-ktx2.mjs`: UASTC + Zstandard, sRGB, their own full mip chain, rows flipped) load through three's
  `KTX2Loader` (vendored with its basis transcoder under `vendor/three/examples/jsm/`, a relative transcoder path, two
  workers) as a `THREE.CompressedTexture` in the GPU's best format (BC7 / ASTC / ETC2), else RGBA8 (software WebGL).
  `userData.ktx2`; the entry's `avg` (linear RGB mean) is `userData.avg`, which the near grass reads in place of a
  `<canvas>` readback.
- `Assets.tex(key, ...fallbackKeys, opts) → texture` (never null: HD, key, base key, fallbacks, `opts.make()`, a 4×4
  colour). Consumers call it again from an `Assets.onTex(fn(key, texture, section)) → off` listener to pick up later
  arrivals; a replaced texture is not disposed (its owner may still hold it until its swap).
- `Assets.url / entry / has`, `textures / billboards / gltf / modelInfo / images / atlas`, `deferredAt`, `arrivals`;
  `makeModel(key, opts) → { group, materials, height, wrap } | null`, `hasModel(key)`, `loadAll(renderer, onProgress)`.
- `?noassets=<csv>` hides sections (`textures`, `billboards`, `models`, `sprites`, `ui`), `hd`, `all`, or single keys.
- Realm assets (S-029): an entry tagged `realm: '<realmId>'` (its file under `assets/realms/<realmId>/`, the realm's PWA
  bundle) is skipped by `loadAll` and `loadDeferred` (a quality raise included) until `Assets.loadRealm(id)` loads the
  realm's tagged textures and billboards (with the HD / lo policy and `onTex` announcements) and models →
  `{ loaded, failed }`, never rejecting. `Assets.unloadRealm(id)` disposes them, drops them from the cache and clears
  their failures (the next visit tries again). `Assets.realms` holds the loaded realm ids.
- Fallbacks and the manifest audit (S-029b): `js/realms/fallbacks.js` (pure) names each manifest key's fallback as
  `FALLBACKS['<section>.<key>']` = `F-home:<key>` | `F-flat:<hex>` | `F-canvas:<recipe>` | `F-mesh` | `F-glyph:<chars>` |
  `F-none` (art-audio.md §2.4), commented `models` slots included. `tests/assets.test.js` fails on a missing file, a file
  under `assets/` nothing references (unless in its `UNREFERENCED_OK`), a realm tag that does not match the file's
  folder, a file over its art-audio.md §4.1 limit (shipped ones in its `LEGACY` list may not grow), or a key without a
  `FALLBACKS` row. A new manifest key needs its row in the same change.

**14.2 Rendering core and performance** — detail: [WP7](wp/WP7.md).

- Materials (`toon.js`): `toonMat(o)` (toon ramp; options `nearFade` (default on: fragments nearer than 0.32 m dither out,
  gone at 0.10 m; `false` for the viewmodel; `[a, b]` a band of its own, which `userData.nearFade` moves), `instFade: [a, b]` (instances shrink by camera distance), `lod` + `lodBand`
  (Bayer crossfade between full model and proxy), `cut` (canopy cutaway), `glowLum: [lo, hi]` (only what is light in the map
  glows, a uniform), `lightMin` (m, a uniform: no point light lights it as from nearer; the item Pip holds over his head,
  `TUNE.vm.heldLight`, or his night light beside it burns it out to white)); `outlineMat(o)` (inverted-hull ink in pixels
  at 1080p, never thinner near the eye than the world-space width, capped at 8 px, faded per kind's far band; options
  `px, w, far, lodBand, lod, instFade, cut`); `sharedOutline(kind)`, `radialProfile`, `setHullProfile` (an instanced hull is
  not drawn while the eye is inside its model + 0.45 m), shared uniforms `U` (`uRes, uPxK, uPassK, uCutK, uCutBand,
  uOccC, uOccR, uTime, uPip …`).
- Scenery (`scatter.js`): one instanced layer per prop type, packed on the CPU per frame by view cone and distance class
  (`Scenery.cull(view, force)`). Deco (grass, flowers, pebbles, shells) shrinks away over 25–35 m, glowing deco over
  50–60 m, small props over 80–90 m; boulders, buildings, bridges and the Great Tree are never culled. Trees and heavy
  props have generated proxies (`perf/lod.js`) with their own ink hull, crossfaded over 38–48 m. Full models cast their
  own shadow within 20 m, proxies beyond and behind the view (`LAYER_SHADOW`). Stable prop ids: `p._inst = { L, k }`;
  `scenery.hide(p) / show(p)`. A chest is one mesh and one line while its lid rests, shut or open (`ch.still`), and box and lid only while it moves (`stillChest`, S-087).
- Canopy cutaway: a scatter tree whose axis is within its canopy radius + 1.2 m of the camera (ground plane) is dithered
  out above its canopy base, back in full 0.8 m further out; the trunk and the shadow stay. `U.uCutK` turns it on as the
  camera leaves the eye (0.2–1.2 m), so it is off in FP and ramps in through the V blend. Only trees beside or behind
  the camera: one whose axis is at Pip's depth along the view or past it keeps its crown (`U.uCutFwd` = view forward
  and Pip's depth, set by `wp7-perf`), and so does a crown whose base is ≥ 1.9 m over the camera (palms).
- Near grass (`perf/grass.js`): crossed cards in 5 m tiles within 20 m of the camera, density from the ground splat, tinted
  to the ground, cut by the sword's swing volume, regrowing out of view; off on quality low; the grass-tuft mesh is the
  fallback without the card texture.
- Generic object culler: any `Object3D` with `userData.cull = { dist, fade }` is hidden beyond `dist` (`Infinity` =
  never), shrinking over the last `fade` metres; objects whose bounds reach > 6 m from their origin are measured by
  their nearest point and only hidden. Direct children of `scenery.root` without a tag are classified by size. The culler
  never writes the owner's `visible` flag, and the warm-up's forced draw (`drawSet`, `userData.warm`) puts back the owner's own value, also of an object
  the culler is hiding then. World-space meshes built at the world origin (edge stones, waymarkers, signs,
  window cards, bunting) are tagged `Infinity` and culled by `wp9-world`'s own `spanCull` instead.
- Ink past its fade (S-087, `cullInk`): the line of a single mesh fades to nothing over its material's `far` band (characters 70-85 m, big things 90-130 m, props 40-55 m), and past it the whole draw was thrown away pixel by pixel. While the nearest
  point of its hull lies deeper than the band's end + 1 m the mesh waits on layer 29, which no camera but the warm-up's has: the picture is the same to the last bit (`wp7`). It finds new lines with the object scan (every 2 s, and with a new world), and asks
  nothing of an owner; one that sets the layer meanwhile gets it back. Instanced hulls fade by each instance's distance and are their owners' to cull.
- Fewer, larger pieces (S-087), for what stands still or stands far off:
  - **Ground**: four terrain chunks (a 2 × 2 square of 90 m) have a `block`, one mesh with the vertices of their coarse lists. While none of them is at LOD 0 it is drawn in their place (`js/terrain.js` `blockOf`, `updateLod`): the same triangles, or the finer of the
    two coarse lists where they differ. 21-27 draws become 9-14 in the village. A dungeon has none: its floor is made of the chunks.
  - **Buildings**: the five cottages and the shop are one shape in world coordinates (`buildBuildings`, group `buildings`), two draws for twelve. One that is to change or go away by itself has to come out of it.
  - **Somebody far off** (`js/still.js`): past `TUNE.actors.still` (30 m from the camera; near again within 27) a villager built in parts, and a finch at her stall, is his `still`: his parts at rest merged by material, two or three draws for eight to fourteen. It turns, sways, hops and is
    tinted as he is; his arms and his look wait. In a scene pose or a talk he is always himself. `stillOf(rig, key)` makes one for any rig (null where it saves nothing: the villagers that are one model), `stillFor(still, rig, d²)` picks. Whoever adds a part to a rig later adds it before `stillOf`.
- Lights: point and spot lights are visible only at night (`sky.night ≥ 0.02`, with hysteresis) unless they carry
  `userData.alwaysOn`; both light sets are compiled at boot. The whole pool also stays on while `sky.lightHeld` (S-057):
  `sky.reserveLight(id)` lends one of the four lamp lights (the farthest slot; the lamps share the rest),
  `releaseLight(id)` gives it back. Never show one light alone: a third light count compiles every lit program again.
- Warm-up (`perf.warmup(renderer, scene, camera, between)`, called by `main.js`): every mesh, shadow-depth variant and
  telegraph is drawn once per light set before the title, so play compiles no new programs; the warm enemies, bosses and
  telegraphs are torn down through their owners' `remove()` inside `perf.keepPrograms(fn)`. A material created lazily
  later (first used in play) compiles at first sight: add one to the warm-up list in `main.js`.
- Resolution: the canvas DPR cap per quality (`dprFor`: auto 1.5, low 1.0, high 2.0). Dynamic resolution 0.70–1.0 scales
  only the main pass from the GPU timer (p75 of 30 timed frames: > 11.5 ms → −0.05; four windows < 8.5 ms → +0.05; ≥ 0.5 s
  apart); off with `dynRes: false`, under the manual clock and while `G.debug.perf` samples. Without the timer extension
  (Firefox, Safari) the samples are frame intervals, which only show whether the display's pace holds: a window with
  more than a quarter of its frames late → −0.05; four windows on time → +0.05 as a probe, and a step down within 128
  decisions of a step up doubles the on-time windows the next one needs (up to 128); a step up that no decision has
  judged when play pauses is taken back. The pace is 60 fps, or the display's own if slower (a 50 Hz display, a 30 fps
  power-saver cap), measured on the title screen, which draws no 3D (not when the page is embedded in a frame); a pace
  that gets slower during play is not measured again, one that gets faster moves back towards 60 fps. The decisions
  and their known limits are in `js/perf/dynres.js`. A lost WebGL context drops
  the timer's queries and pauses it; on restore the timer fetches its extension again and the scale starts over at 1. Shaders that use
  `gl_FragCoord` must take the pass size from `U.uRes`. Quality low: DPR 1.0, no near grass, 1024² shadow map, lo
  textures, no terrain near detail or cliff layer.
- Particles (`fx.js`): the painted `fx_atlas` (cells in `SHAPE`), near-faded under 0.35–0.9 m and size-capped; `FX` keeps
  every function's signature; `Halos` for lamp glows.

**14.3 Atmosphere, terrain and water** (`sky.js`, `terrain.js`, `atmo.js` module `wp8-atmo`, `ambient.js`) — detail:
[WP8](wp/WP8.md).

- Camera far plane 300 m. The sky lives in the main scene at depth 1: a gradient dome drawn after the opaque world, then
  one sprite draw for the painted sun, moon, clouds, horizon isles and sky isle; stars only on a darkened sky. One more
  quad in that draw is Mote's light (S-011b): additive, on the sky-isle card right after it (atlas key `mote_light`,
  always a canvas gradient), placed by the `uMote` uniform each frame (`Sky.updateMote`); on one night in
  three (`sky-home.js moteLightOn`), fading over 2 s, crossing the card in ≈ 22 s and back after a 60 s pause. Not added
  without the painted sky isle.
- The horizon (S-064, `sky-home.js SKY_HOME`): the six isles are cards at fixed bearings (R 760 m), Pinewhistle 330°,
  Archwater 112.5°, Duskwick 157.5°, Threemills 247.5°, Kettle Isle 67.5° and Saltglass Flats 202.5°. Each has window
  points `[u, v, size]` measured on its painting, each a quad of its own in the same draw (`KIND.window`, additive, atlas key
  `horizon_window`, tint `uWinCol`). `SkySprites.setHome(S, night, winT)` runs every frame from `Sky.update` and writes the
  cards' haze and the windows' alpha into the buffers only when one changed: haze 0.95 while `fogUntil` fails (e and f until
  `act2done`), else 0.5; the windows shine over night 0.35-0.65 while `lit` holds (a-d before `wennaAwake`, then with their own
  `beacon:<land>`; e and f with their `stone:<id>`). A scene drives an isle's light with `sky.setWin(cardKey, 0..1 | null)`
  (`sky.winT`: never saved, empty again on every session and world). `SKY_TABLES` (S-091) has a table a realm: Duskwick's shows home (`horizon_home`) at 337.5°, Archwater 45° and Threemills 292.5°, the two with home's windows and
  conditions; `Sky.onWorld` hands it to `SkySprites.setTable`, which lays the quads out again over the same atlas. A realm without a table shows home's cards with every window dark. To add a land's sky, write its row. To add or
  nudge a window, edit its row; a new card also needs its manifest key and fallback row. The atlas must stay within 2048 × 1024 (`horizon_home` is packed 368 px wide for that).
- Fog: `sky.js` replaces three.js's fog chunks at import: radial distance, coloured by the dome in the fragment's own
  direction (no seam at the horizon), per region near / far and tint (`TUNE.atmo.fog`), closer at dusk, night and in
  arenas, full before 270 m. The Great Tree and every `W.landmarks` entry are capped (0.30 / 0.45) so they read across the
  island. A custom `ShaderMaterial` with `fog: true` must include `<fog_pars_vertex>` and `<fog_vertex>` (they declare
  `vFogDir`); `fogCap(obj, cap)` caps one object's own materials.
- Terrain (`buildTerrain`, program `terrainSplat9`): top-3 splat of grass, forest, meadow, sand, snow, dirt and rock;
  HD layers after the title; a near-detail layer (4–10 m); rock and snow projected from the side on steep faces; a
  stratified cliff layer on faces ≥ ≈ 50°; cobbles on the plaza; a boot-generated grain texture within 2.2–4.2 m
  (`grainTexture`, no asset needed). `watchTerrainTextures(mat)` swaps late arrivals. The 7 splat slots are one
  `sampler2DArray` (`tLayers`, slice i = `HOME_LAYERS[i]`; `LayerArray`): a `CompressedArrayTexture` of the slots' own
  KTX2 levels when every slot is a compressed texture of one format (as large as the smallest slot, so staggered HD
  arrivals keep one coherent 512² array until every slot is 1024²; a slot change within that layout rewrites only its
  slice), else an RGBA8 `DataArrayTexture` (`?noassets`, the solid fallbacks, a `.png` / `.webp` in a slot: every land's own
  ground, S-085), which rewrites one slice too when the size stays. The
  material's `tGrass … tRock` uniforms stay as bookkeeping (each slot's texture) and are not bound to the shader.
- Water (`buildWater`): Fresnel to the sky, sun and moon glints, shore foam, wading ripples (from `EV.STEP` / `EV.LAND`),
  far sea faded into the dome. `wp8-atmo.afterCamera` sets its light every frame.
- Shadows: one 2048² map (1024² on low), box half-size 24 m centred 14 m ahead of the eye along `view.shadowFocus()`,
  texel-snapped; the sun light never drops below 23°.
- Day and night: `CFG.dayLength` 480 s per day, new games start at 9.6 h. Night brings the moon (low, 17°–32°), stars,
  lamp pools, Pip's light (1.6 m over his feet), fireflies.
- Ambient (`game.ambPoint`, `updateAmbient`): region particles spawned in a volume 10 m ahead of the eye (radius 14 m,
  never within 1.5 m), gulls over the shores, morning light shafts under woods crowns.

**14.4 Audio** (`js/audio.js`, `js/audio-bus.js`) — detail: [WP5](wp/WP5.md). `core.js` wraps every call: `sfx(name,
opts)`, `music(track)`, `musicLayer(n)`, `audioInit()`, `toggleMute()`, `isMuted()`; `?noaudio=1` makes them no-ops. `G.audio.sfx(name,
{ x, y, z, vol, rate, pan, dur, bus, at })`: a world point gives pan, distance gain (ref 2.5 m, silent by 45 m) and a
low-pass behind the listener. Also `play, listener, place, emitter (≤ 6 live), ambience, heartbeat, duck, claim, defer,
config, setVolumes, render (offline), info, layer, echo, ahead`. `ahead(s)` (S-081) schedules the running track's next s seconds (≤ 6) at once, before the page is busy. `echo([s, dB])` (S-059) plays every sound and the ambience, never the
music, once more through one delay; `echo(null)` ends it. Music layers (S-010, art-audio `#music-format`): a track may add a
`counter` melody, an `arp2` line and `layers { part: minLevel }` (+ `startLayer`, default 9); `G.audio.layer(n)` sets the
level 0-9, taken at the next bar; `render(null, null, { track, layer, sec })` plays a track offline from its first bar (S-085, tests).
`game.updateMusic()` sets it to the Starseeds placed (3 after the bloom), in a land with `lit` (9a.2) to 0 or 1, so the
village theme gains comp, harp arpeggio, then flute counter and sparkle; module `act1` refreshes it on the Place beat.
Realm music (S-028): a realm's tracks are not in `js/audio.js`; `REALMS[id].tracks` registers them at load with
`G.audio.addTrack(name, def)`, which validates (every `melody` / `counter` bar sums to `sp`, chord qualities `'' m 7
maj7 m7 dim sus`, voices in `V`, perc letters in `PERC`, `from` a known track), resolves a variant (`from` copies a
track, then `drop`, `add`, `voices` and the top-level overrides), compiles and stores it, or returns `false` with a
`console.warn` (never throws); `transpose` moves every pitch at compile, the bass never under MIDI 36.
`G.audio.check(name)` runs the validator on a stored track (`tests/audio.test.js`, the `realm` suite), `track()` names
the playing track. `G.audio.addAmbience(name, bed)` adds a bed (`wind`, `waves`, `ev`, plus `drone`, `tones` and
`dim` multipliers applied while `ambience(id, { dim: true })`). `game.updateMusic()` plays the region's `music`, else
`W.palette.music`, else `village`; the bloomed village's `ending` theme is home only. Before any of these comes Wenna's track `wenna`
while `game.wennaTalks` (S-065, §15b). `V` holds the lands' voices
(marimba, windflute, fiddle, accordion, cello, musicbox, choir, brass), `PERC` adds `w a p d c e`, and the SFX bank the
lands' ambience one-shots (`ambMoth` … `ambWaterfall`), all from `art-audio.md` §12.2 and §13.1.
`audio-bus.js` plays sounds from events (steps per surface, jump, land, the
three swings, hits, clink, kills, hurt, dizzy, dash, pickups, potion, item-get fanfare, chests, view switch, lock on /
off, every telegraph, shockwave rumble, boss intro, region ambience beds (§9a.7 says which), music ducking in dialogue (0.45; Wenna's box 0.5, -6 dB) and the shop) and
claims the old direct-call names for that frame so nothing plays twice. The low-health heartbeat follows the HUD's beat
(`TUNE.hud.beat` 0.9 s, soft at hp 2, full at hp ≤ 1). Volumes come from `musicVol / sfxVol / ambVol`; mute keeps its
own key.

**14.5 Assets and the service worker: the offline / installable build** (`js/pwa.js`, `manifest.webmanifest`,
`tools/build-pages.mjs`, `tools/sw-template.js`; tests `tests/pwa.test.js`, `tests/pwa.mjs`, `tests/assets.test.js`;
bible `art-audio.md#bundles`). Only `_site/` has a service worker.

- **Core and bundles** (S-029a, S-029b). The game's files are split in two, and a realm's art travels as its bundle:

  | | What | Cached | In memory | Limit (decimal MB) |
  |---|---|---|---|---|
  | core | every site file not under `assets/realms/` (code, home's art, the UI) but for the row below | at install (`PRECACHE`) | from boot (`Assets.loadAll`, `loadDeferred`) | 40.0 MB; over the charter's 30.0 (`CORE_BUDGET`) the build warns |
  | not in the first download (S-087) | files of manifest entries tagged `precache: false`, and the chunks only `js/debug/` imports | never: the browser fetches one if it is asked for | - | - |
  | bundle `<realmId>` | the files of `assets/realms/<realmId>/`, its manifest keys tagged `realm: '<realmId>'` | when the game first sees a portal to the realm (`EV.PORTAL_SEEN`) or enters it, or the Bestiary opens on a creature of it that Pip has met (S-089), through `requestBundle(id)` (`BUNDLES`) | from entry (`Assets.loadRealm(id)` under the loading card, 9a.4 step 5) until a third realm enters (`Assets.unloadRealm`, `keepAssets`) | 2.5 MB, 4.0 MB with a `.glb` |

  **`precache: false`** is for art no player's page asks for: a spare behind other art that ships (the eight first tiles, which load only when an `_hd` key's `lo` fails; the two older title paintings) or
  art no code shows yet (three of Mote's faces: S-128 takes their tags off, and `tests/assets.test.js` fails until it does). The debug chunks are found in bun's metafile (`debugOnly`): what only a dynamic
  import of a `js/debug/` module leads to. A `?debug=1` page can run the in-page tests online only. Art that belongs to a realm goes into its bundle instead.
  The build fails when a file is in neither list or in two, or a list is over its limit, and prints core's MB and each
  bundle's KB. Every key may be missing at run time: `Assets.tex` and the model loaders fall back, and
  `js/realms/fallbacks.js` names each key's fallback (§14.1). `tests/assets.test.js` (part of `bun test`) checks every
  manifest key against its file, its §4.1 size and dimension limits (`LEGACY` rows only for shipped files that may not
  grow), its realm tag against its folder, and its `FALLBACKS` row.
- **To add a realm's art**: put the files in `assets/realms/<realmId>/`, add the manifest keys with `realm: '<realmId>'`
  and a `FALLBACKS` row each, then `bun test tests/assets.test.js`, `node tools/build-pages.mjs` (the bundle's size) and
  `bun run test:pwa` (it replays the sandbox's bundle offline).

- `manifest.webmanifest` (linked from `index.html`): name, short name, `start_url` / `scope` / `id` `./` (so it works
  under `/game/`), `display: fullscreen`, `background_color` `--cream`, `theme_color` `--green`, icons 192 and 512 plus
  a maskable 512 (`assets/ui/app-icon-*.png`, drawn by `tools/make-app-icons.mjs` as a vector redraw of
  `assets/ui/icon.png`).
- `assets/manifest.js` ships without its comments (40 KB → 15).
- The build adds `<meta name="starseed-sw" content="sw.js">` to `_site/index.html` and writes `_site/sw.js`: `VERSION`
  (a hash of every listed file's SRI hash), `PRECACHE` (core: `[relative URL, sha256 integrity]` for every site file not under
  `assets/realms/` and not left out on purpose) and `BUNDLES` (S-029: `{ realmId: [[url, integrity], …] }`, the files of each
  `assets/realms/<realmId>/`), then the template. `checkPwa(site, precache, bundles)` fails the build on a missing or
  invalid manifest member, a missing 192 / 512 / maskable icon, a root-absolute or missing path, a site file in neither
  core nor a bundle (nor left out on purpose) or in two lists, a core over 40.0 MB, or a bundle over 2.5 MB (4.0 MB with a `.glb`); decimal MB
  (`art-audio.md#bundles`). The build prints core MB and each bundle's KB.
- `sw.js` install: precache into `starseed-isle <scope> <VERSION>` (`cachePrefix(scope)`: deployments under two paths of
  one origin never delete each other's caches). A file with the same integrity in an older version's cache
  is copied from it; the rest are fetched (HTTP cache, then `cache: 'reload'`) with `integrity`, so a stale copy fails
  the install instead of landing in the cache. `sw-precache-index.json`, written last, marks the cache complete; bundle
  files an older cache holds with the same integrity are then copied forward. Then `skipWaiting`. Message
  `{ cache: realmId }` (`requestBundle(id)` in `js/pwa.js`, posted to the controlling worker with a reply port; a no-op
  with none): that bundle's files are fetched and checked like core into this version's cache, the index is rewritten
  to list them, and `{ cached: id, ok }` comes back. Activate: copy forward any bundle file an older cache gained since
  the install, delete this scope's other caches and `clients.claim()`. Fetch: same-origin GETs in
  the scope (no `Range`), cache-first by path with the query string ignored and `…/` served as `…/index.html`; a miss
  goes to the network. A deploy is therefore served from the next load after the one that found it. A page still open
  from the old version keeps working, because the new cache is complete before it takes over; it gets the new
  version's files from then on, and all its JS modules loaded at boot.
- `registerServiceWorker(ready)` (called by `main.js`): with the marker it registers `sw.js` once the title is up and
  the deferred textures have arrived (≤ 10 s); without it (the repo, `bun run start`, the smoke test) it does nothing,
  so `sw.js` is never requested. `?nosw=1`, or a page a worker controls without the marker, removes this scope's
  registration and its caches at once, even if the boot then fails. An update under way at that moment still
  activates after `unregister()` (its install is waited for, then `skipWaiting`), and its activate handler opens its
  cache again, so the caches are deleted a second time once that version (installing, waiting or already activating)
  is activated or redundant. Errors are swallowed.
- Kill switch, if a bad worker ships: revert the registration (so pages stop registering), and ship this file as the
  site's `sw.js` (add it to `SITE_FILES`). Browsers check `sw.js` on every navigation, so each player's next load
  installs it, and it deletes the caches, unregisters itself and reloads open pages from the network:

  ```js
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (e) => e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith(`starseed-isle ${self.registration.scope} `)) await caches.delete(k);
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url);
  })()));
  ```

## 15. HUD and UI (`js/ui.js`, `js/hud/*.js`, module `wp6-hud`) — detail: [WP6](wp/WP6.md)

`ui.frame(game, dt)` is the per-frame HUD, called by `game.render` once `game.target` is set: crosshair states, the
prompt, hearts and counters, the pickup feed, floaters, markers, compass, objective line, minimap (desktop only),
vignette and low-health beat, flash, boss bar, coach marks, key chips. It writes only transforms, opacity and short text,
each only on change; its CPU time is kept in `ui.frameMs` (budget p95 ≤ 0.3 ms).

| Part | Contract |
|---|---|
| projector (`hud/projector.js`) | `project(v, out)` → the `worldToScreen` record plus camera-space `vx vy vz`, from a cached viewport (refreshed by `ui.layout`); behind the eye `edgeAngle` is the real direction. `ui.project(pos, camera, out)` |
| prompt | `ui.setPrompt(pos, label, camera, mode)`: `[key] Verb · Name`. FP: the pill under the crosshair. TP: above the target's head, never on Pip |
| key tokens (`hud/keys.js`) | `fmtKeys(text, { html, device })` turns `{move} {look} {attack} {jump} {dash} {sprint} {interact} {potion} {view} {shoulder} {lock} {map} {tool} {journal} {pause} {zoom}` (aliases `{roll} {lockon} {use} {swing} {hop} {camera}`) into the device's glyphs; a control the device lacks becomes empty (`hasKeys`). Every on-screen text is formatted at display time |
| hints | `EV.HINT { id, text, life }` → `ui.hint`: queued (≤ 4), one at a time in the coach slot, the same id not again within 60 s; in a boss fight only hints queued in it show (the others wait for its end); `entities.js hint(id, text, life?)` asks for each id once a page, `hintReset(id)` lets it come again at once (a puzzle not solved yet), `hintDone(id)` takes it off the screen and out of the queue; a phone in FP docks the pill at the top mid-fight |
| feedback (`hud/feedback.js`) | crosshair ring on a target, coral petals with an enemy in reach, hit ticks and kill star; damage petals toward the source of `EV.HURT`; threat chevrons for `EV.TELEGRAPH` sources off the screen (behind the eye or past 0.95 of the half-width) and a "look up" caret; enemy heart pips (locked, aimed, in an opening, last hit; ≤ 3), with a gold "Now!" over one whose `opening` is true (a group's: its member's); the lock reticle (an edge reticle with an arrow when off screen); speed lines from `view.speedFx` |
| navigation (`hud/nav.js`) | `objective(W, S, pl)`, `navMarkers(W, S, out, obj)`, `Compass`, `Minimap` (heading-up or north-up), `MapCard` (a click places `S.waypoint`; under the markers the land's painted map, `map_<realm>`, when it has one: §9a.7; S-080: on a found bench it chooses it: `sel`, `onSelect`, `onTravel`). Markers come from `W.landmarks`, `W.arenas`, `W.shop`, `W.pedestal` (while a seed is carried the altar is the objective); while the straight line to the next arena crosses the river, the objective is that arena's bridge (`via-<id>`: its near mouth, then its far mouth) |
| notices (`hud/notify.js`) | `Feed` (pickup feed), `Notices` (region card and boss lower-third, never together), `Coach` (first-run coach marks: look 45°, walk 4 m, then swing, hop or roll; all three count from the start, done steps are skipped), `KeyHints`, `hudMem` (`starseed-isle-hud-v1`) |
| journal (`hud/journal.js`, S-037a; `hud/journal-items.js`, S-037b) | Hoot's Field Notes: `Journal` (the frame: tab strip, list and detail pages, Hoot's margin note `hoot.margin.<tab>.<act>`, key hints; the `ui_journal_cover` painting as the card's background once loaded, else the CSS spread), `registerTab({ id, order, label, icon, glyph, render, select, pick?, input? })` (a tab whose `render` gives null is hidden; `TAB_ORDER`; `icon` an `icons_journal` cell with `glyph` as its fallback; `pick` runs on a click or `{ok}` on a row), the Quests tab (`quests.js journalQuests`: Main, Side with errands, Activities, Done; Track sets the `track` flag; Show on map → `ui.setWaypoint`), the Items tab (`items.js journalItems`: Tools as 10 slots, Key items, Consumables, Upgrades, Keepsakes worn; picking an owned equippable tool → `items.equip` and the HUD slot). `ui.openJournal(tab, from)` with `from` `'play'\|'pause'\|'map'`; closing returns there. The Lore tab (`hud/journal-lore.js`, S-038a) and Ask the Tree (S-038b): §15f |
| menus (`hud/menus.js`) | `Nav`, `MenuList`, `SettingsCard` (tabs View / Controls / Sound / Comfort from `SCHEMA` + `META`; the device's group first; keyboard + mouse rows hidden on a touch-only screen), `ControlsCard`, `kbmRowsHidden()` |
| boss UI | `ui.showBossCard(name, title, on, delay)` (a lower-third; in TP it moves to the right when Pip stands in the left half; the boss intro shows it on its own clock, which holds under the pause), `ui.bossBar(boss)` (under the compass; enraged border; "Now!" while `boss.opening`) |
| other | `ui.layout()` (`lay`: `'desk'\|'land'\|'port'`, scale unit `u`), `fitTop`, `toast`, `selfFloater`, `floater`, `collected`, `say`, `showBanner`, `openPause` (Resume, Settings, Controls, Map, Field Notes, Chat log, Save & Quit), `openLockPause`, `openSettings`, `openControls`, `openMap(pos, yaw, S, tab)` (its header's strip Map · Field Notes, from `chartKnown` on World · This land · Field Notes; `setMapTab('world' \| 'land' \| 'journal')`: `{tabPrev}` / `{tabNext}`, Q / E between the two maps, a click or a tap; `mapBar`: the chosen bench and Travel, §9a.9), `setWaypoint(x, z)`, `openJournal`, `openLetter(kind, n, { onClose })` (§15h), `openLog`, `openChart(S, realm)` (S-068b, §9.6), `openBoard` (Hoot's Board, S-076), `setVeil`, `setCrosshair`, `setFade`, `setDizzy`, `beatPhase()`; `ui.menu` ∈ `'pause'\|'settings'\|'controls'\|'map'\|'log'\|'journal'\|'chart'\|'letter'\|'board'\|'bench'\|'ending'` |

A missing sprite hides itself, except the hearts, which switch to drawn SVG hearts.

**Hearts and petals** (S-072). `topFit` (pure) gives the top row's fit: seven hearts to a row (`HEART_COLS`), four on a window too
narrow for that beside the compass (601–900 px); `ui.fitTop` sets `--hcols`. The size is `--hw` on `#tl`: 36 px × `u`, 18 px on
phones (16 on a portrait one under 372 px, 14 under 350; under 359 px the counters stand below the top row's buttons). The petal ring `#petalring` has six petals, the first `petalsHeld(S)` of them pink, and hides at 0; it stands one place
right of the last heart (`ringAt(n, cols)` → `--rx`, `--ry`) and the fit counts it as a heart. On a sideways phone the compass and the
boss bar narrow too, to clear the hearts, the ring and the counters, and with touch controls the top row of small buttons (room is kept for
Lock, which only a fight brings: `right`). There the objective line wraps within `ow`, between the counters and the lower row of buttons. `ui.bumpPetals()` pops it, as `bumpHearts()` does the hearts.
`hud.audit()` holds the ring against each heart, not their block, whose last row it stands in.

## 15a. Text tables (`js/text/index.js`, `js/text/tokens.js`, `js/text/en/*.js`) — bible: `docs/roadmap/bible/systems.md#dialogue`

Every player-facing string added since M05 lives in a text table by id and is read through `t(id, vars)` (S-032a).
The module is pure (no Three.js, DOM or storage), so `bun test` covers it (`tests/text.test.js`).

- **Tables.** `js/text/en/<name>.js`: a first line `// text ids: <prefix>.*, ...` naming the prefixes it holds, then
  `export default { 'id': 'text', ... }`. The core tables `home`, `ui`, `quests`, `items` and `lore` load with the
  game; `loadText(short)` imports `js/text/en/<short>.js` and adds it (a realm's table, loaded with the realm).
  `addText(table)` merges a table into the one map; the same id with different text throws.
- **Ids** match `TEXT_ID` (a lowercase first segment, then 1-6 dot-separated segments). The first segment is one of
  `TEXT_PREFIXES`: a realm short (`REALM_SHORTS`: `home`, `cc`, `pw`, ... `mg`; a realm's lines are
  `<short>.<npc>.<topic>.<n>`), `qt` (quest titles and steps), `ht` (hints), `qj` (journal entries), `ui`, `dg` (what is
  said in a dungeon: `dg.<its short>.*`, and the lines all share), `hoot` (margin notes), `lore`, `side`, `item`, `best` (bestiary), `mote` (what Mote
  leaves behind, S-090b).
- **Variables** (`TEXT_VARS`: `n`, `total`, `left`, `lit`, `title`, `name`, `gems`, `boss`): `t(id, vars)` fills each
  `{name}` that `vars` has as its own key. **Key tokens** (`KEY_TOKENS`: `{interact}`, `{tool}`, `{journal}`,
  `{tabPrev}` ...) stay in the text for `fmtKeys` (§15) to turn into the device's glyph at display time. A new
  rebindable action appends its token to `KEY_TOKENS` in the same PR. Any other `{x}` fails the lint.
- **Missing id**: `t()` returns the id itself and never throws; under `?debug=1` it warns once per id. `has(id)` and
  `allText()` (a copy of the map, for the lint) read it.
- **The Pages regex rule.** `tools/build-pages.mjs` finds imports with a regular expression over every `js/**/*.js`,
  strings and comments included, so no text in `js/text/**` may put a quote mark right after the word `from` or
  `import` (content lint rule 7d). A line that needs one goes in backticks (see `ui.lore.inst.1`).

## 15b. Dialogue (`js/dialogue.js`, `js/content/dialogue/<realm>.js`) — bible: `docs/roadmap/bible/systems.md#dialogue`

An NPC whose def (`NPCS` in `js/data.js`) has `talk: '<realm short>'` speaks from dialogue entries; `talkTo`
(`js/interact.js`) picks them and falls back to the def's `lines(S)` only when no main entry holds
(`G.debug.dialogue.fallbacks()` counts those Talks). All six villagers talk from `js/content/dialogue/home.js` since
S-033b, and so do Nell (S-068a; a row of `FOLK`, §10.6), Puddle (S-077) and Wickhaven's moths (S-088, `js/content/dialogue/duskwick.js`). An NPC with `portrait` shows that painted face (`js/hud/portraits.js`: the manifest's `ui` key, or a
disc with the initial) where a sprite would be, in third person or from afar as theirs do. Pure; unit-tested in `tests/dialogue.test.js` and `tests/dialogue-port.test.js`.

- **Entry shape**: `{ id, npc, when, lines, vars, frame, set, once, prepend, append, priority, port, idle }`. `when` is a
  `js/cond.js` condition (null holds). `lines` are text ids, one box each; a line may be `{ t, when }` with its own
  condition. `idle: true` makes `lines` a list of sets, and the set shown is the game day (`dayIndex`, one per
  `CFG.dayLength` s of play) mod their count, never random. `vars` names `VARS` providers. `frame` is one of `FRAMES`
  (`default`, `wenna`, `mote`, `memory`, `letter`, `sign`). `set` holds effects applied after the last box. `once`
  shows it once, then the flag `seen:<id>` blocks it. `errand: false` (S-068b): a Talk with this main entry leaves its speaker's errand as it is (Ribbit's call to the beach is not about his parade).
  `prompt: { verb, name }` (S-077; name a text id): what Use says it does while this is the entry he would speak: `Give · Lily pad`.
- **Wenna** (S-065) is no NPC: Use at the pedestal with `flag:wennaAwake` and no Starseed carried is `talkWenna()`
  (`js/interact.js`). `WENNA_STAGES` (`js/content/wenna.js`) are in story order and the current stage is the last whose `when`
  holds: append a stage for new lines, texts `home.wenna.w<n>`. `wennaPick(S, last)` gives the first line without
  `seen:wenna.w<n>`, else `lines[wennaLine % n]`, or the next one when that is the line she said last. After the last box a Talk
  applies `inc:wennaLine` and `set:seen:wenna.w<n>` and saves. The night line's key is the running clock's day
  (`js/sky-home.js` `dayIndex`), kept at runtime only.
  - Any box with `frame: 'wenna'` (`ui.say`, a scene's `say`) wears `.frame-wenna` with a drawn gold leaf for the portrait
    (`js/hud/icons.js` `leafHtml`). Module `wenna` lights `#wenna-glow` round the screen while one is open and sets
    `game.wennaTalks`; a scene she has spoken in keeps her track to its end. `ui.loadWennaArt()` loads the two paintings as Pip
    first comes near, she first speaks or, once she is awake, the journal opens. A scene step `say: 'wenna'` takes its name
    plate from `wennaName(S, scene.named)`: "The Great Tree" until `wennaAwake`, or until the scene sets `named` (I.6's `label`, S-066).
  - The look: `wennaFace` says whether it may go up to her face from where Pip stands (within `WENNA_LOOK.cone` of the
    pedestal's front, and no longer a turn than that; not with Motion comfort or `dialogueLookAt` off). `talkWenna` lends it
    with `faceTo`'s `give` and takes it back while that assist still runs.
  - The hum: `HUM` in `js/wenna-mod.js`. Its light is `game.humGlow` (0..0.3), read by `animateSeeds` (the seeds) and
    `buildSockets` (an empty socket's star glows brighter, one behind a seed swells to the socket's rim).
- **Priority bands** (`PRI`): `SCENE` 100, `MAIN` 80, `COUNT` 60, `SIDE` 40, `MEMORY` 30, `PLACE` 20, `IDLE` 10. An
  entry's `priority` sits inside its band; `pick(npcId, S, ctx)` takes the highest-priority main entry that holds (ties:
  table order).
- **`prepend` / `append`**: entries shown before / after the main entry's lines (count beats such as Shellby's myth
  instalments, memory lines): at most one of each, the highest-priority one with at least one line that holds. One
  whose lines all fail says nothing and is not used up.
- **`port: true`** marks an entry ported word for word from a `lines(S)` function (S-033); `ctx.only = 'port'` picks
  among those alone, and `tests/dialogue-port.test.js` replays both over every fixture.
- **`VARS`**: named providers `(S) → value` (`seedsLeft`, `seedsPlaced`, `paradeLit`, `paradeTotal`, `shellsFound`,
  `shellsTotal`), each filling the text variable `VAR_TOKENS[name]`. Quest steps use the same providers.
- **After the Talk**: `afterTalk(picked, S)` runs the `set` of each picked entry that showed a line and sets
  `seen:<id>` for a `once` one; it returns `cond.apply`'s events, so a `give:` of a beat item plays its item-get
  (`itemBeats`, §15d). `introLines(def)` gives an NPC's opening pages (`def.intro`).
- **The village, beat by beat** (S-068a, `reactions(beat, when)` in `js/content/dialogue/home.js`; `story.md#act-II-reactions`): one line for each of the six at
  priority 50, over their everyday lines, from a story beat until the next. What Shellby, Miso and Digby still
  point at (`POINTS`, the same rows as in their everyday lines) comes after it. Ribbit's parade and Clover's shells start and end with a Talk, so
  until such an errand is done its own lines are still said: there the beat's line is a `once` prepend. The next beat is one more call and six texts.
  `atStep(quest, step)` (`js/content/quests/home.js`) writes a `quest:<id>>=<n>` condition by the step's name.
- **Adding lines**: write the text in the realm's table, the entries in `js/content/dialogue/<realm>.js` (registered
  with `addDialogue` at import), new flags in `js/content/flags.js`; the content lint's rule 7f checks the entries.

## 15c. Scenes (`js/scenes.js`, `js/cutscenes.js` `SceneMixin`, `js/content/scenes/<realm>.js`) — bible: `docs/roadmap/bible/systems.md#scenes`, `story.md#scene-format`

`js/scenes.js` is the pure runner (step order, flags, skip; `tests/scenes.test.js`); `SceneMixin` in `js/cutscenes.js`
is the runtime (camera presets, dialogue boxes, poses, fades, events, input lock). The Catchers' three handovers
(`handover-woods`, `-shores`, `-peaks`) are the shipped scripts (S-034); `js/content/scenes/duskwick.js` holds chapter 8's
three: `ch8-granny` (S-091), `ch8-lampround` (S-091b) and the Lamp Thief's glimpse, `ch8-thief` (S-090).

- **Scene**: `{ id, realm, title, start, when, cast, skippable, replay, steps, after, endFace, eye?, seen? }`. `start`
  (`START_RE`): `auto`, `call`, `talk:<npc>`, `event:<EV name>` or `enter:<anchor>` (`enter:w:<anchor>`: Pip steps within the scene's `r` m of it, 2 unless it says, on its floor; S-067: `enter:<realm>`, he is in it, just arrived or Continuing there, and `enter:room:<id>`, he is in that room of its dungeon; `walkIns()`, `sceneEntered`, asked every step). `cast` maps actor ids to anchors.
  **`chest`** (S-067, with `start: 'event:CHEST_OPEN'` and `whole: true`): the id of the chest whose gift the scene gives. `openChest` asks `chestScene(c)` as the lid's beat ends and starts it at once, whatever
  is about (nothing hurts Pip in a scene); `S.chests[id]` is set after the scene's opening save and gets into the stored save only with its end, so a quit in the middle leaves the chest shut. The chest's own reward is not given then.
  Without a scene (played, or its `when` fails, as for a tester before `wennaAwake`) the chest gives what the data says. Should something else have the stage, the lid falls shut again.
  `after` holds effects applied when the scene ends. `seen` is an optional condition that also counts the scene as seen
  (the handovers' `handover:<id>` from saves before S-034).
- **Walk-ins** (S-090): `enter:w:<anchor>` starts a scene of the loaded realm as Pip stands within its `r` (2 m) of the anchor and
  1.2 m of its floor, once (like an auto scene) and only while he is there: it is asked every step (`walkIns()`,
  `game.sceneEntered(def)`) and never queued. A replay of one puts him on the anchor itself, wherever he is (`replaySpot`). The other `enter:` forms the steps name have no runtime yet.
- **The seven step kinds** (`STEP_KINDS`): `shot` (a preset of `SHOT_PRESETS`: `two`, `over`, `look`, `wide`, `front` (S-061a: a thing by itself, 7 m before it), `crane`,
  `orbit`, `pov`, `hold`), `say`, `wait`, `flag`, `emit`, `fade` (`out`, `white`, `in`) and `pose`. Any step may carry
  `go: true` (start it and go on without waiting). A `flag` value `'next'` numbers by prefix (`calm:woods` → 1 + the
  `calm:*` already set). Anchors match `ANCHOR_RE` (`pip`, `npc:<id>`, `boss:<id>`, `w:<anchor>` with `w:landmark:<its id, or its model's name>`,
  `w:dungeon.ents.<id>` (a thing of the dungeon's, its foot), `tile:<col>,<row>[,<m over its floor>]` (S-067: a place on a dungeon's or a house's map),
  `xyz:x,y,z`, `sky:isle_a` ... `sky:isle_f` and `sky:skyIsle`: 200 m from the camera toward that painted card, `Sky.cardAt`).
  `w:site:<name>` is a named spot of the land, `W.sites[<name>]` `{ x, z, y }`; `xyz:+x,+y,+z` counts from the actor that moves (S-090).
  A `look` at an `actor:` follows it, overhead if need be, with the hand lowered; `fov` (degrees across) brings it nearer on that step
  (not with motion comfort), and at the scene's end the eyes come down to `endFace` over `SC.endLook` s. **A clean first frame** (playtest of M12): `ui.sceneUp(true, filmed(def))` in `startScene` hides the coach, the key hints, the tool slot, the crosshair, the banner and the feed's old lines at once
  (`#ui.scene-on`; no transition), and in a scene that is `filmed` (staged, or with a shot `from` a `w:` or `xyz:` place) the whole play HUD (`#ui.in-scene`); `Feed.keep` holds the old lines with the time they have left, `Notices.park` a region's banner, which `Notices.frame` shows again when play is calm, as it does one asked for during the scene; the viewmodel's mode `scene` has both hands out of the picture from the first frame, and `startScene` asks for the touch mode itself, so the stick and the touch buttons are not in it either. The view key does nothing while a scene runs (`game.frame`).
- **Events**: everything else a scene does is an `emit`. `SCENE_EVENT_NAMES` lists the names the runtime handles
  (`SCENE_EVENTS`: `item`, `fx.dizzyStars`, `music`, `toast`, `spawn`, `despawn`, `face`, `quest`, `open`, S-066's below, and any `sfx.<id>`);
  the lint checks every emit against it, and the `story` suite checks each has a handler. `item` and `quest`
  (`PERSIST_EVENTS`), and any emit marked `persist`, change the save.
- **`calm`**: `canStart(def, S, ctx)` needs the scene's `when` and `ctx.calm`: no fight (a won one winding down is over),
  no boss intro, no dialogue, shop or menu, Pip grounded and in control, no enemy alive within `SC.calmR` (24 m) and `SC.calmY` (8 m up or down: the ones at a tower's foot do not count; in a town, one that stands
  outside it, cannot come in and is not attacking does not count, S-066, nor does one of a dungeon wave's while Pip is in another room than its own, S-067), no fade. A scene with **`shoo: true`** (S-068b, `ch7-jetty`) is held up only by an enemy that is
  attacking just then: it begins with a fade out, and in that dark `sceneShoo` sends every critter home (a replay only leaves them out of the picture). `playScene(id)` queues a scene (at most 2 waiting) until it can start.
- **Skip**: `{interact}` held `SC.skipHold` (0.8 s; a ring fills) or `G.debug.scene.skip()`. The touch buttons are hidden in a scene, so there a finger
  held still anywhere does it (S-066, `input.fingerHeld()`; one already down as the scene starts does not count), and the ring's label says "Hold to
  skip" for the first `SC.tip` s and after a tap with no line up. `SceneRun.skipRest(S)`
  applies every unrun `flag` step and then `after`; the runtime also plays any unrun `emit: 'item'`, so a skipped
  scene leaves the save of a watched one. The last item-get stays on the screen until it is read (S-067: its box may be all that says how the thing is used); an item that `after`
  gives as well is given there, once the scene is over. While an item-get of the scene's is up a hold does not count: it is read, not held away.
- **Replay**: `replayScene(id)` (the journal's Lore tab, §15f) runs with `flag` steps, `after` and save-changing emits
  dropped, puts Pip back where he stood with his view, and saves nothing; a save made meanwhile (the page hidden or closed) holds that spot and look (`game.saveData`). `replayable(def)` is `replay: true` and not on
  `NO_REPLAY`. A `look` out of Pip's eye is taken from the scene's `eye` (an anchor, S-067) when he is in another room than what it looks at, and the journal has him back at once. `EV.SCENE_END { id, skipped, replay }` then `EV.CUTSCENE_END { type: 'scene', id }` end every run; a
  watched or skipped one (not a replay) also sets `scene:<id>` and saves. A scene replays only in its own realm (`game.sceneHere(def)`; elsewhere
  the Lore tab names the land).
- **Whole** (S-066, `whole(def)`): a scene with `start: 'auto'`, one that starts where Pip steps (`enter:`, S-068b), or one that says `whole: true` (S-067) is all or nothing. `startScene` saves once before it, `game.save` does nothing while
  it runs (`cutscene.whole`: Save & Quit, `beforeunload`, a hidden tab), and its end saves. One that is cut off never happened: its `when` still
  holds and it starts again. Whatever a scene sets outside the save must go in `clearSceneParts(c)`, which every end runs (watched,
  skipped, `dropScenes` on a new session or a realm swap). A skip also runs its unrun `warp`s, because Pip is saved where he stands.
- **Its hour** (S-066, a scene's field `hour`): from dawn until that evening hour the scene is drawn at it (`game.sceneTod`, set in the first black
  frame; the sky, the lights, the sun shafts, the Cairn crystal's pulse and the gates' night cues read `game.shownHour`, and so should whatever else is drawn
  by the time of day), and `S.tod` moves there at its end. A replay only draws it. What acts goes by the clock (`S.tod`): conditions, the Lantern raising itself.
- **Staged scenes** (S-066, `staged(def)`: a `warp` puts Pip in his place, as I.6 and the Mayor's speech do; no handover does): played without the play HUD
  (`#ui.in-scene`; what the scene itself says in the feed shows), and a replay takes their shots from where he stands then, as the first time. Every scene is replayed only in its own
  realm (`sceneHere`; the Lore tab says where).
- **The free camera** (S-066, `sceneFly`, numbers in `FLY`): a `crane`, `orbit` or `look` at a `sky:` card, and a `look` or `wide` with `from`. A crane rises over the
  Great Tree to `FLY.lookout` round the crown, an orbit turns clockwise where it stands, a look takes the short way, a wide from its own place cuts there
  and eases the last metre in, and one at an `actor:` with `follow: true` goes with it for as long as it is the picture (`aimAtActor`: `FLY.under` degrees under the middle, and out at the top past `FLY.top`; too much for a narrow close-up, so without the field the actor is in the middle and the shot stands still). Its field of view is its own (narrow on the isles; `FLY.tall` on a portrait screen). `poseSceneMove` poses it per drawn
  frame. With Motion comfort every turn is a cut. A camera that far from Pip comes back behind a blink (`sceneCutBack`).
- **S-066's events**: `warp { who: 'pip', at, face }`; `label { who: 'wenna' }` (her name plate from here on: a scene that has one goes by it alone, so a
  replay reads the same); `sky.windowsOn / windowsOut { isle: <land> | 'near4' }` (`Sky.setWin`, out over 0.8 s, handed back at the end);
  `sky.streak { from, to, bright }` (`from`: an isle's card, or an `actor:`, S-090, whose light leaves `STREAK.near` times as big) and `fx.skyGlint { at }` (`js/scene-fx.js`); `spawn { model: 'boat_far' }` (a painted card, on the water) and
  `actor.path { actor, to, s }`; `fx.rootDoorOpen` and `light { id: 'rootDoor', on }` (`game.rootDoorSet`, `js/world-mod.js`: while a scene has the door in
  hand the Great Tree's own triangles are cut out of the hollow behind it, `carveRoots`; the cut is worked out once, in the scene's first black frame,
  `rootDoorSet({ ready: true })`, and kept with the door). Any shot at `w:rootDoor` shows the door. Hidden, it is shut at once, and the Tree has its roots back.
- **A wide shot of Wenna** (`TALL`) stands back until Pip's feet are above the dialogue box as the lines to come will make it (`ui.dlgShare(lines)`).
- **S-068b's events**: `warp { who: <a villager of the cast>, at, face }` puts him there, still until a pose, and `despawn { actor: <him> }` sends him back at once (`sceneGoesBack`: to his
  place as it is now, after a replay to where he stood; every end does it too); `spawn` with a look record's id (`duck`) makes one of the folk (`js/npcs.js`, so `pose` works on it), with a guardian's model
  its body at the anchor's own height, `scale` times its size; both take `face`. while that body is up the guardian himself is not in his arena. `jetty.none`, `jetty.old` and `jetty.build` show Nell's Jetty as it was
  before she came home (I.6, watched again), before the speech, and as it is. A shot with `dur: 0` is a cut.
- **S-067's events** (chapter 7 under the roots, `js/content/scenes/under_roots.js`): `fx.sparkDown` and `fx.rootGlow` let Wenna's light run along the dungeon's `spark_root` (1.2 s) and `spiral_root` (2.5 s;
  `game.rootLight(piece, s)`, §9b.8); `shelves.show { on }` empties the Keepsake Hollow's shelves for the picture, then lets each keepsake found grow into its niche (`game.keepsakes`, §9b.9); `toast { t, tIf: [[cond, id]] }` says the first
  that holds instead. `clearSceneParts` takes the light and the hand on the shelves back. In-page: `js/debug/tests/wenna-roots.js`; pure: `tests/chapter7.test.js`.
- **The Lamp Round** (S-091b): the set piece before `ch8-granny`, a `before` of the quest's step `meet` (§15e). `js/realms/duskwick/stories.js` `LAMPS` has the eight stilt lamps; `placeIsleStories` (`js/realms/isle-finds.js`, stream `seed * 73 + 7`, which it does not draw from) makes each a `W.storyMarks` row
  `{ id: 'duskwick:lamp-<n>', kind: 'lamp', n, x, y, z, post? }` with its solid and a `kindle` interactable (`lamp: <id>`), and the Long House's door a `door`. The first is the jetty's own lamp (`post`: a `W.beacons` id). `Scenery.buildKit` draws them as `kit_jetty_lamp`, one instanced type. Module **`stiltLamps`** (`js/lamps-mod.js`) does the rest from the
  save alone: `cc.lamp<n>`, `cc.lamps`, `cc.lampRound`. *What is seen*: glass and glow are module `kit`'s, driven through `Beacon.drive` `{ lit, glow, swell, warm }`; the light on the planks is one mesh for all eight (`lamp pools`: squares of deck only, so none hangs over the water); real light comes from the sky's pool of four, by `W.lamps` records with
  a `color`, `reach`, `decay` and `out` of their own and `bare: true` (no halo of `js/game.js`). They burn at `LAMP.low` by day and up from 17:24 on, one by one (`burnAt`). *Who wakes*: the Wicklings follow the condition `awake(id)`, told with `npc.setDrowsy`; in the picture `npc.wake(wait)` and `npc.spread(wait)`. A moth just woken is in `waiting` until `sees(n)` (in the picture, 32 m at most, nothing big before her) or `EYES.limit` s; `watch` / `look` / `letGo` turn the look to the flame, on to her and back, with `view.faceTo(…, { give })`, and `drawIn` (a pose mod) narrows the field of view for her. The open door has two colliders (`W._longDoor`: the leaf, and the corner behind it, which only stops Pip). *Flick* flies (`npc.flight = { x, y, z, face }`: no body, no
  wandering) `LEAD.ahead` m before Pip toward `W.lampNext`, the nearest cold lamp, which the quest points at too (`{ anchor: 'lampNext' }`), and calls to him by a Talk that starts itself (`call`; not while a cold lamp is his target). Beside the lamp she is nearer to the crosshair than it is: `findTarget` gives a `kindle` he looks at before an NPC with a `flight`. *The scene* `ch8-lampround` starts by itself with the eighth. Its events `lamps.pulse`, `moths.open` and `longhouse.open` are the module's; a `crane` with `from` and `to` goes from one place to another;
  `clearAir: [from, to]` opens the land's fog while the camera is that high. Until it has played Granny Wick is at `duskwick:spot-wick-inside` (`PLACES`). *Older saves*: `settle(S)` lights the town of a save past `meet`. `G.debug.duskwick`: `lightAll()` (real Uses), `unlightAll()`, `lamps()`. In-page: `js/debug/tests/duskwick-lamps.js`; pure: `tests/lamp-round.test.js`.
- **`ch8-granny`** (S-091, `js/content/scenes/duskwick.js`): a scene in place of a Talk. `start: 'talk:<npc>'`: `game.talkTo` asks `talkScene(npcId)` (not played yet, `when` holds, whatever is about) and starts it at once (`startNow`, a chest's scene too), so
  no `TALK_START` or `TALK_END` comes with it. `whole: true`: cut off, she has it still to say. Its two item-gets (`emit item`, and `give:` in `after`) follow each other out of the beat queue, each once, watched or skipped. The page marks itself found (an item's `collect`), and `tools/realm-stats.mjs` counts what a
  scene hands over among the land's logs. In-page: `js/debug/tests/duskwick-ch8.js`; pure: `tests/chapter8.test.js`.
- **`ch7-jetty`** (S-068b, story.md#ch7): the speech. Its marks are `W.jetty.stage`; the villagers are the real ones, put there and sent back in the dark.
- **I.6** (`i6-wenna-wakes`) is story.md's block step for step (`tests/story-home.test.js` compares them). It waits for `bloomDusk` (module `story-home`).
  `npc:mote`) puts a `Starkin` at the anchor in `state` (`cloaked`, `open`, `bright`: `STATES`), looking at Pip. `face`: what he looks at instead. With `out` an anchor he hovers there, upright, his pool of light left at `at` (the glimpse: `w:site:towerPerch`, seen from `w:site:towerView`; both from `TOWER.glimpse`, `js/realms/props/duskwick-tower.js`). With `out` a number he hovers beside the anchor, at least that
  many metres from it, leaning over: from below, a ledge hides who stands on it. `hoverSpot` (`js/scene-spot.js`, pure) finds the place: toward Pip and just past the
  decks' edge, or, where a deck or a wall is between them or in the way of his flight (an `actor.path` to `xyz:+0,+n,+0`), the best one round the ledge from which all of it is
  open. It asks every deck by itself at its own height (`W.bridgeAt` gives only the first at a place), and may give him a `slant`: straight up, he drifts away from Pip.
  `pose … anim: 'startle'`; `actor.path { actor, to, dur | s }` flies him along a line, in `dur` s and faster and faster, or at `s` m/s. In
  code: `setState`, `flicker(s)`, `cry(s)`, `fly(to, o)`, `faceTo(x, z)`, `remove()`. He is in no list of enemies, bosses or villagers and has no
  collider, so no sword, lock, prompt or push finds him (`hittable` and `lockable` are false: charter A5). He is unlit and brings no
  light: `fx_mote_glow` behind him and on the ground stand for it. (A GLB in `npc_mote` gets neither the unlit material nor the flicker, and its node `face` is away while he is cloaked: S-094.) A realm whose scenes bring one has him drawn once in the swap's warm-up.
  `moteTinkle` plays from him every 0.6 s within 20 m, higher the nearer. `sky.streak` from an `actor:` is S-066's painted one, from where he is (its handler and `actor.path`'s are S-066's, above; both ask for a Starkin first).
- **Mote's traces** (S-090b, module `mote-traces`; story.md#motes-traces): a land adds one row `{ id: '<land>:mote-trace', x, z }` to `W.storyMarks` in its `placeIsleStories`, the middle of the scorched
  spiral (0.8 m round), and is done. `dressTrace` (`js/realms/dress.js`) sets the lamp on its outermost turn where the ground is levellest, and a `solid` with `body: false` that only keeps grass off the scorch.
  `scorch: false` is the lamp alone at the record's own `x, y, z, rot` (a door's handle, a socket's rim). One that comes with the story and not with the land: `game.moteTraces.place(record)`, `remove(id)`.
  The note in the jar is `noteFor(S, traceId)` of `js/content/mote-notes.js`: a row of `MOTE_NOTES`, or of `HOLLOW_NOTES` (a Deep Hollow's note, S-093b: its own flag `trace:hollow:<land>`, prompt `Read · Note`, land), with a `trace` belongs to that one lamp; the rows with a `when` go round the isles in order, by the beacons lit:
  the first that is unread, or whose turn it still is; none left: the empty jar. `Read · A note` sets `seen:mote-note-<n>` and saves as the box opens; closed, the feed names the Field Notes (`journal:mote-note-<n>`).
  The jar is one mesh, its glass in the vertex colours' alpha and last in the draw, with no ink (a hull behind glass is a black jar); the scorch one more, laid on the ground. While a note waits the lip glints every 2.5 s within
  12 m. Where lamp and scorch both answer, the lamp does, unless the look is 4° nearer to the scorch (`TUNE.combat.lampDeg`). Another note: a row, its texts in `js/text/en/mote.js` and its lines in `tests/mote-notes.test.js`.

## 15d. Items and tools (`js/items.js`, `js/tool-run.js` `ToolMixin`) — bible: `docs/roadmap/bible/systems.md#items-tools`

- **Registry**: `ITEMS` (id → `{ id, kind, name, desc, stat, icon, stack, beat, tool, view, key, show }`; `name` /
  `desc` / `stat` are `item.<id>.*` text ids). `addItems(list)` registers more and fills `ITEM_IDS` in
  `js/content/registry.js` for the lint. Pure; unit-tested in `tests/items.test.js`.
- **Kinds** (`KINDS`): `tool`, `key`, `delivery`, `consumable`, `upgrade`, `furnishing`, `trim`, `view`. A `view` item
  mirrors a v6 field (`S.potions`, `S.swordLevel`, a carried `S.seeds[id]`) and is never stored in `S.items`; its `show`
  condition decides whether it is listed (the Starseeds only while carried).
- **Store**: `give` / `take` / `has` / `count` / `owned` over the v8 container `S.items` (`{ id: count 1-999 }`); the
  stack cap applies when read or given, never by rewriting the save. Only `consumable` and `delivery` items can be
  taken (tone rule 7). `js/cond.js` `give:` / `take:` call these; a `give:` of a new item whose `beat` is on returns
  `{ ev: 'ITEM_BEAT', id }`.
- **`TOOL_ORDER`**: the ten tools in systems' table order (`lantern`, `glider`, `tide_bell`, `hook`, `sunglass`,
  `mitts`, `starsong`, `sling`, `gloves`, `cloudstep`); a tool's number is its index + 1. `EQUIPPABLE` holds the seven
  the `tool` action uses.
- **`equip`**: the equipped tool is the rewritable choice flag `equip` = its number (0 or absent = none). `equip(S, id)`
  / `equipped(S)`; the first equippable tool given is equipped at once, and the journal's Items tab equips any owned one.
  The tool ring arrives with the second equippable tool (S-122).
- **The `tool` action** (§11; T, pad D-pad ↑, touch Tool): `useTool()` uses the context tool (`game.toolTarget.needs`,
  owned) else the equipped one, runs its handler's `use` and emits `EV.TOOL { id }`; no tool, or a tool with no handler,
  does nothing. A context gate (`game.toolTarget.gate`, S-048 module `gates`: a closed gate with a `toolVerb` within 3 m
  whose need holds) is opened instead (`game.openGate`), with `EV.TOOL { id, gate }`.
- **Abilities and gates** (S-048, §9c): a tool's first `give` sets its ability (`js/abilities.js`, `S.abilities[id] = true`;
  `cond.apply` also returns `{ ev: 'ability', id }`); gate types (`js/gates.js` `GATES`) read their need as a condition
  (`ability:<id>`), and `js/progress-graph.js` checks a content graph for soft-locks (`bun test
  tests/progress-graph.test.js`, which also solves the shipped home content). `registerTool(id, { use, hold?, release? })` adds a handler (`TOOL_USE`; the Lantern's is below);
  `toolFrame` runs `hold` while the button stays down and `release` once.
- **The Glowbud Lantern** (S-057, module `lantern`, `js/tools/lantern.js`): `game.lantern` `{ raised, auto, pulse, on, r }`.
  The tool press toggles `raised`; `autoRaise` raises it when the dark begins and lowers it when it ends (`darkHere`: a dark
  dungeon room, `game.darkRoom`; a land's dark zone, `js/dark.js`; a `cavern` realm; `tod:night`), only while it is the equipped tool, and a press in between
  wins. `on` (raised, or `pulse` s left of a Kindle) is what everything asks. Nothing of it is saved.
  Its light is a reserved pool light 1.1 m over his left hand (`LANTERN`: colour, power, decay, reach 6 m, 9 m with item `bright_wick`) and the light source
  `lantern`. `lightK` scales the power by how dark it is: full in interiors, caverns and at night, `LANTERN.day` (0.12) of it
  by day, so it never washes out the sun and Pip's shadow; the reach for `game.litAt` is the same at any hour. The model
  (`models.js lanternBuilt`, slot `tool_lantern` with a node `bulb`) is a child of Pip's root in third
  person, on his belt or held out, and the viewmodel's left item in first person.
  **Kindle**: `game.kindle(o)` on an interactable `{ kind: 'kindle', name, no, tall: [from, to, radius], fx: { x, y, z },
  light() }`: `light()` marks and saves and returns true when it was dark. A brazier or beacon needs only such a record.
- **Item-get**: `itemGetFor(id)` is the shipped item-get beat for any registered item (`ITEM_MODELS`, else a gift box;
  lines `item.get.<id>.1/.2`); `itemBeats(evs)` plays the `ITEM_BEAT`s a `cond.apply` returned, and each heart petal
  (`petalGet`, §10.9), one at a time (scenes, Talks, quest rewards), never while Pip is dizzy: an item-get would end the state
  that wakes him at the Tree. `beatKey(ev)` names what an event's beat shows, or null.

## 15e. Quests (`js/quests.js`, module `quests` in `js/quests-mod.js`, `js/content/quests/<realm>.js`) — bible: `docs/roadmap/bible/systems.md#quests`

- **Shape**: `{ id, n, kind, realm, title, owner, start, doneWhen, steps: [{ id, text, obj, short, textIf, vars, target, done, on,
  hint: [nudgeId, answerId], hintIf }], reward, set, journal, adapter }`. `textIf: [[cond, { text, obj, short }]]` (S-066) puts other words in their place while its
  condition holds (`stepText`), as `hintIf: [[cond, [nudgeId, answerId]]]` does for the hint. Kinds (`KINDS`) `main`, `side`, `activity`, `errand`;
  `n` in its kind's `N_RANGE` (main 1-99, side 101-153, activities 201-212, errands 301-302). `obj` is the objective line
  (≤ 32 characters) and `short` the compass label (≤ 15). `target`: null, `{ npc }`, `{ spawn }`, `{ anchor }` (S-066: `W[anchor]`), `{ course }`
  (S-158a: its start in `W.courses`), `{ site }` (S-091: `W.sites`, its height with it: the line and the compass count the metres up a stair too), `{ ent }` (S-067: a thing on a dungeon's map), `[x, z]` or `{ realm }` alone (somewhere in it: no point), each with an optional `realm`. While that is another realm than Pip's,
  `stepPos` gives the way there: `wayTo(W, S, realm, pos)` (`js/realms/route.js`), the nearest open portal of this world toward it, through houses and dungeons one inside the other (home, the Nook, Under the Roots); an isle is
  reached by its jetty, once the *Dandelion* sails there (S-081). The objective line, the compass and the journal's `Show on map` all use it (the line and the compass's pill without a distance, `way: true` on `questMarker`: it would be the door's), and a main quest counts as in reach when there is one. `on` is an `EV` key name, or omitted for any event. `addQuests(list)` registers them and fills
  `QUEST_IDS`. Pure; unit-tested in `tests/quests.test.js`.
- **`before`** (S-091b): a step may carry `before: [{ id, until, text, obj, short, vars, target, hint, minutes }]`, what is to be done before it can be: a land's set piece. `stepNow(S, step, ctx)` is the first of them whose `until` does not hold, with the step's own `target` if it names none, else the step; the objective line, the compass, the journal's detail and Ask the Tree all show that.
  The step's `done` alone ends it, so a set piece added later moves no saved step number, and a save past the step never sees it. `minutes` goes to `tools/hours.mjs`; the lint holds an entry to a step's rules. The first is the Lamp Round (§15c).
- **Adapters**: `adapter: 'act1'` or `'errand:<id>'` makes a read-only quest derived from v6 fields: not started while
  `start` fails, else the number of leading steps whose `done` holds, `'done'` when all do. Adapters never write
  `S.quests`. Act I and the errands are adapters: `mq-act1` (n 1: `talk`, `seeds`, `bloom`, and `dusk` until `wennaAwake`, S-066), `errand-clover` (301) and
  `errand-ribbit` (302). `act-sledding` (206, S-158a) is a data quest with a step per tier. A data quest keeps its step in `S.quests[id]` (an integer, `'done'`, or absent = not started).
- **`advance(S, ev, ctx)`**: every started, not-done data quest moves on while its step's `on` matches `ev.type` (or is
  omitted) and its `done` holds, several steps at once if they all hold; past the last step it applies `reward`, then
  `set`, and is `'done'`. Never backwards, no fail state. A quest whose later steps ship later has `doneWhen` (S-066: `mq-ch7`, chapter 7, `flag:ch7`): stored
  `'done'` while that fails and a step's `done` does, it goes on at the first such step (`reopen`, on every session and before every `advance`). The `quests` module calls it on `TALK_END`, `ITEM_GET`,
  `KILL`, `CHEST_OPEN`, `BOSS_DEFEATED`, `COLLECT`, `SKETCH`, `SCENE_END`, `REALM` and `PUZZLE` (`ADVANCE_ON`)
  and emits `EV.QUEST { id, step, done }` per moved quest, with the feed line "✿ {title}" (main) or "✿
  Side story done: {title}" (side), the reward's item-get beats and a save. Data main quests whose `start` holds, and
  activities whose own `start` does (with the feed line "✿ New in the Field Notes: {title}"; not on an island without
  their place), start on each `EV.SAVE` and session start (`EV.QUEST { id, step: 0 }`). A **side story** (S-077, `ss-07`) starts by `game.quests.begin(id)`: the same feed line, and it is
  tracked when no active quest is. `gems:` in a finished quest's reward are counted out in the feed (`EV.COLLECT`).
- **Chapter banners** (S-067, `chapterDue`, `CHAPTER_T`): the first time a main quest with n ≥ 7 is active the region card says "Chapter {n}" and its title for 3 s of the game's time, once nothing else is going on (no scene or one waiting, no box,
  menu, fade, fight or other card, and no enemy near that has noticed him: `notices.threat`). `seen:banner.<questId>` is set when the time is up, so one cut short (a scene, a realm swap, a quit, an enemy near) comes again. `ui.showBanner(title, sub, { held: true })` keeps a card up until
  `notices.releaseBanner()`; a region's card that comes meanwhile waits for it.
- **Objective order**: `objective(S, realm, ctx)`: (1) the active main quest whose step's target is in `realm`, or can
  be reached from it (`ctx.reachable`); `mq-act1` answers `{ legacy: true }` up to the bloom, so the HUD keeps its shipped Act I rules;
  (2) the quest whose `n` is the `track` flag; (3) null: today's rules in `hud/nav.js`. `hudObjective` turns it into the
  objective line (`obj`, else `text`) and `questMarker` into the compass and minimap marker when the target resolves
  (`targetPos`).
- **`track`**: the `track` flag holds the tracked quest's `n` (0 = none); `tracked(S)` / `setTracked(S, n)`. The
  journal's Track button sets it.
- **Journal**: `journalQuests(S)` → `{ main, side, activities, done }` (errands sit in `side`); `doneSteps(q, step, k)`
  → the last `k` step defs behind `step`. `journal: '<prefix>'` names Hoot's two summaries, `<prefix>.open` and `.done`, shown under the step (S-077). `G.debug.quest` lists, sets and advances quests.
- **To add a chapter** (chapter 7 is the pattern; DESIGN §9b has the rules): (1) a main quest `mq-ch<n>` with `n` the chapter's number, which gives it its banner; `start` on what the chapter before it sets, `set: ['set:ch<n>']`, and
  `doneWhen: 'flag:ch<n>'` if it ships in parts (new steps after the shipped ones: `S.quests` holds the step's number; conditions elsewhere ask with `atStep(id, step)`). (2) Its scenes in `js/content/scenes/<realm>.js` (§15c); a step a scene completes
  has no `on`, because the event it comes with is over before the scene's flag is set. (3) People: a look record and a `FOLK` row (§10.6). (4) The chapters' order is the player's own: a step that he may have done before it was asked names no event (`on`) and holds at once (`mq-ch8`: the Tower's door before Granny Wick). A Talk that is a scene starts with `talk:<npc>` (§15c). (5) An act's last chapter: a row in `js/content/cards.js` and
  `ui.openEnding('<id>')`, in the release with what lies behind the card. (6) Its flags in `js/content/flags.js` and its chapter test (§18a). (7) Its steps and scenes in the playtime model (`BUILT_IN`, `WAYS`, `NO_ROW`
  in `tools/hours.mjs`, §12c), and whatever it pays or sells in the gem ledger (§12b).

## 15g. Activities: Sledding with Frostbun (`js/sled/`, S-158a) — bible: `docs/roadmap/bible/side-content.md#act-sledding`

- **Open** once `S.ending` is set: until then the group is hidden, the `sledpost` colliders are inactive and
  `game.sled.spots` (what `targeting.js` offers as kind `sled`) is empty. Opening also counts the tufts under the strip as
  cut (`sledCut`), drops them from `game.regrow`, asks the near grass again (`perf/grass.js ground`) and makes `game.surfaceAt` say `snow` there.
- **The ride** (`game.sled.run`, `{ phase: 'count' | 'ride' | 'out', t, r }`) lives in run coordinates: `r.s` metres down
  the line, `r.d` metres to its right (`ride.js advance`, one fixed step). Pip's state is `'sled'` (invulnerable, like a
  roll): `beforeStep` advances the ride and writes `player.ride = { x, z, yaw }`, `player.update` moves and collides him
  as always, and `afterStep` reads where that left him (`locate`). 0.3 s without half a metre's progress slides him back
  to the middle, 2 s sets him down there. A menu, a box or a fade holds the ride. It ends without paying when anything
  else changes Pip's state, on `onWorld`, `onSession` and `onTitle`, and with {interact} (not in the 3-2-1). Meanwhile `spawn.js` spawns
  nothing and `cutscenes.js` starts no scene. The world runs on under the fade before a ride, so its callback checks that
  Pip still has a heart (`awake()`).
- **Paying**: at the finish line `crossed()` writes `act.sled.best` and applies the new tiers (`cond.apply`) and saves;
  `tell()` shows them after the glide and counts them in `act.sled.told`; `afterStep` calls it again after a second of calm
  when some are still untold (the player quit in the glide).
- **Drawing**: two halves, each a strip, an `InstancedMesh` of eight flags and a post (its ink line within 8 m): at most 3
  draw calls a half and the ink line, 2 for the board. `show()` picks each frame what the camera faces and fades it in
  between 40 and 28 m (the strip by opacity, flags and posts by size). In first person the tray is held at 0.3 × its size
  and distance, so the ground never comes between it and the eye. Everything is compiled at the warm-up (`userData.warm`).

## 15f. Journal (`js/hud/journal.js`, `journal-items.js`, `journal-best.js`, `journal-lore.js`, `journal-completion.js`; `js/hints.js`, `js/bestiary.js`, `js/completion.js`) — bible: `docs/roadmap/bible/systems.md#journal`, `#hints`, `#completion`

Hoot's Field Notes (DESIGN §9.1). `ui.openJournal(tab, from)` opens it with `from` `'play'` (the `journal` action),
`'pause'` (Field Notes) or `'map'` (the map card's `{tabNext}`); closing returns there. `ui.menu` is `'journal'` while it
is open (`EV.MODAL { modal: 'journal' }`).

- **Tabs registry**: `registerTab({ id, order, label, icon, glyph, render(S, el, journal), select(row, el, S, journal),
  pick?(row, S, journal), input?(nav, journal), margin?(row, S) })`. `render` fills the list and returns its rows (`[]` shows the empty
  state) or null to hide the tab; `select` fills the detail, whose `button.btn`s are its focus stops; `pick` runs on a
  click or `{ok}` on a row; `input` sees the menu edges first; `margin` may give a row Hoot's own note in place of the tab's. `TAB_ORDER`: Quests 10, Items 20, Bestiary 30, Lore 40,
  Map 50, Completion 60. `icon` is an `icons_journal` atlas cell with `glyph` as its fallback (`?noassets`, a 404).
  Shipped: Quests (`journal.js`), Items (`journal-items.js`, over `items.js journalItems`: Tools as 10 slots, Key
  items, Consumables, Upgrades, Keepsakes: trims and, until the Nook shows them, furnishings marked `gift`), Bestiary (`journal-best.js`), Lore (`journal-lore.js`) and Completion (`journal-completion.js`).
  `Journal.fitTabs()` measures the strip, with its longest name open, when the card opens and on a resize: too wide for the title's line (an upright
  phone: for the card), it takes `.jtight` (only the open tab keeps its label), then `.jclose` (less room round the tabs), then `.jbare` (icons only), so a
  tab may be added without checking widths. `fitPage()` does the same for a detail after every `select`: when the text would run under Hoot's note, the note
  moves from the foot of the page to the end of the text; `journal.long` then says the page has to be scrolled and has no button: left / right scroll it.
  `cue(el)` runs after every `select`, `fitTabs` and scroll, for the list and the detail: whether the page goes on (`.more-dn`, `.more-up`, the chip `.jmore`) and how much of either
  end is left out so that no row or line of text is cut (`--dn`, `--up`, a CSS mask; `WHOLE` lists what counts beside the text). `leftOut(el, y)` says whether a height of the screen lies in such an end: a click or hover there does nothing.
  The detail's chip is in `.cfoot`: under the middle of the right page, and up to 640 px wide, where the hints run under both pages, in the row between them and Back.
  `reveal(i, j)` brings rows into view clear of the chip, `i` whole even where the headings over it must go (a phone held sideways):
  a tab calls it rather than `scrollIntoView`. A tab may say where it begins: `begin(journal)` (Completion: on the land Pip is in).
- **Bestiary** (S-046; creatures `#bestiary`): `js/bestiary.js` (pure; `tests/bestiary.test.js`) gives `entries()` (the
  `ENEMY` species in order, minus `realm: 'debug'`, then every boss def with a `bestiary: { card, lore, tip }` page (`from`, a story flag, on
  either entry: no page till it is set or Pip has met one: the Dimling, Sir Rollo), as
  `{ key, kind, name, card, lands, hoot, clover }`), `seen`, `count`, `markSeen` and `bump` (capped at 9999) over
  `S.bestiary = { <key>: n }` (key present = seen, n = poofed or calmed). Module `bestiary` (`bestiary-mod.js`) records:
  `EV.KILL` → bump the type (a swarm group kills once), `EV.BOSS_DEFEATED` → bump the boss (first and rematch wins),
  seen on `EV.LOCK`, `EV.BOSS_INTRO` and every 0.5 s for the nearest live enemy within 6 m; `G.debug.bestiary()`. The
  tab lists Creatures and Guardians under the counter "{n} of {total}" (entries poofed or calmed), "???" until seen;
  the detail shows the `card_<id>` painting in a cream-mat frame, sized after the page (`.jbcard`, container units of `.jdetail`: 72 to 256 px) so that the words are on it too (a silhouette while unseen; without the art
  a cream disc with the sprite), the name, land chips, Hoot's note (`best.<id>.hoot`), Clover's crayon (`.crayon`,
  `best.<id>.clover`, only after the first poof or calm) and the counts.
- **Friends** (S-090): under the guardians, whoever Pip has met who is neither (`js/content/friends.js`: `{ id, when, name, note, card, face,
  lands }`; the heading waits for the first), a painted face in the row, then the card, the land and Hoot's note; no counts, and none in the
  tab's. The effect `journal:<id>` tells of a new page in the feed and stores nothing: the page shows by its `when`.
- **Lore sections**: `registerLoreSection({ id, order, title, rows(S), detail(row, el, S, journal), margin?(row, S), pick?(row, S, journal) })`; a section with no
  rows is hidden, and the tab is hidden when every section is. Shipped: The Myth (10: the instalments heard, `inst:1-3`;
  `.3b` when that wording was heard; then, with Lamp Log 1, its eight lines on one page, S-091), Wenna said (15, S-065: a row per `seen:wenna.w<n>` in number order, the line in
  `.frame-wenna`), Keepsakes (20: the four `SECRETS`, then those of each land Pip has been to; an unfound one is "Keepsake {n} · ???"), Bottles and Lamp Logs (30, 40:
  §15h; each only once a letter of its kind is found or lies in a land he can be in, `openIds`: the Lamp Logs from `ch7` on, when he can sail to Duskwick), Notes signed M
  (45, S-090b: the ones read, Hoot's word on each in the margin; headed "Mote" from `moteNamed` on: `title` may be `(S) → id`), Hoot's
  Sketchbook (50, S-076: the sketches, then the pages of ten, twenty and thirty, with his note on each in the margin) and
  Scenes (90: every seen, replayable scene; **Watch again** → `watchAgain(id, journal)`: the journal closes silently,
  `game.replayScene(id)` plays it, and on its `SCENE_END` the journal reopens on that row; disabled unless
  `game.replayCalm()`, and in any realm but the scene's own (`game.sceneHere(def)`), where it says which that is. Played from another room or from afar a shot is taken
  from in front of whom it shows, a door from the main speaker's side, and the darkness is that of the room on the picture, `cutscene.stage`). Later steps add Memories, Mote's Letters and Dormy's Stories as sections.
- **Completion** (S-074; systems `#completion`). `js/realms/stats.js` holds `STATS = { <land>: { chests, chestGems, keepsakes,
  acorns, hollows, vistas, regions, benches, toolFinds, bottles, logs, petals } }`: the save ids, exactly as the game stores them, of everything
  in every realm that is not `debug`, hidden ones included; a dungeon's, a Hollow's and a house's go to the land up their
  `parent` chain, a variant's to its `variantOf` (`landOf`). **After any change that adds, renames or reorders a find run `node tools/realm-stats.mjs`**; `tests/stats.test.js`
  names the land and list that went stale. The tool reads `W.chests`, `W.thorns` and a dungeon's `c` chests (dungeons.md R9), `W.secrets`,
  `W.regions`, realm kind `hollow` and `PETALS`, and the lists later passes fill: `W.waystones` (`id`), `W.bottles` and `W.logs` (`key`),
  `W.acorns` and `W.vistas` (`id`, the save's whole key), `W.toolFinds` (`flag`). A new source of finds is a line in its `LISTS`.
  `completionV2(S, STATS, REALMS)` → `{ groups: [{ id, visited, rows, found, total, full }], game: { rows, … }, pct, done }`, a row
  `{ k, found, total, full }`. It counts only ids whose realm the save can get into (not `hidden`, or its `hiddenTill` holds, js/portals.js's rule), so a land needs nothing here
  to appear: its `hidden: false` and a fresh `stats.js` do it. Whole-game rows come from their own tables: `QUESTS` of kind `side` and `activity` (done is the
  last step, an activity's top tier), `HEARTS` without a `step`, `plushieRows()`, `rematch.keys()`, the Bestiary's `entries(S)` (a guardian in `S.bosses` is done there too), realms whose id is a Dream's key,
  `STORY_BEATS` (a beacon or a stone counts once the realm it is earned in is out). `pct` counts distinct things: a row's `count(…, key)` gives two rows the same key
  for one deed. The tab draws a row from `ICON[k]` and the texts `ui.comp.<k>` and `ui.comp.<k>.d`; folds live in a `WeakMap` by save object. The tracker's percentage and Ask the
  Tree's "nothing" line read the same function. `tests/lib/finished-save.js` `finishSave(S)` does everything there is, for the unit tests and the smoke test.
- **Hint sources** (`js/hints.js`, pure; `tests/hints.test.js`): `askHint(S, ctx)` → `{ voice, pre, text, id, level,
  target, source }`, level 1 the nudge and 2 the answer, from in order (1) the registered sources
  (`registerHintSource(fn)`, `fn(S, ctx)` → `[nudgeId, answerId]` or null; a dungeon's `hints`, `js/dungeon-hints.js` `dungeonHint`, S-059: the first whose `after` entities are
  all done, none of its `until`, its `has` ability owned; done is opened, taken, lit or switched on in the save, or the flip hit; a pair with `rooms` goes first in those rooms, S-060b), (2) the
  selected quest's current step `hint` (else the first active main step in reach), (3) the "nothing" line
  `ui.ask.done.<realm>` once every row of the lands Pip has been to and of the whole game is full, else `ui.ask.nothing.<realm>`, or that of
  the emptiest of those lands when he is in another (`ctx.land`; `ui.ask.nothing.land` with its name when it has no line of its own). Never a specific collectible. The
  voice (`HINT_VOICES`: name, portrait, frame, `pre`) is `shellby` while `!flag:wennaAwake`, `wenna` after (S-065: `.jask` wears
  `.frame-wenna`, and `game.wennaAsked()` plays her track until the journal closes). A voice may word a "nothing" line its own way in
  `<the line's id>.<voice>`. The journal keeps
  the reveal level per save object and `<questId>:<step>` in memory only (`askedLevel`, `forgetAsked`), with the nudge's text id
  when a hint source answered: a dungeon's next puzzle starts unasked. Asking writes nothing to the save.
- **Hoot's margin note**: `marginNote(S, tab)` (`js/hints.js`): `hoot.margin.<tab>.<act>` (`js/cond.js` `act`), or the newest note of an act before it; none for a tab without any.

## 15h. Letters: the Bottle Chain and the Lamp Logs (`js/content/letters.js`, module `letters` in `js/letters-mod.js`, `js/hud/letter.js`) — bible: `docs/roadmap/bible/lore.md#bottles`, `#lamp-logs`

- **The tables** (S-075a, pure): `BOTTLES` (12) and `LOGS` (30), each row `{ kind: 'bottle' | 'log', n, key, land, ... }` with `key`
  its key in `S.collect.bottle` / `S.collect.log`: `<land>:<n>`, n the number in the chain or the Book. A bottle has its
  `writer` (`writerOf(S, row)`: "?" for Bottle 12 until `trueEnding`), `hand` and `paper`; a log its `title` and `keeper`.
- **Texts** are `lore.bottle.<n>.head / .body / .sign` and `lore.log.<n>.title / .body / .sign` (`js/text/en/lore.js`; bodies up to 450 and 560
  characters, lint rule 7b). **A letter ships with its text**: `hasLetter(row)` is "its text is here", `letterCount(S, kind)` → `{ n, total }`
  counts those, and a kind with none has no Lore section. `*words*` print in italics.
- **In the world**: a finds post-pass fills `W.bottles` and `W.logs` with `letterRecord(kind, n, x, y, z, rot)` records (y: the ground, or
  the niche's foot on its wall; rot: the way a niche opens). Module `letters` draws them (`props.js` `chainBottleModel`, afloat where y < 0;
  `logNicheModel`: the kit's `kitLogNiche`, 9a.10, with a glowing Spiral of its own), hides what is found (a read niche stays, empty), and plays each cue once per approach: `bottleClink` within 15 m,
  `logChime` within 8 m (`LETTERS`; again after 3 m more away). `cueVol(kind, d)`: loud enough to carry from the edge of that reach, as soft as
  written when an approach begins right beside it (a Continue, a portal). Each cue is seen too: the bottle's glint, a light and sparks at the
  niche's keystone while its spiral glows up. `js/targeting.js` offers **Open · A bottle** and **Read · Lamp Log** (a niche from its front).
  A niche brings no collider: its post-pass places it in something solid. A record with a `gate` (a star door's id in `W.gates`) is neither offered nor heard until that is open (`game.letterShut`).
- **Finding one**: `game.openLetter(record)` marks it, opens the card, emits `EV.COLLECT` (in that order: an item a quest gives for it waits
  while a menu is up), saves, and toasts "(n/total)" once the card is closed. The pickup feed's lines keep their time while a card is up
  (`Feed.frame(held)`), so a quest it completed is still to be read then. The keepsake bottle on the Sunny Shores is no `W.bottles` record: `findSecret` keeps its shipped lines and marks `home:12`. An
  item with `collect: [kind, key]` (`log:1`, `log:2`) marks its page as it is given (`items.give`).
- **The card**: `ui.openLetter(kind, n, { onClose })` → `ui.menu` `'letter'`, the world paused; from the journal (Read again) it closes back onto
  its row. One 3:4 sheet measured in its own width (`--lw`), scrolling when it does not fit; `{ok}` turns the page down before it closes, and
  the key hints say which it will do. The paintings `ui_letter_paper` (cut out along its torn edge, under a wash of the row's `paper`) and
  `ui_logpage` (text lines sit on its painted rules; a longer page, Lamp Log 1, wears it in three pieces, the lower corner always at its end,
  up to 2.13 widths tall) are asked for by `ui.letter.warm()`: as a cue plays, as the Lore tab or the lighthouse shelf shows a found letter, at
  the latest as a card opens. Until then, or without them, CSS sheets. A **hand** is a class `.hand_<id>` in `styles.css` over system fonts: the
  step that ships a letter adds its writer's. `data-paper` names the colour the ink is read on for `hud.audit()`.

## 16. TUNE groups (`js/tune.js`)

One `export const` group per area; every key has a comment that says what it means. `CFG` (`data.js`) keeps the
original constants still in use (dash, reach, hearts, day length, spawning, regrowth).

| Group | Holds |
|---|---|
| `TUNE.view` | eye height and smoothing, near planes, pitch limits, the TP rig (pivot, shoulder, boom, slide, low colliders, trunks, canopy, gate fence, sight, feet drop, narrow screens), mode blend, shake, FP feel layers (bob, roll, land, kick, hurt, dash, punch, sprint FOV, FOV channels), lock-on camera, TP recentre, cinematics (talk, item, intro, dizzy, eyelids, wake, place, ending) |
| `TUNE.vm` | viewmodel camera, rest composition and touch clearance, keyed poses (the talk and boss-intro tip limits), item presentation, swing paths and recovery, contact feedback, trail, lighting, motion layers, boots |
| `TUNE.move` | speeds, sprint, acceleration, jump, coyote and buffer, air control, step heights, standable props, knockback hop, eye clearance, stuck recovery, FP dust, footprints |
| `TUNE.combat` | attack chain timings, lunge, knockback, hit volume, vertical reach and wall rules, magnetism, hit-stop steps, contact trauma, interaction cones, lock-on, aim friction, touch auto-face, spawning |
| `TUNE.actors` | telegraph colours, enemy wind-ups and reach, tokens, announce, alert, emerge, projectiles, boss tells and telegraph shapes, personal space, shrug, boss damage, cadence, minions, NPC behaviour, first-person drops, positional audio |
| `TUNE.hud` | scale unit, petals, chevrons, pips, reticle, hit markers, speed lines, compass, minimap, feed, chat log, cards, low-health beat, coach, the far-speaker portrait, the bridge objective, key chips, touch stick |
| `TUNE.perf` | far plane, cull distances, LOD bands, outlines, near fade, canopy cutaway, object culler, DPR caps, dynamic resolution, shadow sizes, near grass, particles |
| `TUNE.atmo` | far plane, fog per region, landmark caps, sky sprites, sun and moon, shadows, Pip's light, anisotropy, terrain layers (detail, cliff, side projection, grain), water, ambient volume, gulls, shafts |
| `TUNE.world` | Great Tree height and root radii, plaza, altar, spawn, lamps, waymarkers, edge stones, coin chests, landmark heights and fog cap, crown, animation speeds |

## 17. Debug API (`G.debug`, always present; overlay and keys with `?debug=1`)

`G.debugAllowed` = the page was loaded with `?debug=1`; `G.debugOn` = the overlay and debug logging right now (starts as
`debugAllowed`). Only while allowed: `` ` `` toggles `debugOn`, and with it on, in free play: 1–5 teleport (village,
woods, peaks, shores, meadow), G +100 gems, H heal, B to the nearest unbeaten boss arena, N +3 h, C collider gizmos. A
normal page load ignores all of them; `test.run / list` need `debugAllowed`.

URL flags: `?debug=1`, `?view=fp|tp` (this load only), `?nolock=1` (drag look, no pointer lock), `?fixed=1` (manual
clock), `?noaudio=1`, `?noassets=<csv>` (§14.1), `?seed=N` (another island), `?atmofog=0` (three.js's own fog, for
comparison only).

| Helper | |
|---|---|
| `teleport(x, z, yaw = null, pitch = 0) → [x, y, z]`, `pose(name)`, `standAt(kind \| npcId, n, { dist })` (`kind` `'shell'`: rainbow shell n of `W.shells`; `'secret'`: landmark keepsake n of `W.secrets`, from outside its landmark; `'reason'`: a `W.reasons` item by id or n) | `pose`: `spawn`, `plaza-N`, `plaza-S`, `tree`, `village`, `woods`, `peaks`, `shores`, `meadow`, `hilltop`, `arena-woods / peaks / shores` (an unknown name lists them) |
| `spawn(type, dist = 4, relDeg = null, { alt, face, state, st })`, `last`, `enemies()`, `freezeAI(on)`, `freezeTime(on)`, `god(on)`, `hurt(dmg, relDeg)`, `down()` | `relDeg` from the view yaw (+ = left); the new enemy is `G.debug.last` |
| `give(id, n = 1) → { added, beat }`, `items() → ids`, `equip(id?)` | items (S-035a, `js/items.js`): `give` stores through `items.give` (the stack cap; a view item adds 0; the first equippable tool is equipped) with no item-get beat; `items` is `owned(S)`; `equip(id)` → `true` / `false`, `equip()` → the equipped tool's id or `null` |
| `setTime(h)`, `giveSeeds()`, `toBoss(id)`, `killBoss()`, `cutscene(name, id)` | `cutscene`: `'place'`, `'ending'`, `'bossIntro'`, `'itemGet'`; `killBoss` on a first win runs the Catcher's handover (§10; skip it with `scene.skip()`) |
| `aim()`, `target()`, `aimAt(x, y, z)` | what a full swing would hit now; the interaction target; aim the crosshair at a point (TP: from the camera the rig settles at for that look, which it runs the live rig to; where a slide flips shoulders with the aim it keeps the best look) |
| `setView(mode, { instant })`, `view(mode?)`, `look(yaw, pitch)`, `lookDelta(dx, dy, { single })`, `lookAt(x, y, z)`, `fov(h?)` | |
| `press(a, ms)`, `hold(a, ms)`, `release(a?)`, `move(x, y, ms)`, `pad(rx, ry)`, `inject({ look, hold, release, press, pad, touch, frames })` | input injection |
| `clock({ manual, redraw, timeScale })`, `manual(on)`, `step(n) → { ran, frozen, pos }`, `advance(n, dt \| dt[], { render })`, `seed(n \| null)` | deterministic frames; `seed` seeds `Math.random` |
| `events(n)`, `clearEvents()`, `settings(patch?)`, `shake(a, src)`, `hud(on)` | `hud(false)` hides every HUD element (dialogue and menus stay) |
| `armProbe(x, z, yaw, pitch)` | the TP spring arm as a pure query |
| `perf({ ms }) → Promise<{ fps, frames, cpuMs, gpuMain, gpuVm, gpuTimer, gpuDropped, calls, tris, dpr, size, view, tod }>` | real frames, GPU per pass via `EXT_disjoint_timer_query_webgl2` (null when unavailable); pin the hour with `setTime` + `freezeTime` |
| `info()`, `cam()`, `player()`, `lock()`, `game()`, `world()` | snapshots |
| `realm(id, spawn)` | the realm swap (S-021, §9a.4, `game.realms.enter(id, spawn, 'debug')`, hidden realms included) → `realms.last` (`{ id, prev, ms, genMs, buildMs }`) once the fade is in, or `{ ok: false, why }`; under the manual clock it runs the fades' frames itself. A debug load's `?realm=<id>&spawn=<id>` enters that realm at the first session |
| `world.rebuild()` | disposes the terrain, water and Scenery and builds them again from the same World (no regeneration) → `{ geometries, textures, ms }` (`renderer.info.memory` after the warm-up; S-019, `js/world-view.js`) |
| `loadSave(obj) → S.v` | stores a save object and Continues it (migrate + normalize; an older one leaves its backup), from the title or in play |
| `flags.get(k)`, `flags.set(k, v)`, `flags.all()` | the story flags (`S.flags`): `set` → the new value, `false` for a key that fails `FLAG_KEY` or a value that is not `true` / a finite number; `v === null` deletes (debug only) |
| `sky.moteLight(true \| false \| null)`, `day(n?)` | Mote's light forced on / off, `null` = the rule (→ `{ force, on, alpha, t, x, y }`); the day counter `S.flags['clock.day']` (sets it, → the day). `setTime` jumps do not add a day |
| `scene.skip() → bool` | calls `game.skipScene` (null by default; a skippable running scene registers it) and returns `true`, else `false` |
| `dialogue.pick(npcId)`, `dialogue.fallbacks()`, `hint(questId, level)` | `pick` → the entry ids `js/dialogue.js` picks now `{ main, pre, post, lines }` (§15b); `fallbacks` → how many Talks by an NPC with `talk` fell back to `lines(S)` this page (0 in normal play); `hint` → what Ask the Tree would say in the journal's context, changing nothing (§15f) |
| `test.run(name = 'all', opts)`, `test.list()` | §18 |

Namespaces added by modules:

| Namespace | Helpers |
|---|---|
| `G.debug.cam.*` | `feel()`, `land(impact, surface)`, `jump()`, `kick(…)`, `fovPunch(…)`, `trace(n, dt, each)`, `sample()`, `tune(patch)`, `framing()`, `lockOn(target)`, `eyelids(k)` |
| `G.debug.vm` | `vm()` (= `vm.state()`), `pose(name)`, `check(aspect)`, `present(item, hold)`, `relayout()`, `module`, `T` |
| `G.debug.phys` | `state()`, `jumpTrace({ hold, run, sprint, frames, warm })`, `near(x, z, d)`, `warpSafe()`, `prints()` |
| `G.debug.lockOn(target?)`, `lockInfo()`, `lockCandidates()` | lock-on |
| `G.debug.actors` | `tokens()`, `telegraphs(n)`, `attack(e)`, `boss(name)` (woods `stomp\|spores\|summon`, shores `charge\|bubbles\|snap`, peaks `leap\|throw\|slide`, Sir Rollo `roll\|pebbles\|sulk`), `ring(speed)`, `stage(type, o)`, `spawn(type, x, z, o)` (S-041: at a world spot, default 4 m ahead → the Enemy) |
| `G.debug.light(x, z, r = 6)` | S-042: a test light source (default at Pip) → the source (toggle its `on`); `.clear()` drops the debug ones, `.list()` |
| `G.debug.audio` | `info()`, `place(x, y, z)`, `render(…)`, `last()`, `clear()`, `names()`, `layer()` (the music layer level, S-010) |
| `G.debug.hud` | `state()`, `audit()` (overlapping HUD, touch and card rectangles now), `petal(relDeg, dist)`, `telegraph(relDeg, dist, t, y)`, `hint(id, text)`, `fmt(text, device)`, `coach(step)`, `layout()` |
| `G.debug.perf.*` | `state()`, `cull(on)` (false = everything at full detail), `dyn(k?)`, `lights(on?)`, `grass(on)`, `repack()`, `views(realmId, { settle, frames, cams })` (S-022: enters the realm if needed; for each of `REALMS[id].views` in FP and TP (TP adds the WP7 sweep's −6° pitch) at noon, time and AI frozen, god on, dynamic resolution off, no enemies and no spawns, 30 undrawn frames and the grass window filled, then 3 drawn frames (`{ settle, frames }`) → `[{ view, cam, mainCalls, totalCalls, mainTris, totalTris, shadowCalls, shadowTris, vmCalls }]`; the split is the WP7 sweep's: `shadowCounter` in `js/debug/debug.js`, main = total − shadow − viewmodel calls) |
| `G.debug.atmo` | `info()`, `caps()`, `applyCaps()`, `fogCap(obj, cap)`, `ripple(x, z, k)`, `snapFog()`, `features(patch)` (switch fog, caps, terrain layers incl. `terrainGrain`, sprites, water, gulls, shafts) |
| `G.debug.wp9` | `info()`, `objects()`, `rootDoor({ show, open, light })` (S-056a, S-066), `signInk()`, `losCrown(o)`, `losLandmarks(o)` |
| `G.debug.jetty()` | S-068b: `{ shown: '' \| 'old' \| 'built', hand, decks, boat, draws }`: Nell's Jetty in the picture now |
| `G.debug.chart` | S-081: `open(id)` puts any realm on the chart, open whatever its rule says (this page only), `shut(id?)` undoes it, `list()` → `[{ id, state, sail }]`, `sail(id)` sails there without the chart → Promise of what `enter()` gives, `state()` → `{ want, crossing, boat, nell }` |
| `G.debug.tree` | `boughs()` → `{ north, east, south, west }`, each blossomed or not (S-009, module `act1`) |
| `G.debug.heal` | `heal()` → `{ woods: { ringGlow, moss }, shores: { dayLamp }, peaks: { spring } }`: the healed states shown now (S-011, module `act1`) |
| `G.debug.thorns` | `thorns()` → `{ id: { cut, hits, blocks, ringShown, scaleY, opened, x, z } }` for every thornvine ring (S-013, module `act1`) |
| `G.debug.dungeon` | `info()`, `fall()`, `roomDark(v)` (S-050); S-052: `state()` → `{ id, save (a copy of S.dungeons[id]), chests (its opened `S.chests['<id>:<ent>']`), doors, plates, keys (live: open, down, shown) }`, `press(entId, on)` (force a plate; null: the rule), `open(entId)` (a door opened, or a hidden bridge raised, for good), `give('key' \| 'bigKey')`, `warp(roomId)`; S-052b: `waves()` → `{ live: { room: { wave, waves, alive, queued, poofs } }, cleared: [room], sealed: [entId] }` (this visit's waves, R5); S-053: `state()` adds `blocks` (`{ id: [col, row] }`) and `switches` (on), `push(entId, 'N' \| 'E' \| 'S' \| 'W')` → did it move, `hit(entId)` → on, or null while it cools down; S-057: `state()` adds `lanterns` (lit), `kindle(entId)` (Use on a lantern or glowbud door from anywhere) → did it light or open, null when there is none to kindle; S-060: `state()` adds `bridges` (how far each hidden one has risen, 0-1); S-060b: `state()` adds `hatches` (open), `bars` (is the boss door's second bar down) and `flip`, `kindle` and `open` take a hatch; S-093b: `cages` (how far a prize's reliquary is open, 0-1), and `open` takes the prize's id, `stair(entId)` (Use on a stair from anywhere) → does it take him, and `solve(id, { from, to, steps, step })` (`js/debug/dungeon-solve.js`): the solution from `from` (`'annex'`: the first stair) by the game's rules, compared with the solver after every step → Promise of `{ ok, n, bad: { n, step, why } }` (module `dungeon`) |
| `G.debug.lantern(on)` | S-057: presses the Lantern up (true) or down (false) → `{ raised, on, auto, pulse, r, k, light, source, held }` |
| `G.debug.ability` | `ability(id, on = true)` sets or clears a stored ability → whether the save has it (a derived one is only read); `ability()` → the ids it has (S-048, §9c) |
| `G.debug.prizes` | `prizes()` → every row of `CHEST_PRIZES` with `opened` and `owned` (S-086a, module `finds`) |
| `G.debug.gates` | `gates()` → `[{ id, type, x, z, flag, open, need }]` of the active realm (S-048, §9c) |
| `G.debug.portals` | `list()` → `[{ id, how, x, z, to, needs, back, state, forced }]` of the active realm's portals; `force(id, to?)`, `unforce(id?)`, `showHidden(on)` (S-026, module `portals`, §9a.6) |
| `G.debug.quest` | `list()` → `[{ id, n, step, done }]`; `set(id, step)` a data quest's step (an integer, `'done'`, or null to clear) → the step, or `false` for an unknown or adapter quest; `advance(ev)` → the `QUEST` results of an event (an `EV` key name or `{ type, ... }`) (S-036, module `quests`, §15e) |
| `G.debug.sky` | `moteLight(on?)` (S-011b); `cards()` → `[{ key, az, w, haze, windows: [alpha, …] }]` as drawn; `win(key, t)` an isle's windows at 0..1 × the night, as a scene does, `null` hands them back (S-064, §14.3) |
| `G.debug.wenna` | `wenna()` → `{ talks, box, asked, wait, glow, last, night }`: her music on, her box open, Ask the Tree's, s to the next hum, its light now, her last line, the night she was last woken (S-065, module `wenna`, §15b) |
| `G.debug.vistas` | `go(id, back = 1.1, side = 0.55)`: Pip at that vista post, the look on its view; `state()` → `{ card: { id, t, told } \| null, shown (the posts whose card has its sketch), posts }` (S-076, module `vistas`) |
| `G.debug.collect` | `petal(key)`: give a heart petal as a pickup does, item-get and all → `{ key, n, heart }`, null when Pip has it (S-072, module `collect`); `place('bottle' \| 'log', n, x, z, rot?)` puts a test letter in the world shown (with test text while its own is not in the game) → its record; `clear()` takes them away again (S-075a, module `letters`) |
| `G.debug.lighthouse` | `state()` → `{ lamp: 0-1, turn, slots: [the bottles on the shelf], read: [those Use opens] }`, null outside it (S-075b, module `lighthouse`) |
| `G.debug.hollow` | `state()` → `{ doors: [{ id, shown, open, k, glow, back ('gold' \| 'dull'), solved }], prize: { kind, key, x, y, z, waits } \| null }` of the world shown; `solve()` takes the prize from wherever Pip is in the Hollow → did it (S-073, module `hollow`) |
| `G.debug.grotto` | `()` → `{ home: { rope, gold: 0-0.88, away (the pad in the well is empty), ring } \| null, cave: { pad, shaft: 0-1 } \| null }` (S-077, module `grotto`) |
| `G.debug.sled` | `start()` (on the tray at the top, from anywhere on home once the activity is open), `stop()`, `state()` → `{ phase, s, d, v, speed, t, boost, next, hits, missed, ms }` or null, `course()` (S-158a, module `sled`) |
| `G.debug.travel` | `list()` → `[{ id, label, found, front }]` of the active realm's benches; `sit(id)`, `stand()`, `go(id)` (a row of `travelMenu`; `false` when refused); `state()` → `{ seat, going, low, block }` (S-080, module `travel`, §9a.9) |
| `G.debug.kit` | `beacon(on, animate = true, id?)` lights or puts out a beacon of the active realm (its first one without an id; null where there is none); `open(on, animate = true, id?)` a root-gate, `read(on, id?)` a log niche (S-082b); `state()` → `{ pieces: [{ id, kind, on, k, cover, spiral: [fill, strength] as drawn or null, glow }], cards (Spirals drawn), lit: [Hollow doors, root-gates, star doors shining], benches: [{ id, fill }], beacons: [{ id, on, lit (0-8 panes), glow }], drawn: [Spirals, glass, glows], light }` (S-082a, module `kit`, §9a.10) |
| `G.debug.mote` | `place(state = 'cloaked', dist = 3, o)` puts Mote on the ground `dist` m in front of Pip → the `Starkin` (then `.pose('startle')`, `.cry()`, `.fly(…)`); `list()`, `clear()` (S-090, module `starkin`). `traces()` → `[{ id, x, z, note, read }]`, the traces of the land and the note each lamp holds now; `trace(x, z, o)` puts a test trace there, `untrace(id)` takes it (or all it put) away (S-090b, module `mote-traces`) |

## 18. In-page tests (`js/debug/tests.js`, `js/debug/tests/wp1.js … wp9.js`, `act1.js`, `story.js`, `journal.js`, `realm.js`, `tools.js`)

The `tools` suite (S-048, `js/debug/tests/tools.js`; its own CI entry) covers the thornvine
through the gate registry, `debug_float` over the debug realm `sandbox_gates`' gap, the movement-hook reset and the
context-first tool pill; and the Glowbud Lantern (S-057) in the debug dungeon `sandbox_dark`: the tool key, the light pool
and its programs, the 6 m of light, its strength by day and in the dark, Kindle (its sparks, chime, lit paper and folded petals)
and glowbud doors through a Continue, a `glowbud_door` gate outside, no pool light left where no lamp is
lit, the Lantern among the Nook's sconces, the shy light in the dark room, the auto-raise, the lines without it, its place on the screen and at Pip's side. Its pure rules are `tests/lantern.test.js`.

The `act-home` suite (S-158a, `js/debug/tests/act-home.js`; its own CI entry) rides the sled run with the real inputs:
hidden before the ending, the careful bot against the recorded par, missed gates, each tier once, keyboard / pad / touch,
every way a ride can end, through a house door (S-054) and back out to the one run, critters in the way, full lock into the trees, a ride along each edge of the snow, a last heart lost under the fade,
quitting before a tier's beats, Motion comfort, the tray's pixels in first person, the board and the draw calls.

The `bosses` suite's Sir Rollo tests (S-061a, `js/debug/tests/rollo.js`) play in the dungeon his def's `realm` names and take every place
from its hall: the way in on foot, the roll to each wall, the pebbles of both phases, the three sulks, the knocks in both cameras, a
pit-plate, dizzy and quitting in the middle of every move, the handover read and skipped, the nap, and the draw calls. His def, hall,
`knockPath`, `pebbleSpots` and model are `tests/rollo.test.js`. One test alone: `INPAGE_OPTS='{"only":"Sir Rollo: roll"}'`. S-061b's: his armour, Wake and
all that can cut a rematch short, his plushie in the real shop, and one fight each of the two players of `rollo-bots.js`. The bible's whole table is the heavy
suite `bosses-heavy` (50 fights, about 2 min on the GPU): `INPAGE_GPU=1 node tests/inpage.mjs bosses-heavy`. Its log gives each fight as `seed end time -HP lost
(plates/sulks, rolls+pebbles)` and the HP either side lost by his state; `INPAGE_OPTS='{"seeds":30,"react":0.35,"tune":{"cool":[1.6,2.0],"n":4}}'` plays other
seeds, a slower careful player or other numbers.
The `duskwick` suite (S-083, `js/debug/tests/duskwick.js`; four CI entries) walks the land with the stick: the arrival with its card, fog
and its own ground, P1, P2 and P3 to their ends with each region's card and no other, every deck of the town, its rails and open ends against a walk, a roll and
hops, the lagoon's rim all round under the boardwalks in both cameras, the ramps, the Tube, the Cupboard, the Vault Stair shut and open, and a second visit's memory;
and what the land asks of shared files (the grass's tint, the map's colours, the sea at dusk, a prop's `tint`, a view's `y`: `G.debug.perf.views` gives each row's `eye`). Its
ground, prints and numbers are `tests/realm-duskwick.test.js`. S-085's tests look at its paintings at both qualities (and home's coming
back), count the pixels of steam, moths and glow by day and night, follow the theme's layer and the beds from region to region, through the
beacon and home, and read the map card's colours at known places. S-084a's look at every type that grows there in both cameras (its share of the
frame's pixels, the colours of the shapes that are drawn, near and far, no shader compiled on the way) and walk into them: what stops Pip and lets him slide by, what he hops on to, a log from end to end,
what the sword cuts, each hot pool by its way in, the paths through the grove and along the north coast; and a stand-in model in one of the land's GLB slots is what the scene draws. S-084b's climb the Tower's stair to the ledge and come down, in both cameras (no
camera under the boards, no prompt through a floor, the ropes against a walk, a roll and hops, and against a hop to the side on the way down at a run and a sprint), quit up there and Continue on the same floor, walk into the Chimneys and the Cupboard's lid from every side, knock at its door, count the lanterns that burn and the light they give, look for
the mast and the Tower from the jetty, and stand under the rock lids in third person. S-089's tests of the two creatures (`duskwickSpecies`) run on Ember Sands as well as in the sandbox, with the
live spawner from six places of the land; both creatures at the Tower's foot let him be up on its stair; and S-090's of the Lamp Thief (`thiefTests`) at the real Tower as well as round its stand-in. S-086a's (`findsTests`, `js/debug/tests/duskwick-finds.js`) walk from the nearest path to every bench, open chest,
keepsake and the root-gate and use them, in both cameras by turns, look at each easel, bench, chest, letter and curio from up to 48 places round it for its prompt, open the two chests in the dark, try the others from every place near them, open the gates of earth and rock in the save, and look at the prizes. S-088's (`peopleTests`,
`js/debug/tests/duskwick-people.js`) talk to all eight of the town in both cameras, follow Granny Wick to the Tower at dusk, Save & Quit on her two places, bend down to the small ones in first person, hear and see each cue, wake a Wickling, knock at the eight doors and count the draw calls of the town with everybody in it. S-091's (`chapterTests`, `js/debug/tests/duskwick-ch8.js`) watch, skip, cut off and watch again Granny Wick's scene, hear her report, look at the horizon from here and read the page she gave him. S-091b's (`lampTests`, `js/debug/tests/duskwick-lamps.js`) kindle all eight stilt lamps, measure their light in the picture, look at each moth as she wakes, push at the open door, follow Flick, watch, skip, cut off and watch again the scene at the end, and count the draw calls of the town by night with every lamp lit. S-092's (`bazaarTests`, `js/debug/tests/duskwick-bazaar.js`) hear Kinako's bell from the pier to the north shore, buy from him by key and click with and without the Lantern, measure the Bright Wick's 9 m, and walk past him to the pier's end in both cameras.
S-093's (`duskHollowTests`, `js/debug/tests/duskwick-hollows.js`; alone: `INPAGE_OPTS='{"only":"S-093"}'`)
play both Hollows from door to door (alone: `"only":"hollows_duskwick"`), the Wax Cellar and the Reading Nook included, look at the lamps and the gold Spirals after them, Continue inside, walk, hop and roll at a low wall and a lantern's post, push stones at the roots, and measure the light. S-090b's (`traceTests`, `js/debug/tests/duskwick-traces.js`; alone: `"only":"mote-trace"`) put one of Mote's traces on Candle Knoll,
read its notes as beacons are lit, look them up in the Lore tab, and count its pixels and draws; one lists it in `W.storyMarks` as a land does, and looks between lamp and spiral. No creature comes
by itself in any other test (`enter` stops the spawner). `INPAGE_QUERY='noassets=all'` runs it all on the stand-ins.

The `travel` suite (S-080, S-082a, S-082b, `js/debug/tests/travel.js`; its own CI entry) plays home's five benches, and the sandbox's with real inputs: sitting
in both cameras, what it saves, every way up, the card, a trip and its leaves, a Continue off the seat, waking up at the last
bench, the map card's bench by click, pad and keyboard, the refusals, the tabs and the chart; the bench as an obstacle, its Spiral filling,
the beacon kindled, its one light and no shader compiled, a jetty lamp; a curio looked at and read, one on each
ruin of the kit, a keepsake of another land from its shimmer to its toast, sailing (S-081, `js/debug/tests/travel-sail.js`: to the sandbox and home, twice, with the card timed, its tune, the world held, no leak; what
holds a crossing up; the page closed under the card), the root-gate opened, sealed and walked under in both cameras (and
by the creatures that are after him), the Hollow door from both sides, the log niche, and the star door through a day. `travel-layout` (heavy) audits the
seated card (home's with every row too), the chosen bench and the chart at the viewport it is run at: CI adds 1920x1080 and 390x844. Its test of the two shops' counters (S-092) runs at 320x568 and 667x375 as well.

The `collect` suite (S-072, `js/debug/tests/collect.js`; its own CI entry, at 1920×1080 and again at 390×844): rows of 3 to 14
hearts and the counters under them, `topFit` from a 568 px phone to a wide desktop, `hud.audit()` with 14 hearts and a real boss
fight's bar, the petal ring, a petal walked into (its chime and glint, the box, the count, the save), what holds one back, six of
them making a heart, a quit at the box, petals from effects waiting their turn, and no shader compiled at first sight. Its pure
rules are `tests/collect.test.js`. S-074's: the Field Notes' Completion tab by keyboard, pad and touch, every row's picture, the audit
and the tab strip at both sizes, and that a chest, a pouch, a visit and a dungeon's chest count under the keys the game saves. S-076's: Sketch
offered inside the window and not 25° aside (but on the easel itself), in both cameras; the three sketched, paid once each and shown on the card, the easel and the Board;
every early end (a menu, a line, dizziness, a swap, a quit); the tenth sketch's page; the Board by keyboard, pad and touch; the audit; the draw calls.
Its rules are `tests/vistas.test.js`, the places `tests/world.test.js`.
The rest of the suite is in files of their own. `letters.js` (S-075a) plants bottles and Lamp Logs in the sandbox: their cues once per
approach, the prompts, the card in its hand or in print, the save before the toast, a bottle afloat, a long page, a Continue with the
card up, the Lore tab, and the shipped keepsake bottle on home. The card's fit, contrast and audit are in `journal-layout`.
`lighthouse.js` (S-075b) has the lighthouse's door, the stair, the shelf, the lamp and the cameras. `glb-slots.js` (S-079; its `filled` serves `duskwick` too, for the boat, the jam jar and Mote) fills the model slots of the easel, the Board, the jetty and Puddle with a few boxes and looks at what stands there.
S-073's tests are in `hollows.js` (alone: `INPAGE_OPTS='{"only":"Hollows"}'`): the panel in the stump, shut, lit, open and left half open; both Hollows on foot
with real Use and pushes, from the fairy ring to the petal and back; Save & Quit and dizzy half-way; the pit tried without its bridge; a gem bag.
S-077's are in `grotto.js` (`INPAGE_OPTS='{"only":"Puddle"}'`): the well as shipped before the Lantern; side story 7 whole, on foot, from the Peek to Mayor Ribbit; by night; the pond; Save & Quit
half-way; the Dimlings; and how small he is, in both cameras and on a phone.

The `wenna` suite (M09, `js/debug/tests/wenna.js`; three CI entries) is for the Interlude's second half. S-064's four tests: the six
isles at their bearings with each window's light read back from the picture at its painted spot, a card gone with its painting; the
lights from dusk to dawn, before and after `wennaAwake`, per beacon, under a scene's `winT`, across a session and a realm; the mist on
the two far isles and their stones; and all of it in the one sky-sprite call, the atlas cells 8 px apart. S-065's six: the pedestal by
real Use before and after `wennaAwake`, stage by stage, saved, cut short, and with a Starseed in the pocket; the night line over
midnight, the day roll and a new session; the glow, the music, its level and the look at a Talk, through a whole scene and its skip, and
at the title; the look up to her face, from every side in both cameras, with a hand on the mouse, and with the two settings that keep it
down; the hum's distance, timing and light; Ask the Tree, her card's painting too, and "Wenna said". S-066's seven play I.6: when it starts and when not, and what the goal says meanwhile; with a
slime at the village's edge; watched, every beat and light as it is drawn, and the world after it; skipped and cut off at eight moments, each against the watched save; skipped with a finger; watched
again from the Lore tab by day, with Motion comfort, and refused in the Nook; and through the root door, chapter 7's first step. S-068a's three: Nell at her
door (when she is there, walked up to, her reel and the tip of her rod, the Nook and back, an older session); her lines, her portrait, the chapter's
step and a save that goes on at it; the village on the Lantern. S-068b's (`js/debug/tests/wenna-jetty.js`): the jetty by flag, walked on foot in both cameras, pushed at from every side, on the map, saved on, over the Nook and by its spawn, with the draw calls of three views and the deck as light far off as near;
Ribbit's call; fifteen walks to the speech among the critters of the Shores, stopping on the way, and one crab that is just going for Pip; the speech watched beat by beat, skipped at seven moments and quit at three, watched again from the village; the chart by keys, pad and pointer; and "To be continued" with and without a land in reach.
S-067's seven (`js/debug/tests/wenna-roots.js`) are chapter 7 beneath the Tree: the banner, its four scenes watched, skipped, cut off and watched again, the shelves, the goals from every
realm, Sir Rollo's new line. CI runs `wenna` in three shards. `wenna-layout` looks at her frame at the page's
viewport: the HUD audit, 4.5:1 for the line and the name, the ornament on screen, no glint with motion comfort; at I.6's wide shot, Pip and Shellby clear of the box; and at the sea chart: the audit, all of it on the screen, its names apart; and at "Sail to {land}?" and the sailing card (S-081).

The `dungeons` suite's S-056a tests play the root door and Pip's Nook on the `act1-bloomed` fixture: nothing drawn, offered
or solid at the anchor before `wennaAwake`; in and back out in under 100 ms with it; the bed, the stair's lid, the Keepsake
Hollow's door (its line while shut), the minimap, Continue in the room, and both cameras all over it, the sconces included. S-056b's look at
the shelves (found keepsakes and dotted rings, the count, ten blank plaques that say nothing, the plaque lighting at four and
its line, a Continue before it) and at the painted windows by day, by night and landing late. S-059's (`js/debug/tests/under-roots.js`)
play Under the Roots r1-r5 from the entrance to the Lantern on foot with real inputs, then its echo, the sleeping bats, a block held by
a wave, the trench hop early and late, and the stair both ways; its map, solver and engine rules are `tests/under-roots.test.js`.
S-060's, in the same files, play r6-r9 the same way from the Bud Chamber to the root lift (`G.debug.dungeon.open('r8:D1')` stands in
for the boss), measure both dark rooms in both cameras, quit half way through the bridge's rise and Continue, and try every roll and
run at the pit's last two tiles; hidden bridges and pit-plates for the solver are in `tests/dungeon-compile.test.js`. S-060b's play the
cellars on foot from the Lantern's chest to the Root Key, `under_roots_depth` plays the whole solution and three other orders with
`G.debug.dungeon.solve`, one takes twice 170 random moves the solver allows and compares what each side offers next, and the rest leave the flip and the
stairs in the middle (a quit, home, dizzy, a block on the landing).
The reviews of these steps added: a block left before a door and a Continue, a block held on past its plate, the three gem chests from the
edge of the prompt, the camera at the foot of the cellar stairs, and the way out on the compass at every dark entrance.
S-062's (`js/debug/tests/under-roots-art.js`) check its painted walls, bud door, hanging roots and drips, and Sir Rollo's portrait, card and
loading card; run them with `INPAGE_QUERY=noassets=all` too, where they check the fallbacks. `tests/dungeon-dress.test.js` has the pure half.

CI (`.github/workflows/ci.yml`) runs the regular in-page suites with `node tests/inpage.mjs` (job `inpage`; the
matrix entries: `smoke look feel-basic save-migrate wp1 wp2 wp3`; `wp8 wp9 act1`; `wp4`-`wp7`;
`bosses`; `story species journal journal-layout`, with `journal-layout` again at `INPAGE_VIEWPORT=390x844` and
`INPAGE_QUERY='noassets=all'` and at `INPAGE_VIEWPORT=667x375` (its tests of the playtest of M12 at 320x568 and 1920x1080 too); `realm:1/3` to `realm:3/3`; `tools`; `dungeons:1/4` to `dungeons:4/4`; `act-home`; `duskwick:1/4` to `duskwick:4/4`; `travel`, with `travel-layout` at 1920x1080 and 390x844 (its shops' counters at 320x568 and 667x375 too); `collect` at `INPAGE_VIEWPORT=1920x1080` and, in a job of its own, at `390x844`; `wenna:1/3 wenna-layout`, `wenna:2/3` and `wenna:3/3`, with `wenna-layout` once more on the same phone and once at 667 × 375); heavy suites stay out of CI. A shard's tests are picked by
their measured times (`tests/lib/shards.mjs`, `tests/inpage-times.json`). Entries draw at half resolution (`TEST_DPR=0.5`) unless they set
`dpr: 1`, as the `wpN` ones do. It also runs `bun test` (`tests/*.test.js`: world generation, content
tables, save schema, the settings store, the dynamic-resolution controller against simulated displays, the service-worker
registration and the PWA build checks), `tests/smoke.mjs` (headless Chromium with software WebGL, three boots: a New Game with
the completion tracker on the pause menu and the map; Continue of a valid v2 save, migrated and its string backed up untouched
first, with stored settings applied, changed and saved; Continue of `v8-ch7`, the end of chapter 7, in Pip's Nook; no service
worker and no page error in any; job `e2e` smoke. Corrupt and
newer-version saves are `tests/save.test.js`'s, wrong-typed and unreadable settings `tests/settings.test.js`'s, rebound keys and
controller buttons `tests/keys.test.js`'s, `tests/padbinds.test.js`'s and the in-page `wp6` suite's),
`tests/pwa.mjs` (the Pages build under `/game/`: install, offline play, an update, `?nosw=1`; §14.5) and
`tests/playthrough.mjs` (a whole game from a clean `localStorage`: New Game, Shellby's intro, each guardian's arena walked
into, beaten with `G.debug.killBoss()`, its handover played (three lines and the item-get, no Starseed dropped, the
Catcher left sitting, `calm:<id>` in the order calmed), Use at the pedestal, the ending with the three bloom watchers at
their marks and its card, free roam,
Clover's errand after Captain Pinch (talk, Use on the five rainbow shells, talk again for the reward once), Mayor
Ribbit's parade after the ending (a talk; for each lantern Pip walks in from about 9 m and it lights only with Ribbit
close behind, having walked or catch-up hopped there himself; a mid-parade Save & Quit → Continue; Pip out of the village
while Ribbit waits at its edge; a talk for the reward once), Miso's plushies through her shop, a guardian rematch
(walking into the arena starts nothing; the `Wake` prompt and Use start it; a win gives 40 gems once and no Starseed; a
repeat win gives nothing; a dizzy reset is the in-page `bosses` suite's), the four landmark keepsakes (the acorn before the bloom: Use reads it, 25 gems
once, saved; the twinkle near-only and calmer with Motion comfort), the pause tracker at 3/3, errands 2/2 and secrets 4/4, Save & Quit, a reload and Continue
with the bloom, both finished errands and the rematch flag restored and the guardians napping again; it steps the real frame loop
(`game.runFrame`, drawing one frame in 60) on the manual clock without its redraws instead of waiting in real time), and
`tests/opening.mjs` (the opening with real input events only, never `G.debug` input: New Game, Shellby's intro page by page,
then look, walk and swing until the first-run coach marks mark the save; on desktop with keyboard and mouse and on a
390×844 touch phone with taps, a swipe, the floating stick and Swing; it also checks the portrait objective line never
leaves the distance unit on a line of its own; same manual clock).
`tests/lib/browser.mjs` holds the static server and Chromium options the browser tests share. `jsconfig.json` maps `three` to the vendored copy for `bun test`, as the import map
in `index.html` does for the browser, because `js/world.js` reaches `js/props.js` and so three.js. The Pages build
(`tools/build-pages.mjs`) scans every `js/**/*.js` for `from '…'` with a regular expression, comments and strings
included, so text such as `from 'dash'` in a comment fails it: keep that pattern out of comments and messages.

**The content lint** (`tests/content.test.js`, part of `bun test`, so it runs in the CI job `unit`; bible:
`docs/roadmap/bible/systems.md#test-harness`). Each content step registers its ids in `js/content/registry.js` and its
flags in `js/content/flags.js`, and the lint checks every table against them:

- **Conditions and effects** (S-025): every condition parses (`js/cond.js` `parse`) and names known flags, errands,
  guardians, items, quests, abilities, bosses, realms and regions; every effect parses, names known ids and is allowed
  where it is used; a story flag is set from one place only; no debug flag (`debug:*`, `test:*`) appears in content.
- **Flags**: every literal flag key the code reads or writes is registered (dynamic keys use an allowed prefix), and so
  is every flag in `tests/fixtures/saves/*.json`, as saved and after loading.
- **Text tables, rules 7a-7e** (S-032a, every `js/text/en/*.js`): 7a a `// text ids:` header, ids that match `TEXT_ID`
  with a known prefix listed in the header, no duplicate id in or across tables; 7b a non-empty string of at most 220
  characters (a bottle's body 450, a Lamp Log's 560), each `{token}` counting 8; 7c only `KEY_TOKENS` and `TEXT_VARS` in braces, no stray brace; 7d nothing the
  Pages build reads as an import, `...` not `…`; 7e `~` only in Miso's lines, `!!` only in Kinako's, no line for Pip.
  The core tables load with `js/text/index.js`.
- **Dialogue, rule 7f** (S-032b): every entry's line ids exist, its conditions and `set` effects pass, its priority is
  inside `PRI`, its `vars` are `VARS` providers, its frame is a `FRAMES` name, and a `once` entry's `seen:<id>` is a
  valid flag key. Every home villager has `talk: 'home'` and port entries, and one memory line per shipped act.
- **Scenes** (S-034): unique ids, a known `start`, `when` / `after` passing the condition and effect checks, an `auto`
  scene's `when` with `calm`, `replay: true` unless on `NO_REPLAY`, a title, every step one of the seven kinds with known
  fields (shot presets, anchors or cast ids, text ids, frames, fades, flag effects, emit names in
  `SCENE_EVENT_NAMES`), at most `MAX_RUN` (4) `say` steps in a row by one speaker; every table in
  `js/content/scenes` registered; the handovers say their shipped text word for word.
- **Quests** (S-036, S-038b): unique ids and `n` in its kind's range, a known kind and title; every step with an id,
  text, a two-part hint whose ids exist and a `done`; `obj` ≤ 32 and `short` ≤ 15 characters with variables filled as
  `99`; `on` an `EV` key; `vars` `VARS` providers; no `take:` of a tool or key item; an adapter of `act1` or
  `errand:<shipped errand>` that reads no `quest:` atom; a nudge with no key token (the answer may name one); every table
  in `js/content/quests` registered.
- **Legacy lines**: every `NPCS` line and M01-M02 table line is at most 220 characters with known tokens, `~` only in
  Miso's.

Each rule also has a planted-mistake test that must fail on the bad row and only there (`tests/fixtures/text/bad.js`
for the text rules).

Chapter playthroughs from save fixtures (`tests/chapter.mjs`, CI jobs `E2E chapters 1` to `3`) are §18a.

Loaded only by `G.debug.test.run / list` (a dynamic import that needs `?debug=1`), so normal play never pays for them.
Run them from the browser console on `http://localhost:8080/?debug=1`:

```js
await G.debug.test.run('all')            // every suite not marked heavy → { suite, pass, fail, ms, results }
await G.debug.test.run('wp3', { only: 'jump' })   // one suite, tests whose name contains 'jump'
await G.debug.test.list()                // [{ name, desc, tests, heavy }]
```

Of several suites run at once, each after the first begins on a new game, as it would alone.

| Suites | |
|---|---|
| in `'all'` | `smoke` (boot contracts, viewmodel composition and night lighting, extension points, collider / touch / projector / heart contracts, the debug-key gate), `look`, `feel-basic`, `save-migrate` (v6 → v7 through `loadSave`, the backup key, `flags.set / get`), one per area: `wp1` … `wp9`, and `act1` (`js/debug/tests/act1.js`, S-005 / S-006 / S-008 / S-009 / S-010 / S-011 / S-011b / S-012: each Catcher's handover played, a skip giving the same save state, a mid-scene save replaying it on Talk, Talk until the bloom, Continue keeps it sitting, the bloom sends it to nap, the bloom watchers, Shellby's first instalment, one seed bough blossomed per placed seed (at once on Continue, within 10 s of a Place beat), each cluster in sight from the plaza, the boughs' draw calls in the four WP7 views; S-010: the village theme's layer level per fixture and after the Place beat; S-011: the healed states per fixture (at once on Continue), a placement healing within 10 s with its one sound, the lighthouse back to shipped at `nellHome`, the Cairn's night pulse and hum, the heal parts picked by their glow, the main-pass calls of the Woods arena, Peaks arena and Peaks Summit views with every region healed; S-011b: Mote's light
shown and moving on night 0, hidden on night 1 and by day, inside the one sky-sprite draw, the 05:00 day rollover, Hoot's
star line once at night; S-012: each villager's Act I memory line once, never in the same Talk as Shellby's instalment or
Hoot's star line, none before a guardian is calmed; S-013: the starter sword bouncing off a thornvine ring with its line
and the rustle within 8 m, the Shiny Sword cutting it in three hits (the count resetting after 4 s), the gem pouch's 15
gems once, Continue keeping both, and the rings' main-pass calls in the Woods and Shores views; starts from the `tests/fixtures/saves/act1-*.json` fixtures through `G.debug.loadSave`) |
| in `'all'`, M03 | `realm` (`js/debug/tests/realm.js`, S-019 – S-022, §9a.5; CI runs it as three shards, `realm:1/3` to `realm:3/3`, balanced by measured time): terrain, water, Scenery and the world-bound modules rebuild three times with no leaks (`renderer.info.memory` ± 2, as many scene children) and the WP8 / WP9 tests still pass on the rebuilt world; the realm swap (home ↔ sandbox x3, the fast return to the resident parent, no swap during a fight or a chest's beat, dizzy, save and Continue in the sandbox; S-026: a forced portal, `home:well` → the sandbox's north stone, and back home through the walk-in `sandbox:home` after its 1.0 s hold-off; S-027: the sandbox looks like itself, its fog colour ΔE > 10 from home's village fog, a lilac sky and water, the `Sandbox` region card and region music name, slot 0 falling back to home's grass). **The realm gates** (S-022), one set per realm in `REALMS` (a debug realm whose recipe a shipped realm uses has none), generated when the suite registers (home is the baseline), so a realm added to `REALMS` with its 4 `views` gets them with no new test code: `<id>: enter, leave, re-enter with no leaks` (not home; from its parent, three times, memory back within ± 2 and as many scene children, nothing resident); `<id>: spawns and portal exits are walkable` (every `W.spawns` entry, every `W.portals` entry's `back` spawn and, when its realm is in `REALMS`, its paired spawn `to: { realm, spawn }`: `W.walkable` and `W.isReached(W.reach, x, z, false)`); `<id>: no module errors` (no `game.modErrs` entry added in 60 frames there, counted from before entering, since earlier suites provoke one on purpose); `<id>: fog applied` (`scene.fog`, `far` ≤ 300, ≤ 120 for `crown`, `dungeon`, `hollow` and `interior`; S-027: the mid-distance tint the sky applies, `sky.fogTint`, is the realm palette's fog tint for the region under the camera); `<id>: budgets at its 4 views` (every row of `G.debug.perf.views(id)`: main ≤ 200 calls, total ≤ 300, ≤ 1.3 M triangles; the rows go into the result data, so the CI log keeps the numbers) |
| in `'all'`, M05 | `story` (`js/debug/tests/story.js`, S-032b – S-036): a dialogue table entry outranks `lines(S)` and falls back to it when no entry holds; Grumble's handover as the script `handover-woods` (its boxes and end state), a replay from the journal changing nothing, a skip at any point leaving the save of the watched scene, a scene waiting out a fight, a runtime handler for every scene event name; `G.debug.give / items / equip` and a given tool surviving Continue; the `tool` action (no tool: nothing; a planted handler: `EV.TOOL`, hold, release once; the HUD slot and the touch Tool button); item-get beats from `after`, `emit: item` and a skip, once each; the quests (Track on Clover's errand puts its step on the objective line; `G.debug.quest` lists the three adapters); the Lamp Thief (S-090, `duskwick-thief.js`: the knock, the glimpse in both views, in sight from everywhere on the stair's top, the view key, motion comfort, skip, a cut-off, Watch again and a page closed in it, swings and locks, his light and sound, his page) round a stand-in Tower in the sandbox (`thiefTests(arrive)` runs at the real one too). `journal` (`js/debug/tests/journal.js`, S-037a – S-038b; CI runs it at 1280×720, at 390×844 and with `?noassets=all`): opening from L, the pause menu, the map card's `{tabNext}` and touch Notes, and each way back; the Quests tab per fixture, Track and Show on map; the Items tab and equipping; the tab icons and the cover or their fallbacks; the Lore tab's myth, keepsakes and scenes with Watch again (save deep-equal, the journal reopened on its row, disabled when not calm); Ask the Tree's two levels, the marker, and a save left deep-equal; the Bestiary (S-046): ??? until seen, a slime seen at 3 m and poofed ("Poofed × 1", the crayon), Frostbun calmed on `act1-1seed`, the card or its disc; `hud.audit()` clean with it open |
| heavy (run by name) | `probe` (TP arm vs colliders, `{ n }`), `sweep` (perf sweep: 9 locations × 4 directions per view, `{ modes, ms, settle, time }`), `wp1-heavy`, `wp2-heavy` (vm GPU; run at 1920×1080), `wp3-heavy` (`{ n, walks, per, tree }`), `wp4-matrix`, `wp5-heavy` (boss masher check, audio levels), `wp6-heavy` (overlap audit), `wp7-hitch` (run first in a fresh page), `wp7-sweep` (budget gate; `{ modes, locs, dirs, ms, reps, settle, time, gate }`), `wp8-perf`, `wp9-heavy` |

Each test starts from a deterministic state: manual clock, `Math.random` seeded, play with no modal, cutscene or fight,
no enemies, full hearts, noon, FP unless `prepare.view`, default look settings, Pip at `prepare.pose` or `prepare.at`,
render clocks and walk phase at 0. The sound engine draws from its own generator, never `Math.random`: it runs on the
audio clock, so its draws would move the seeded stream by a wall-time-dependent count (#184). After the run the save and
the settings are restored and the session reloads from the save (`{ keep: true }` skips the reload). An area registers
its suites in its own file (a sketch):

```js
export default function register(suite) {
  suite('wp3', [
    ['jump apex 0.85 m', async (t) => {
      t.press('jump'); t.frames(18);
      t.near(t.pl.pos.y - t.W.hAt(t.pl.pos.x, t.pl.pos.z), 0.85, 0.03, 'apex');
    }],
  ], { desc: 'physics', prepare: { view: 'fp', pose: 'spawn', god: true, freeze: true, time: 12, sword: 1, seed: 1, settings: {} }, heavy: false });
}
```

Context `t`: `opts, G, game, D (= G.debug), view, pl, W, ui, input, settings, EV, STEP, THREE, ok(cond, msg, data),
eq(a, b, msg), near(a, b, tol, msg), note(key, value), frames(n, { dt, draw }), press(a), hold(a), release(a), move(x, y),
wait(ms), dlgDone(), events(type), clearEnemies(), resetPlayer(), swing({ type, dist, rel, pitch, alt, face, state,
chainC })`. A test with no checks fails. Gameplay ignores attack / dash / jump for 120 ms after a modal closes: `prepare`
waits it out; a test that closes a modal itself uses `await t.wait(130)`.

Timing checks read real milliseconds and can fail on a loaded machine without a regression: the HUD frame CPU test in
`wp6`, the `wp7-hitch` frame maximum and the `wp2-heavy` viewmodel GPU time. Judge them on an idle machine.

## 18a. Chapter tests (`tests/chapter.mjs`, `tests/lib/chapters.mjs`, `tests/fixtures/chapters/`) — bible: `docs/roadmap/bible/systems.md#test-harness`

One ever-growing playthrough cannot test the whole game in CI, so from S-030 each chapter is played from its own start
save. Numbered 18a so §19 - §20 keep their numbers.

```sh
node tests/chapter.mjs <id>            # one chapter (bun run test:chapter <id>)
node tests/chapter.mjs --group <g>     # every chapter of CI group g, in ORDER.json sequence; an empty group passes with a note
node tests/chapter.mjs --group <g> --shard <k>/<n>   # every n-th of them, from the k-th on
node tests/chapter.mjs --record        # plays the story's chapters in a row and writes the chain of saves anew (below)
```

`ch0` is `tests/playthrough.mjs` (home's Act I, unchanged), run as a child process. Any other id reads its spec,
`tests/fixtures/chapters/<id>.json`:

```json
{ "id": "sandbox", "start": "saves/sandbox-start.json", "realm": "home", "spawn": "tree",
  "steps": [ { "do": "realm", "id": "sandbox", "spawn": "centre" }, { "do": "use", "id": "sandbox:home" } ],
  "expect": { "flags": { "debug:sandboxVisited": true }, "realm": { "id": "home" } } }
```

The runner puts the `start` save (relative to `tests/fixtures/`) in `localStorage` before any page script runs, boots
`?debug=1&nolock=1&fixed=1`, Continues from the title, takes the manual clock without redraws, goes to `realm` /
`spawn` and runs the steps through `G.debug` and the real frame loop:

| Verb | Does |
|---|---|
| `talk { npc, boxes, says }` | stands in front of the NPC (`G.debug.standAt`), keeps the aim on its face until it is the Use target, presses interact and reads every box, or only `boxes` of them; a dialogue of its own that is open already (a new game's intro) goes on. `says`: the text id the first box must be |
| `use { id }` | a portal id: a walk-in one warps Pip onto it, a `use` one is aimed at and Used, then the swap is waited out; otherwise an interactable (a shell, keepsake, reason or chest id, or `<kind>[:<n>]` for `sign`, `door`, `chest`, `well`, `pedestal`), aimed at, Used and read through. Starseeds put on the pedestal are waited for: up to the Tree's word, or to the ending |
| `warpTo { anchor }` | `G.debug.warpTo`: a spawn, `npc:<id>`, `arena:<id>`, `portal:<id>`, `tile:<col>,<row>` of a dungeon's or a house's map, `site:<name>` (`W.sites`, on its own floor), a reason or thornvine id |
| `realm { id, spawn }` | `G.debug.realm` |
| `killBoss { key }` | `G.debug.killBoss(key)`: the fight, the win and, for a first win, the handover skipped |
| `flag { key, value }` | `G.debug.flags.set` |
| `wait { s }` | `s` seconds of sim time (`G.debug.advance`, no draws) |
| `scene.skip` | waits up to 10 s for a skippable scene, skips it, reads what dialogue is left |
| `card { es }` | waits up to 30 s for an act's card, whose second line must read `es`, and closes it with a press |
| `see { boughs, layer, windows, hour }` | what the world shows: the Great Tree's boughs in blossom (these and no others), the music's layer, the isles' windows at that hour (`{ <land>: 1 lit, 0 dark }`; the clock is put back) |
| `assert { cond }` | a `js/cond.js` condition (§12a) on the live save |
| `lamps` | on Duskwick: `G.debug.duskwick.lightAll()`, every stilt lamp that is dark kindled by a real Use (S-091b) |
| `sail { id }` | from this land's jetty the whole way: Use on the bollard, land `id` on the chart, Yes, the crossing (S-091) |
| `give`, `tool` | fail as not supported yet: the steps that need them add them |

At the end the game saves and the saved state is compared with `expect` (`flags`, `items`, `quests`, `seeds`,
`collect`, `realm`, `lanterns`; `compareExpect`), one line per mismatch. A run fails on a mismatch, a failed step, a
`game.modErrs` entry, a page or console error or a failed request; on failure `test-results/chapter-<id>.png` and
`.json` hold the screenshot and the step log. A passing run writes its end save to
`test-results/chapters/<id>-end.json`, and fails if the committed end save differs from it in any field
but `px`, `pz`, `facing`, `pitch`, `playTime` and `tod`, which vary from play to play (`saveDiff`, `PLAY_FIELDS`). One browser per run (the Machine invariant): a group's chapters share it, each in
a fresh context.

More fields of a spec (S-069): `new: true` (ch1): no save, Enter is New Game, and what that makes must be the start save (`freshState`) in every field. `runs: [{ id, steps, expect }]` in place of `steps` and
`expect`: several plays from the one start save, each in a fresh context (`act1-orders`: Frost → Sea → Woods and Sea → Woods → Frost, so that with ch2-ch4 each Catcher is once the first,
the second and the third; after the n-th Starseed `calm:<id>` is n, Shellby tells `inst:n`, that seed's own bough blossoms and the music is at layer n). `story: false`: no part of the chain. `startWith`: what
the start save has instead of the end save it is a copy of (ch6: 18:30). A scene that starts by itself as the session begins, and a new game's intro, are left to the steps.

**The chain rule** (`tests/chapters.test.js`, part of `bun test`): `ORDER.json` lists every chapter once, in play order,
starting with `sandbox` and `act1-orders`, which are no part of the story and chain to nothing (`ch0` is not in it); `GROUPS.json` puts each in exactly one of the six CI groups (`act1`,
`act2a`, `act2b`, `act3`, `finale`, `post`); every spec is well formed and its start save loads; and for consecutive
chapters the first one's committed end save (`tests/fixtures/chapters/<id>-end.json`) equals the next one's start save
on `flags`, `items`, `quests`, `seeds`, `collect` and `realm`, so the chapters chain into one game, from New Game on. Each start save is that end save whole, but for its `startWith`.
Whatever moves what a chapter leaves in the save (a new flag, a reward, a save version) fails a play or the chain (not yet what the last chapter leaves: its end save is committed once a chapter follows it): `node tests/chapter.mjs --record` writes every end and start save anew, and their diff is what to review.

**To add a chapter**: (1) its spec `tests/fixtures/chapters/<id>.json`; (2) its id in `ORDER.json` in story order and in its act's group in
`GROUPS.json`; (3) its start save in `tests/fixtures/saves/`: any save under that name, then `node tests/chapter.mjs --record` puts the previous chapter's end there and beside the specs
(`tests/quests.test.js` lists every save fixture with its `mq-act1` step, so add it there too); (4) `node tests/chapter.mjs <id>` and `bun test tests/chapters.test.js`. CI's `E2E chapters` jobs run group `act1` in two shards and `act2a` (from `ch8` on) in a third
(S-067, S-069) and pick it up: a chapter never adds a CI job, the first chapter of another group adds a row (`tests/chapters.test.js` holds ci.yml to every chapter once).

## 19. Known limits

- TP camera: with Pip's back flush against a wall, a cliff or the altar he is dithered or hidden (the view ahead stays
  clear); in dense woods Pip sometimes stands under the crosshair; a few pull-ins of up to ≈ 0.8 m in one frame remain in
  natural walks, and the sideways slide starts at full speed. On a portrait phone Pip is ≈ 22 % of the screen height
  (28–36 % elsewhere). A tree whose trunk is beside the camera loses its canopy to the cutaway and shows a bare trunk.
- "Camera drifts behind Pip" pauses while an enemy is within 10 m, and with the stick held diagonally Pip runs a wide
  curve (≈ 9 m radius) as the camera follows.
- FP eye on rough slopes: the smoothed eye trails the feet by up to ≈ 0.2 m on the steepest paths, and its vertical
  acceleration there (p95 ≈ 7.9 m/s²) is above the feel target of 4.
- On a landscape phone the FP sleeve runs out under the Roll button (the paw itself clears every button).
- Boss balance is tuned for the wooden sword; with the Shiny Sword fights are shorter and a player who never dodges
  wins about two in three.
- `W.reach` is a 1 m grid; Pip's continuous walkability lets walks follow thin bands a few metres past it (≤ 5.4 m in
  300 000 random steps); no sequence break was found.
- `G.debug.perf` and the `sweep` suite measure one repetition per view; `wp7-sweep` takes the minimum of three medians.

## 20. History

Starseed Isle began as a cute top-down 3D adventure with a three-quarter overhead camera. It was converted to a
first-person game with an over-the-shoulder third-person view in a foundation phase (clock, events, module host,
settings, view system, input with pointer lock, debug API, test runner) followed by nine work packages built in parallel
(WP1 camera feel and cinematics, WP2 hands and Pip's body, WP3 movement and collision, WP4 combat and targeting, WP5
actors and audio, WP6 HUD, menus and touch, WP7 rendering performance, WP8 atmosphere, WP9 world content) and two rounds
of integration fixes and playtests. Module names (`wp1-feel` …), test suites (`wp1` …) and `docs/wp/WP1.md … WP9.md`
keep those numbers. The detail files record each round's measurements and decisions; they cite the design proposals
(as arch / feel / art §n), cross-area contracts (C1–C18) and evidence files under `S/…` (the scratch directory of the
build session), none of which are part of the repository. Decisions that differ
from the original plan and are kept on purpose: the ending looks up with FOV +8°; the TP lock boom grows +2.0 m during
Frostbun's leap; one swing-magnetism table for both views; boss HP doubled (48 / 48 / 50) with every big attack taking
half a heart; passive enemy contact does not hurt; tree LOD over 38–48 m; dynamic resolution scales the main pass, not
the canvas; the sky drawn in the main scene at depth 1; fog full by 270 m; the lighthouse on the beach by Pinch's cove.
