# Progress

Dated close-out entries, newest first: the steps a milestone closed, its measured numbers (budgets per view, precache,
save size), its hours and its test results. Each `chore: close Mxx` and `perf: checkpoint n` step appends one entry in
the format of [bible/charter.md#progress-template](bible/charter.md#progress-template).

## 2026-12-22 · M07 Abilities and the dungeon engine closed (S-048 - S-055, S-158a)

- **State: on `main`, closed.** S-048 - S-052b came through PR #183, S-053 as a direct commit (`9b3ae85`), S-054, S-158a and
  this close-out as direct commits (`9b3ae85..56ad534`). CI on `56ad534` passed, 12 of 12 jobs (run 51110804649; the
  longest, `realm-1`, 11.3 min), and Pages deployed it (run 51110804706)
- Steps: S-048 (#187), S-049 (#191), S-050 (#193), S-051 (#195), S-052a (#197), S-052b (#199), S-053 (`9b3ae85`), S-054
  (`6089771`), S-158a (`6252540`), S-055 (this close-out); splits: S-052 → S-052a/S-052b (planned in INDEX), S-158 →
  S-158a (here) / S-158b (M18); fallbacks used: `wall_stone`, `wall_brick` and `wall_moss` were painted by the fallback
  generator; the kit, the house furniture and the sled's models are code-built
- Hours: engine +0 h; Sledding +0.3 h by its milestone's estimate (steps/M05-M08.md; not timed: one ride is 14.3 s at
  par); cumulative 4.3 h (an estimate, as before S-078b); INDEX target 4.0 h (its M07 row counts no play for S-158a);
  CANON §11 bucket(s): activities
- Realms: shipped home, cloudbell; still hidden sandbox, sandbox_gates, sandbox_dungeon, sandbox_cottage (all `debug:
  true`). No home door leads anywhere yet
- Machine: hardware WebGL (`INPAGE_GPU=1`, AMD Radeon RENOIR through ANGLE), 1920 × 1080, noon, dynamic resolution off.
  The laptop was short of memory and busy all along (about 1 GB free, 9 GB swapped, load 5-8): calls and triangles do
  not depend on that, **times do** and read high
- Dungeon and cottage (`G.debug.perf.views`; no shadow pass indoors, so main and total differ by the FP hands' 5 calls).
  Budget 120 calls, 150 k triangles:

  | View | `sandbox_dungeon` FP main / total, tris | TP calls, tris | `sandbox_cottage` FP main / total, tris | TP calls, tris |
  |---|---|---|---|---|
  | 0 | 40 / 45, 24.2 k | 53, 55.3 k | 24 / 29, 12.2 k | 32, 37.5 k |
  | 1 | 28 / 33, 19.2 k | 39, 51.0 k | 22 / 27, 11.6 k | 36, 44.6 k |
  | 2 | 25 / 30, 23.3 k | 37, 55.3 k | 21 / 26, 14.6 k | 31, 46.4 k |
  | 3 | 51 / 56, 26.8 k | 61, 58.6 k | 27 / 32, 23.7 k | 40, 56.3 k |

  - genMs (compile included; budget 150 ms): `sandbox_dungeon` in the page 30.4 ms first, then 4.0-11.8 ms; in `bun`
    15-30 ms first, then 2.4-9 ms. `sandbox_cottage` in the page 8.7 ms first, then 2.1-2.8 ms
  - Round trip sandbox → `sandbox_cottage` → sandbox (`realms.last.ms`, five): in 429 ms the first time (its shaders),
    then 192-275 ms; **out 9.8-12.8 ms** (limit 100 ms; the resident sandbox, nothing generated). `sandbox_dungeon`: in
    2.9 s the first time in a page, then 213-271 ms; out 15-27 ms
- Budgets, the other realms (worst view per realm, FP / TP):
  - home, fresh save (`wp7-sweep`, 9 places × 4 directions): calls main 194/200, total 228/230; tris main 1.04 M/1.04 M,
    total 1.18 M/1.19 M (all `arena-woods-S`); 59.9 fps or better in all 72 views; main-pass GPU median view 8.3/8.0 ms,
    worst 12.8 ms (`woods-W`) / 10.9 ms (`arena-woods-S`), worst 90th percentile 14.1/11.6 ms. Against M06: calls the
    same, main-pass triangles +0.08 M and over the 1.0 M target (hard limit 1.3 M total), GPU times over the 8.5 / 11 ms
    targets on this loaded machine. M07 draws nothing on a fresh home; between the two sweeps came the baked props,
    Pip's gear, the villagers' painted rigs and the KTX2 terrain
  - home after the ending, with the sled run (18 places × 8 directions; in brackets the same view without the run): main
    over 200 in five views: FP `run-55` NW 204 (202), FP `arena-peaks` W 203 (200), TP `arena-woods` S 205 (205), TP
    `run-40` NW 205 (203), TP `run-55` NW 202 (200). Totals at most 234, triangles at most 1.20 M. The run adds at most
    5 main calls (FP) and 6 (TP) to any view
  - cloudbell: main 72/81, total 91/95, total tris 0.41 M/0.44 M. sandbox: 27/37, 37/43, 0.09 M/0.12 M. sandbox_gates:
    14/24, 21/27, 0.06 M/0.09 M
  - swap (`realm` suite, 1920 × 1080, two rounds): home → cloudbell 1.8 and 3.8 s (0.77 and 0.74 s at 1280 × 720 on the
    same branch earlier that day), back 75-76 ms; home → sandbox 196-204 ms, back 64-69 ms
  - **home's genMs has grown by the sled run's search and is over its limit cold**: `generateWorld(7151)` in `bun`
    0.87-1.32 s cold (the limit is 1.2 s) and 0.38-0.50 s warm, of which `placeCourses` is 0.55-0.70 s and 0.24-0.29 s;
    without that pass 152-192 ms warm. M06 measured 343 ms cold, 166 ms warm, on a quieter machine. The search runs
    whenever home is generated: the first visit, after a change to the worldgen code, or without IndexedDB (later boots
    read the stored world). Its course is always the same on the shipped seed: the next step that touches it should make
    it cheaper. A quieter run measured 0.85-0.89 s cold, against 0.39-0.41 s on `main`
- Precache: core 30.4 MB (194 files; the tool's limit is 40 MB since the owner's `3c137fb`, the charter still says 30);
  bundle sandbox 291.4 KB
- Save: v8 (no bump in M07; `S.dungeons[id]` is R12's shape); fixture `act1-bloomed` 0.66 KB compact (895 B as stored)
- Tests, local, before the push. On the final code: `bun test` 744 pass, 0 fail; on the GPU `tools` 4/4 and `dungeons` 32/32, `realm`
  27/27, `act-home` 16/16, `story bosses species journal journal-layout` 45 passed and **1 failed** (`bosses`, S-045
  "dizzy toast matches the after-spot respawn"; the same failure is in the GPU logs of clean `9b3ae85`, and the test
  passes in software WebGL, which CI uses); smoke, the Pages build, pwa and playthrough pass. Just before the last small
  fixes to the sled run's texts and the `clear` door by a boss room, on the GPU: `smoke`, `look`, `feel-basic`,
  `save-migrate`, `wp1`-`wp9` and `act1` (125 + 53 + 143) pass. Earlier on this branch: `wp7-sweep` 1/1 at 1920 × 1080,
  chapters `sandbox` and `ch0`, opening and skyride, and every CI group in software WebGL, all pass. `dungeons` unsplit
  ran past the suite's 20 minutes on two cores (18 passed, none failed), so CI runs it in two shards; here the shards
  took 768 and 1102 s, on a laptop measured 2.75 times slower than a CI runner
- Art: no brief batch scheduled (the next is S-063); assets added by the milestone: three wall textures, the torch
  flame, the plate decal, the dungeon item icons
- Notes: reconciliations R10 (dark rooms at ambient 0.22), R11 (`wall_*_hd` keys) and R12 (`S.dungeons[id]`, chests in
  `S.chests`) are folded into dungeons and systems; R17 of steps/M18-M20.md (Sledding's geometry, Frostbun is he) was
  already applied by S-158a. ARCHITECTURE gains §9b "Dungeons and interiors", with the authoring guide (§9b.10) and
  every compiler and solver message (§9b.6), and §9c "Abilities and gates". The guide was tried by building a four-room
  dungeon from it, with six planned mistakes (a wrong box, a wrong id, a key behind its own lock, no lever, a wrong
  size, a wrong solution step), through the realm suite and a played solution; the dungeon was then removed. That and
  writing the tables found **two bugs, both fixed with a test**: an exit past a pit or a stair warp got a ramp carved
  through the map (ten bible maps draw one), and a `clear` door between two wave rooms never opened. The charter's glossary gains the
  dungeon items and Sledding's names. Known gaps, listed in §9b.6: the solver accepts a key held by Pip's own weight on a plate; a missing wall compiles. The owner
  agreed to the sled run's start and its 0.6 m of noise on 2026-12-22 (atlas-home decision 38)

## 2026-12-22 · S-158a Sledding: views over the main-pass target (M07 still open)

- Main-pass calls on a bloomed island with the sled run drawn (`INPAGE_GPU=1`, 1280 × 720, noon, no critters, eight
  directions per place; without the run in brackets): FP `arena-peaks` W 203 (200), FP on the run at 55 m facing NW 204
  (202), TP at 40 m 205 (203) and at 55 m 202 (200). The target is 200. Every total is at most 234 (300).
- Done, in the order of charter #budgets-over: (1) cull: each half shows only from 40 m, its strip, flags and post each
  only while the camera faces them, ink lines within 8 m; the run adds 2 calls to these views and 3 in the arena. (2)
  The flags are instanced, eight to a half. What is left is the strip, the flags and the post, one call each.
  The next checkpoint should take a few calls off the Peaks themselves: these views stand at 200-203 without the run.

## 2026-12-12 · M06 Combat frameworks: archetypes, bosses, bestiary closed; perf checkpoint 1 (S-040 - S-047)

- Steps: S-040 #164 (PR #165), S-041 #166 (PR #167), S-042 #169 (PR #170), S-043 #171 (PR #172), S-044 #173
  (PR #174), S-045 #175 (PR #176), S-046 #177 (PR #178), S-047 #181 (this checkpoint); S-040 - S-046 are on `main`
  (S-041 - S-046 through umbrella #168); splits: none; fallbacks used: none (the nine bestiary cards are painted)
- Hours: +0 h this milestone (engine and a journal tab: no new play); cumulative 4.0 h (an estimate, as before S-078b);
  INDEX target 4.0 h; CANON §11 bucket(s): none
- Realms: shipped home, cloudbell (`hidden: false`, the owner's PR #180); still hidden sandbox (`debug: true`)
- Machine: hardware WebGL for the first time (`INPAGE_GPU=1`: ANGLE on OpenGL ES 3.2, AMD Radeon RENOIR, the charter's
  development laptop), 1920 × 1080, noon, dynamic resolution off, no menu open. Calls and triangles do not depend on
  the GPU; GPU times are each view's best of two or three sweeps (the iGPU shares power with the CPU, and other agents'
  test runs loaded it: a single run moved the same view by up to 5 ms)
- Budgets (worst view per realm, FP / TP): home: calls main 196/200, total 230/229; tris main 0.96 M/0.96 M, total
  1.08 M/1.09 M (all `arena-woods-S`); main-pass GPU median 7.3/7.3 ms (`woods-S`), 90th percentile 7.6/9.1 ms
  (`woods-S` / `arena-peaks-N`), median view 5.3/5.8 ms; 59-62 fps in all 72 views. cloudbell (`realm` suite,
  `perf.views`): calls main 72/80, total 91/94; tris main 0.29 M/0.31 M, total 0.41 M/0.43 M. sandbox: calls main
  25/34, total 34/39; tris total 0.08 M/0.10 M. Every view is within budget; one boss-fight frame was not (below), and
  was fixed by instancing projectiles (charter #budgets-over step 2)
  - The WP7 sweep (`wp7-sweep`, 9 places × 4 directions per camera): against M01, FP `arena-peaks-W` is 195 main calls
    (200), and FP `arena-woods-S`'s main-pass triangles are 0.96 M (1.05 M, over the 1.0 M target then): the owner's
    perf commit `7e04098` (terrain index LOD, welded scatter, cached LOD proxies) paid for the art pass `0776d89`
  - Boss fights (`bosses-perf`, new: `fight(t, id, 6)` with `G.debug.seed(3)`, 30 s = 1,800 steps each, Pip still and
    watching, one frame in 15 drawn; the same seed still plays out differently from run to run, so each figure is the
    worst of three runs): worst frame calls main / total, tris total: Grumble Shroom FP 66/101, 0.49 M; TP 80/111,
    0.52 M (11-13 tells, up to two summoned Shroomlets); Frostbun FP 174/205, 0.75 M; TP 199/224, 0.81 M; Captain Pinch
    FP 89/117, 0.45 M; TP 195/219, 0.87 M. Before the fix, Captain Pinch's TP bubble volley reached 205 main calls (229
    total): each bubble was a mesh and an outline hull, 2 calls, so 6-9 bubbles added 12-18 calls toward the island;
    every projectile kind is now one instanced mesh and one instanced outline, 2 calls whatever the count.
    `Boss.update` CPU per step: median 0.0 ms and p95 0.1 ms (`performance.now` steps 0.1 ms in the page), mean
    0.011-0.023 ms, worst single step 2.3 ms (Grumble Shroom, FP; 6.0 ms in a run before the fix)
  - Journal (`wp6-heavy`, new: act1-bloomed, 600 real frames per tab, HUD CPU = `ui.frame` + `ui.menuInput`): Quests,
    Items, Bestiary and Lore each p50 0.0-0.1 ms, p95 0.2 ms, max 0.3-0.4 ms; long tasks 0 on every tab
  - genMs (`bun`, six in a row): home `generateWorld(7151)` 343 ms cold, 166 ms warm (median of five); cloudbell
    `generateRealm('cloudbell')` 8.3 ms cold, 4.2 ms warm; in the page 3.8-9.3 ms
  - swap (hardware WebGL, `realms.last.ms`, after the fix): home → cloudbell 789 / 698 ms (world 425 / 401 ms, warm-up
    327 / 278 ms; within the charter's 1.5 s, over the 0.5 s desktop figure M03 and M04 quoted from the bible);
    cloudbell → home (resident parent) 29 / 27 ms; home → sandbox 94 / 85 ms; sandbox → home 28 / 29 ms. Memory back to
    347 geometries, 50 textures, 56 scene children after each round trip (the six projectile batches, built at boot,
    are 6 of each; 341 / 50 / 50 before the fix)
- Precache: core 26.1 MB (538 files, limit 30.0 MB; `node tools/build-pages.mjs`: 540 site files); bundles sandbox
  2.8 KB (cloudbell has no bundle: its art ships in core)
- Save: v8 (no bump in M06: S-046's `S.bestiary` was already in v8); fixture `act1-bloomed` 0.66 KB compact (895 B
  as stored)
- Tests (local, one `agentctl heavy` each): bun test 550 pass (11.5 s); pwa pass (195 s, the build as above); smoke
  pass (75 s); playthrough pass (175 s); in-page (software WebGL) `story` 10/10, `bosses` 5/5, `species` 11/11,
  `journal` 15/15, `journal-layout` 5/5 (188 s together), `wp5` 34/34 (35 s); after the projectile fix `wp5` 34/34,
  `bosses` 5/5 (one of three runs failed Grumble's summon sequence with an extra leading `walk`; the test drives the
  simulation only), `wp7-hitch` 1/1 (no new shader programs), `species` and `story` pass, bun test 550 pass (9.1 s);
  run after `species` and `story` in one page, `realm`'s rebuild test reads 3 geometries fewer than its base, with or
  without the fix (333 vs 336 before it), and passes alone; on the GPU at 1920 × 1080 `wp7-sweep`
  1/1 (four sweeps, 118-234 s), `bosses-perf` 1/1 (10 s; three runs after the fix), `wp6-heavy` 3/3 (53 s), `realm`
  18/18 (15 s); the two new heavy
  tests pass in software WebGL at 1280 × 720 too (`wp6-heavy` 3/3 in 221 s, `bosses-perf` 1/1 in 10 s); chapters `sandbox`
  pass (25 s; M06 added none). The rest of the CI matrix is gated by CI on the close-out PR
- Art: no brief batch scheduled (the next is S-063); assets added none
- Notes: reconciliations R1 (creatures `#bestiary`: `S.bestiary = { <key>: n }`), R2 (creatures: `card_boss_shroom`,
  `card_boss_crab`, `card_boss_frost`) and R18 (systems `#journal`: Clover's crayon tip after the first poof or calm)
  applied; creatures gains `### The six home species (shipped)` with an `enemy-<name>` anchor and a `####` entry per
  species (charter's links to them now resolve). ARCHITECTURE gains §10.7 "How to add a species" and §10.8 "How to add
  a boss"; DESIGN §14 gains a Checkpoint 1 column. Fixed: projectiles are drawn per kind as one `InstancedMesh` and
  its outline (`js/entities.js` `projBatch`; the boot warm-up shows one of each kind so the programs compile). `tests/inpage.mjs` gains `INPAGE_GPU=1` (hardware WebGL; CI stays on
  SwiftShader), `INPAGE_JSON=1` (the results file on a pass) and `INPAGE_OPTS` (a heavy suite's options), and logs
  the WebGL renderer. Owner commits off the plan since M04, which moved these numbers: `7e04098` (boot, worldgen,
  shader, CPU and UI perf: terrain index LOD, cached LOD proxies, the shadow-map cache, the pause-menu render hold,
  dynamic resolution), `c321b80` (a test purge: `bun test` 800 → 529 tests, `tests/docs.test.js` and
  `dialogue-port.test.js` deleted, so the docs test and its `ALLOW_PENDING` list are gone), `4d06d90` (CI trimmed to 8 jobs; the sandbox chapter
  left CI) and `0776d89` (Nori's sky ride, Cloudbell Gardens, the village market and a storybook art pass, held under 200k
  triangles by `eddcc4a`). The checkpoint's GPU figures are the first on hardware; M03 and M04's swap times were
  software WebGL

## 2026-12-05 · M04 Realm engine II: saves, conditions, portals, palettes, bundles, chapters closed (S-024 - S-031)

- Steps: S-024 #101 (PR #102), S-025 #103 (PR #104), S-026 #149 (PR #150), S-027 #152 (PR #153), S-028 #154 (PR #155),
  S-029a #156 (PR #157), S-029b #158 (PR #159), S-030 #160 (PR #161), S-031 #162 (this close-out); S-024 and S-025
  are on `main` (umbrella #100, filed early per INDEX §1.8), the rest stacked in umbrella #151; splits: S-029 →
  S-029a/S-029b (planned in INDEX); fallbacks used: none (no art: the sandbox's `sandbox_lilac_hd` is a procedural
  2.8 KB texture, and every manifest key now has a `FALLBACKS` row)
- Hours: +0 h this milestone (engine only: nothing changes for the player); cumulative 4.0 h (an estimate, as before
  S-078b); INDEX target 4.0 h; CANON §11 bucket(s): none
- Realms: shipped home; still hidden sandbox (`hidden: true, debug: true`). Every home portal (`home:well`,
  `home:cottage1`-`5`, `home:lighthouse`, `home:miso_back`, `home:windmill_gate`) stays hidden: none of their realms is
  in `REALMS` yet
- Budgets (worst view per realm, FP / TP; the `realm` suite's budget gates, 1280 × 720, software WebGL): home: calls
  main 171/170, total 202/197; tris main 0.87 M/0.85 M, total 0.93 M/0.91 M (all at `views[2]`; identical to M03:
  palettes, realm music and the portal pass cost home nothing); sandbox: calls main 25/32, total 34/37; tris main
  0.11 M/0.14 M, total 0.13 M/0.15 M
  - genMs sandbox 3.5-14.3 ms in the page (`realms.last.genMs`, eight swaps); home's `generateWorld(7151)` not
    re-measured (M04's only generation change is the `placePortals` post-pass, whose prints are frozen)
  - swap home → sandbox (`realms.last.ms`, eight swaps in the `realm` suite): 3.1-11.7 s in software WebGL, the WP7
    warm-up of the new view (`warmMs`) again over 96 %; generation 3.5-14.3 ms and `setWorld` 3.7-19.4 ms. As at M03,
    the bible's ≤ 0.5 s desktop budget assumes a GPU; perf checkpoint 1 (S-047) measures it on hardware
  - swap sandbox → home (the resident parent, `genMs` 0): 55-99 ms (seven returns)
  - memory: home ↔ sandbox x3 back to 299 geometries, 53 textures, 44 scene children; the `sandbox: enter, leave,
    re-enter` gate 298 / 53 / 44 after each round (S-027's warm-up round trip made it order-independent: the unsharded
    local run is clean)
- Precache: core 26.8 MB (462 files, decimal MB, limit 30.0 MB; `node tools/build-pages.mjs`: 464 site files, 26.9 MB);
  bundles sandbox 2.8 KB (1 file, limit 2.5 MB). `test:pwa` cached the bundle on entry, replayed it offline and copied
  it forward on an update
- Save: v8 (S-024; no other bump in M04); fixtures `tests/fixtures/saves/` (as stored: compact JSON): `act1-fresh`
  0.49 KB, `act1-1seed` 0.56 KB, `act1-2seed` 0.59 KB, `act1-3carried` 0.64 KB, `act1-bloomed` 0.66 KB,
  `sandbox-start` 0.49 KB (S-030, a copy of `act1-fresh`); `v7-act1` 0.48 KB and `v6-bloomed` 0.68 KB migrate to v8
- Tests (local, one `agentctl heavy` each; wall times include waiting for the heavy slot, which another job held for
  part of the run): bun test 720 pass (170 s); pwa pass (456 s); smoke pass (540 s: core, keys, pad); playthrough pass
  (902 s); opening pass (1693 s); in-page `realm` 26/26 (3129 s, of it 518 s running), `act1` 28/28 (195 s), `core`
  (smoke look feel-basic combat-basic interact-basic save-migrate) 54/54 (388 s), `wp9` 24/24 (327 s), `wp6` 50/50
  (115 s), `wp5` 35/35 (57 s), `wp8` 7/7 + 7/7 + 7/7 (187 s, 198 s, 112 s); chapters `sandbox` pass (29 s, 7 steps,
  expect holds), `ch0` pass (201 s). The rest of the CI matrix is gated by CI on the close-out PR
- Art: no brief batch scheduled (the next is S-063); assets added `assets/realms/sandbox/` (one procedural texture,
  2.8 KB, S-029a)
- Notes: reconciliation R10 applied: `atlas-home.md#placePortals` now uses the systems portal ids and realm ids (as
  `js/content/portals.js` already did since S-026), with a note mapping the interior sections' older `home_*` names;
  systems `#realm-registry` gains `lighthouse` and `#portal-table` a `home:lighthouse` row (`flag:lanternGot`,
  S-075). The memory-flag spelling is settled as `mem:<n>` (story.md's): systems `#flags` renamed its row and the
  registry dropped `memory:*`, so S-190's R3 (steps/M21-M23.md) is already done. `letter:<n>` / `letter.<n>` stay both
  registered: steps/M30-M33.md R2 settles that one. ARCHITECTURE gains §12a "Conditions and effects" and §18a "Chapter
  tests", the save rules for new state in §12, the home portal records and how to add a portal in §9a.6, §9a.7 "Look
  and sound per realm", and core vs bundles in §14.5; §5's `EV.PORTAL_SEEN` row now has `realm`. DESIGN unchanged (no
  player-facing change; its §15 already covers v8). `tests/docs.test.js` `ALLOW_PENDING` loses `story.md ->
  atlas-home.md#shellbys-bench` (atlas-home gains its `### Shellby's bench` entry)

## 2026-12-04 · M03 Realm engine I: many lands, one at a time closed (S-016 - S-023)

- Steps: S-016 #132 (PR #133), S-017 #135 (PR #136), S-018 #137 (PR #138), S-019 #139 (PR #140), S-020 #141
  (PR #142), S-021 #143 (PR #144), S-022 #145 (PR #146), S-023 #147 (this close-out); all stacked in umbrella #134;
  splits: none; fallbacks used: none (no art: the sandbox's loading card uses the boot card's backdrop, `load_sandbox`
  does not exist)
- Hours: +0 h this milestone (engine only: nothing changes for the player); cumulative 4.0 h (an estimate, as before
  S-078b); INDEX target 4.0 h; CANON §11 bucket(s): none
- Realms: shipped home; still hidden sandbox (`hidden: true, debug: true`: entered only through `G.debug.realm`,
  `?debug=1&realm=sandbox` or its Continue on a `?debug=1` load)
- Budgets (worst view per realm, FP / TP; `G.debug.perf.views` at noon, 1280 × 720, software WebGL, from the `realm`
  suite's budget gates): home: calls main 171/170, total 202/197; tris main 0.87 M/0.85 M, total 0.93 M/0.91 M (all at
  `views[2]`, the Shores path); sandbox: calls main 25/32, total 34/37; tris main 0.11 M/0.14 M, total 0.13 M/0.15 M
  - genMs home (`generateWorld(7151)`, `bun`, median of 5 after one warm-up): before S-016 244.7 / 246.9 ms, after
    216.2 / 210.3 ms (two back-to-back pairs, PR #133: about −33 ms); at this close-out 289 ms (runs 362, 312, 289,
    210, 208 ms, on a loaded machine: the last two match the S-016 figure). genMs sandbox: 2.5 ms median (`bun`,
    runs 2.5-5.8 ms); 2-18 ms in the page (`realms.last.genMs`)
  - swap home → sandbox (`realms.last.ms`, the `realm` suite's six swaps): 1.3-17.7 s in software WebGL, of which
    the WP7 warm-up of the new view (`warmMs`) is over 96 %; generation 2-18 ms and `setWorld` 3-21 ms. The bible's
    step-7 budget (≤ 0.5 s on desktop) assumes a GPU; software WebGL compiles every shader on the CPU. It was not
    measured on a GPU here, and no gate checks it; perf checkpoint 1 (S-047) should measure it on hardware
  - swap sandbox → home (the resident parent, `genMs` 0): 55-112 ms (`return to the resident parent is fast`: < 300 ms)
  - memory after three swaps home ↔ sandbox: 299 geometries, 53 textures, 44 scene children, equal to before the first
    swap; the `sandbox: enter, leave, re-enter` gate 301 / 53 / 44 before and after each of its three rounds
- Precache: core 25.5 MiB (457 files precached, 458 site files; `node tools/build-pages.mjs`), +0.1 MiB since M05 (the
  `js/realms/` modules, `js/world-view.js` and `js/perf/locations.js`); bundles none yet
- Save: v8 unchanged (M03 writes `S.realm = { id, spawn }` with a non-home id only after a debug swap into the
  sandbox); fixtures `tests/fixtures/saves/` unchanged by M03
- Tests (local, one `agentctl heavy` each; wall times include waiting for the heavy slot): bun test 653 pass (93 s);
  pwa pass (138 s, 457 files precached); smoke pass (522 s); playthrough pass (198 s); opening pass (79 s); in-page
  `realm` 20/20 (429 s, and 20/20 again in 462 s with the data lines), `act1` 28/28 (187 s), `core` (smoke look
  feel-basic combat-basic interact-basic save-migrate) 54/54 (65 s), `wp4` 43/43 (469 s), `wp7` 22/22 (120 s), `wp8` 7/7 + 7/7 + 7/7 (170 s, 206 s, 115 s), `wp9` 24/24
  (197 s); chapters n/a (S-030). The rest of the CI matrix is gated by CI on the close-out PR
- Art: no brief batch scheduled (the next is S-063); assets added none
- Notes: no reconciliation is due at this close-out (R10 is S-031's, R11 needed no edit). ARCHITECTURE gains §9a
  "Realms" (numbered 9a so §10-§20 keep their numbers): the realm contract with the home-only anchors a `RealmWorld`
  leaves unset, `REALMS` fields, `generateRealm`, how to add a recipe, teardown and the resident set, the swap's steps
  and refusals, `EV.REALM` and the debug hooks; §2, §12, §17 and §18 point to it. DESIGN §15's save note says the
  sandbox is debug-only. `W.regions` and `W.palette` are documented as reserved for S-027. `tests/inpage.mjs` now prints
  a passing test's `data` too, so the CI log keeps the realm gates' budget rows and swap times (ARCHITECTURE §18 already
  said so; only failures printed it). CI's `realm` job is now two shards, `realm-1` / `realm-2` (`realm:1/2`, `realm:2/2`;
  locally 10/10 in 252 s and 10/10 in 160 s): whole, it took 12-23 min on CI and timed out at the 20 min suite limit
  on this close-out's first run, past the 15 min mark ci.yml had set for sharding it. `tests/docs.test.js`
  `ALLOW_PENDING` unchanged

## 2026-12-03 · M05 Story systems: dialogue, scenes, items, quests and Hoot's Field Notes closed (S-032a - S-039)

- Steps: S-032a #105 (PR #106), S-032b #107 (PR #108), S-033a #109 (PR #110), S-033b #111 (PR #112), S-034 #113
  (PR #114), S-035a #115 (PR #116), S-035b #118 (PR #119), S-036 #120 (PR #121), S-037a #122 (PR #123), S-037b #124
  (PR #125), S-038a #126 (PR #127), S-038b #128 (PR #129), S-039 #130 (this close-out); S-032a - S-034 are on `main`
  (umbrella #100, with the owner's scene hardening fix `c7c5824`), the rest stacked in umbrella #117; splits: S-035 →
  S-035a/S-035b (INDEX now 416 steps); fallbacks used: none (`icons_journal` and `ui_journal_cover` were generated in
  S-037b; their glyph and CSS-spread fallbacks are tested with `?noassets=all`)
- Hours: +0 h this milestone (quality of life: a journal, hints and replays, no new play); cumulative 4.0 h (an
  estimate, as before S-078b); INDEX target 4.0 h; CANON §11 bucket(s): none
- Realms: shipped home; still hidden none (no realm engine yet: M03 and the rest of M04 come after M05)
- Budgets: no rendering changed (the journal is a DOM card over a paused world; scenes reuse the shipped shots). HUD CPU
  per frame with the journal open, 600 real frames on `act1-bloomed` at 1280 × 720 (software WebGL, `performance.now`
  in 0.1 ms steps): `ui.frame` median 0.1 ms, p95 0.2 ms, the same as the same run with the journal closed (median 0.1
  ms, p95 0.2 ms); the journal's own `ui.menuInput` median 0.0 ms, p95 0.1 ms. The `wp6` HUD budget test (p95 ≤ 0.3 ms)
  passes. genMs and swap: not re-measured (one realm, no world passes added)
- Precache: core 25.4 MiB (449 files; `node tools/build-pages.mjs`), +0.5 MiB since M02 (S-024 and S-025, then
  M05's text, dialogue, scene, item, quest and journal modules and its two journal images, 130 KB); bundles none yet
- Save: v8 (S-024; M05 writes `S.items`, the flags `equip`, `track`, `scene:<id>` and `seen:<entry id>`, and reads
  `S.quests` for data quests, none shipped yet); fixture `act1-bloomed` after a Continue and a save: 0.7 KB (707 B, v8);
  fixtures `tests/fixtures/saves/` unchanged by M05 (S-024 added v7-act1 and moved the act1 ones to v8): v6-bloomed
  1.0 KB, v7-act1 0.6 KB, act1-fresh 0.6 KB, act1-1seed 0.8 KB, act1-2seed 0.8 KB, act1-3carried 0.9 KB, act1-bloomed
  0.9 KB
- Tests (local, one `agentctl heavy` each; wall times include waiting for the heavy slot): bun test 612 pass (75 s);
  pwa pass (449 files precached); opening pass (desktop and a 390 × 844 touch phone); playthrough pass (206 s); smoke
  pass (core, keys, pad; 499 s); in-page `story` 11/11, `journal` 17/17 at 1280 × 720, 17/17 at 390 × 844 and 17/17
  with `?noassets=all`, `act1` 28/28, `wp5` 35/35, `wp6` 50/50, `wp9` 24/24; chapters n/a (S-030). The rest of the CI
  matrix is gated by CI on the close-out PR
- Art: no brief batch scheduled (the next is S-063); assets added 2 (`icons_journal` 68 KB + its JSON,
  `ui_journal_cover` 62 KB, S-037b)
- Notes: reconciliations R3 (systems `#scenes`: story's seven step kinds, skip 0.8 s), R4 (story `#act-I` and the
  systems quest table: `mq-act1` with `talk`, `seeds`, `bloom` and the shipped `done` conditions `seeds>=3` and
  `ending`), R5 (systems `#journal`: `{tabPrev}` / `{tabNext}`) and R7 (systems `#items-tools`: the ring with the second
  equippable tool, `equip` = 1-10) folded into the bible; R6 needed no edit. DESIGN §9 gains §9.1 "Hoot's Field Notes"
  (the "no quest log" pointer is gone) and §5 the journal's controls; ARCHITECTURE gains §15a-15f (text tables,
  dialogue, scenes, items and tools, quests, journal), `EV.QUEST` / `EV.SCENE_END`, the `journal` action and the
  content lint's rules. `tests/docs.test.js` `ALLOW_PENDING` unchanged (none of the four anchors was listed). The
  content lint runs in CI's `unit` job as part of `bun test`. Story's other `q:` quest ids (`q:ch7` ...) are left for
  their own reconciliations (M09-M12 R1, M21-M23 R2). `tests/chapter.mjs` and `tools/hours.mjs` do not exist yet; no act
  card exists yet

## 2026-12-01 · M02 Act I deepened closed (S-008 - S-015)

- Steps: S-008 #77 (PR #78), S-009 #81 (PR #82), S-010 #84 (PR #85), S-011 #86 (PR #87), S-011b #88 (PR #89),
  S-012 #92 (PR #93), S-013 #94 (PR #95), S-014 #96 (PR #97), S-015 #98 (this close-out); splits: none; fallbacks
  used: `card_fx_glowmoss` (S-011) is on its F-canvas fallback (never generated); `tree_blossom_cluster` (S-009) has
  its webp; the boughs, the glow-moss, the spring, the thornvine ring and the gem pouch are code-built, their GLB slots
  (`tree_bough`, `heal_glowmoss`, `heal_spring`, `thornvine_ring`, `home_gem_pouch`) briefed in `briefs/batch-01.md`
- Hours: +0.7 h this milestone (an estimate, as before S-078b: three instalments and the memory lines to hear, a bough,
  a music layer and a healed region to see per seed, four thornvine caches to find and cut); cumulative 4.0 h; INDEX
  target 4.0 h; CANON §11 bucket(s): Act I main path, exploration
- Realms: shipped home; still hidden none (no realm engine yet, S-016 - S-031)
- Budgets (main-pass calls, from the M02 steps' own measurements at the WP7 views, not measured again here; noon,
  1920 × 1080, software WebGL): FP `arena-peaks-W` 204 in the `act1-bloomed` fixture before any S-011 part (200 in
  `act1-fresh`, as M01); the boughs add 0 at the arenas and at most 4 in the village views (S-009, culled past ~90 m
  from the trunk); the healed parts add 0 at FP `arena-peaks-W` and 2 facing the spring (S-011); `arena-woods-S` is at
  the 200 cap and the thornvine rings keep every Woods and Shores view ≤ 200 with ≤ 4 added (S-013, `act1` budget test);
  the sky-isle light adds no draw (S-011b, 135 calls on and off). genMs and swap: not re-measured (one realm; the passes
  added are `placeThorns` and entry 9 of `placeReasons`)
- Precache: core 24.9 MB (421 files; `node tools/build-pages.mjs`); bundles none yet
- Save: v7 unchanged (M02 writes only `S.flags` keys: `inst:1-3`, `mem:<npc>:1`, `seen:hoot.star`, `clock.day`,
  `gate:home:thorn-<region>`, and `S.chests['home:thorn-<region>']`); fixtures `tests/fixtures/saves/` unchanged:
  v6-bloomed 1.0 KB, act1-fresh 0.5 KB, act1-1seed 0.6 KB, act1-2seed 0.7 KB, act1-3carried 0.7 KB, act1-bloomed 0.7 KB
- Tests (local, one `agentctl heavy` each): bun test 335 pass (54 s); pwa pass (138 s); smoke pass (472 s); opening
  pass (82 s); playthrough pass (184 s, with the new Act I assertions); in-page `act1` 28/28 (182 s), `wp4` 43/43
  (40 s), `wp5` 35/35 (46 s), `wp7` 22/22 (149 s), `wp8` 7/7 + 7/7 + 7/7 (161 s, 203 s, 111 s), `wp9` 24/24 (207 s),
  `core` 53/53 (65 s); chapters n/a (S-030). The rest of the CI matrix is gated by CI on the close-out PR.
- Art: `briefs/batch-01.md` (9 briefs, S-014); assets added 1 (`tree_blossom_cluster` webp, S-009)
- Notes: reconciliations R4-R8 folded into the bible (atlas-home `#placeThorns`, story `#healed-regions` and
  `#memory-lines`, art-audio `#home`), systems `#save-where` and its flag families now use `inst:1` and
  `gate:home:thorn-woods`; R9 is recorded in DESIGN §9a. DESIGN gains §9a "Act I" (numbered 9a so the many DESIGN §14
  references stay right) and the gem economy note: fixed sources 470 → 530 on 7151 (the gem chests total 150 there and
  100-300 on other seeds). `tests/docs.test.js` `ALLOW_PENDING` unchanged (none of the five anchors was listed). The
  playthrough now places one seed per pedestal visit; the Place beat ends on the Tree's line, which a test must read
  through. `tests/chapter.mjs` and `tools/hours.mjs` do not exist yet, so there is no chapter chain or modelled hours to
  check; no act card exists yet.

## 2026-11-27 · M01 Canon in the repo; the Catchers hand over closed (S-001 - S-007)

- Steps: S-001 #56 (PR #57), S-002a #60 (PR #61), S-002b #62 (PR #63), S-002c #64 (PR #65), S-003 #66 (PR #67),
  S-004 #68 (PR #69), S-005 #70 (PR #71), S-006 #73 (PR #74), S-007 #75 (PR #76); splits: S-002a/S-002b/S-002c;
  fallbacks used: none (the two S-004 decals were generated; the four reason models are code-built, their GLB slots
  commented out)
- Hours: +0.3 h this milestone (an estimate, as before S-078b: three reason props to look at, three handover scenes
  and the post-fight talks); cumulative 3.3 h; INDEX target 3.3 h; CANON §11 bucket(s): Act I main path
- Realms: shipped home; still hidden none (no realm engine yet, S-016 - S-031)
- Budgets (worst view per realm, FP / TP; `G.debug.perf` at noon, 1920 × 1080, software WebGL, the arenas measured
  in the fight phase): home: calls main 200/197, total 231/223 (`arena-peaks-W`); tris main 1.05 M/0.87 M
  (`arena-woods-S` FP / `arena-shores-N` TP), total 1.15 M/0.96 M; genMs home 1172 ms cold, 423 ms warm (`bun`, five
  `generateWorld(7151)` in a row); swap n/a (one realm)
  - The four WP7 views (no `REALMS[home].views` until S-022; the worst direction of four `perfLocations` per site):
    `village-N` 129/136 main, 174/177 total · `arena-woods-S` 194/58, 228/88 · `arena-peaks-W` 200/197, 231/223 ·
    `arena-shores-N` 184/186, 214/212. Against `5a58c02` (main with S-004, the last recorded numbers) every view is
    within 5 calls except TP `arena-woods-S`, which is −56: that third-person camera settles differently from run to run
    (62, 114 and 58 on three builds with no change near it). Against `b79d73d` (before M01) the reason props add +6
    (`arena-woods-S` FP) and +7 (`arena-peaks-W` both cameras), as S-004 recorded; the handovers add nothing.
  - For perf checkpoint 1 (S-047): FP `arena-peaks-W` is at the 200 main-pass target, and FP `arena-woods-S` is over
    the 1.0 M main-pass triangle target (1.05 M; 1.06 M before M01, so not new). Both are under the hard limits.
- Precache: core 24.8 MB (418 files; `node tools/build-pages.mjs`); bundles none yet
- Save: v7 (S-003: `flags`, backup key `starseed-isle-save-v2-bak`); fixtures `tests/fixtures/saves/` v6-bloomed 1.0 KB,
  act1-fresh 0.5 KB, act1-1seed 0.6 KB, act1-2seed 0.7 KB, act1-3carried 0.7 KB, act1-bloomed 0.7 KB
- Tests (local, one `agentctl heavy` each): bun test 307 pass (52 s); pwa pass (130 s); smoke pass (455 s); opening
  pass (75 s); playthrough pass (176 s); in-page `act1` 8/8 (41 s), `wp5` 35/35 (47 s), `wp9` 24/24 (202 s), `core`
  53/53 (63 s); chapters n/a (S-030). The rest of the CI matrix is gated by CI on the close-out PR.
- Art: no brief batch scheduled (the first is S-014); assets added 2 (`reason_tally` 12 KB, `decal_snow_cradle` 7 KB,
  S-004)
- Notes: reconciliation R2 closed (systems `#save-v7` now gives the v7 migration's contents); R1 was already applied
  to INDEX's S-003 row and the bible before S-001. `tests/docs.test.js` `ALLOW_PENDING` unchanged (13 entries, none
  touched by M01). `tests/chapter.mjs` does not exist yet (S-030), so there is no chapter chain to check; no act card
  exists yet. M01 calls the next milestones should know: the handover objective reads "Talk to <Catcher>" after a
  mid-scene save (S-005); the lighthouse reason items follow the landmark's model transform (S-004); the bloom
  watchers' Grumble mark moves 2.5 m to (−9.5, −4.5) on 7151 to keep 3 m of room (S-006).
