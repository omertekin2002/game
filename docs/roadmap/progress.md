# Progress

Dated close-out entries, newest first: the steps a milestone closed, its measured numbers (budgets per view, precache,
save size), its hours and its test results. Each `chore: close Mxx` and `perf: checkpoint n` step appends one entry in
the format of [bible/charter.md#progress-template](bible/charter.md#progress-template).

## 2026-12-25 · M12 Duskwick and chapter 8: Act II opens (S-087b - S-094)

- **State: closed: every step is in, S-087b the last of them.** PR: #206 (merge `9fbab0b`) · CI: run 51806877880, 33 of 33 jobs green in 9.8 min, longest job 9.6 min (`duskwick-4`), 120 job-minutes · Pages: run 51808347567. On the live site a save from the end of chapter 7 continues, sails to Duskwick (828 ms of work) and finds everybody there, with no error. Its first CI run (51805077407) failed two of 33 jobs: the warm-up at the jetty began five heavy steps early on a machine whose steps are short, and the autosave fell into a test of Kinako's absence. After an independent playtest eight findings were looked into and seven mended (`1e480b8`, `3bfafb4`, `7d012b3`, `a7a849e`).
  *(whoever opens and merges the PR fills these in)*
- **S-087b, built after the close-out: the first voyage finds its shaders ready.** Development laptop's GPU, 1920 × 1080, each page in a browser of its own that starts at the Great Tree, nothing else in the queue; before and after in turns:

  | Work of a voyage home → duskwick (limit 1,500 ms) | before | after |
  |---|---|---|
  | the first in a page | 2,306-2,800, median 2,400 of six | **789-835, median 811** of ten, by the chart or straight away |
  | the same, sailing 0.7 to 3.3 s after he reaches the jetty | 2,277-2,374 of three (after 1.5 s) | 790-880, median 809 of fourteen |
  | every later one | 1,312-1,460, median 1,416 of six | 616-706, median 633 of ten |
  | the page takes a World from the worker | - | 8-15 (it made it in 640-860) |
  | the card is up | 4.0 s | 4.0 s |

  *At the jetty, on foot* from the beach to the bollard by the keys, twelve pages in each camera: **one frame of 13,721 over 16.8 ms, of 33.4**, and the longest slice of a page 5.5-9.7 ms (the step asked for 12, and for no frame over 33). All is ready 3.2 s after he comes near, 320 ms of work in all; the sea chart takes the rest, in 0.9-1.2 s with four or five frames of 33 to 50 ms while nothing on it moves.
  Before the step's reviews 10 walks of 28 lost a frame or two of 33 ms and the longest slice was 20.1: only a Pip put at the bollard had lost none. Three things mended it: the long builders let go in between (`inSteps`), a slice begins nothing further after 2 ms, and every program whose link takes the driver 20 ms or more waits for the chart. With other programs taking a tenth of the machine the walks before the third still had single frames of 50 and 67 ms; none has been measured since.
  With the processor held to a quarter of its speed the page draws at 30 frames a second, and the warm-up still shows: 10 to 20 frames of 50 to 83 ms a walk on three pages and 107 on a fourth, where the whole walk was slower (the step's review counted 10 to 15 before these changes, and 0 or 1 on the code before S-087b)
  *Which*: 27 programs were compiled by the first swap and 25 by every later one; now 1, a 2 ms shadow variant. Either half alone was not enough: the worker's World with a cold swap 1,623-1,707, the warm-up with the World made by the page 1,559-1,618.
  Home again 1,331-1,395, 1,471-1,542 before (not this step's). The built site does the same: 818-827 and 656-672 ms in three pages, and one frame of 33 ms lost on four walks
- Steps: S-088 (`93192b2`), S-089 (`02dd7b5`), S-090 (`1308bc0`), S-090b (`26c02cf`), S-091 (`0bac320`), S-091b (`e59e115`), S-092 (`2947bcb`), S-093 (`c3b1c1a`), S-093b (`d5e8208`), S-094 (`04a4134`, the close-out), S-087b (`0159787`). S-089 and S-090 were built ahead and came with M11's branch; S-093, S-090b and S-093b were built beside the rest and joined in `0838b7c`, feat/m11 in `242836f`;
  reviews fixed in `8bd8659`, `5e89fdb`, `b0a3cdc`, `0207228`, `e48b949`, `6b61867`, `d8f2e7f`, `37fbb38`, `b26c00d`, `bae8243`, `75b7df6`. Splits: S-091b, S-090b, S-093b and S-087b, as planned. Fallbacks used: none for the pictures; every new 3D thing is built in code and waits for its GLB (brief batch 04)
- Hours: **+1.2 h modelled** (`node tools/hours.mjs`), and M11's 1.6 h on Duskwick, which nobody could reach before: **+2.8 h open to players**, where the plan had 2.0. Cumulative **9.1 h modelled**, all of it open (plan: 10.0). By bucket: main story 5.56 h (Act I 3.31, Interlude 1.58, Act II 0.66), side stories 0.33, optional dungeons and Hollows 0.70, exploration 1.24,
  collectible hunting 0.54, activities 0.63, post-game 0.07, 100 % 9.08 h. The whole plan models at 91.4 h (floor 90; `tests/hours.test.js` green). CANON §11 buckets this milestone adds to: main story, optional dungeons and Hollows, exploration.
  **Under the plan by more than 25 %**: chapter 8's main path is 0.66 h of its 1.0 h, because the Lamp Round takes about 8 minutes (a script walking straight: 65 s and a 17 s scene) where every land's set piece was to take 15 to 25 (story.md decision 40 leaves it to the owner)
- Realms: shipped `duskwick` (from `ch7` on) with `hollow_duskwick_1` and `hollow_duskwick_2`, beside home, cloudbell, `nook`, `under_roots`, `hollow_home_1`, `hollow_home_2`, `lighthouse`, `puddles_grotto`. Still hidden: sandbox, sandbox_gates, sandbox_dungeon, sandbox_dark, sandbox_cottage (`debug: true`). No land is half built.
  **Release check** on all seventeen committed saves and the end saves of ch5 to ch7: Duskwick is open on the chart from chapter 7's end on and fog before it; with every story flag set and the Lamplighter's Chart in hand Pinewhistle, Archwater, Threemills and the five lands after them are fog and cannot be sailed to; `act1` is the only act card.
  `world-prints.json` is as on `main`, `duskwick.json` as M11 froze it; the prints of home's two Hollows changed with their second stage, as S-093b asks (old saves keep what they had)
- Machine: hardware WebGL (`INPAGE_GPU=1`, AMD Radeon RENOIR through ANGLE), 1920 × 1080, dynamic resolution off; the views and voyages below are the join's (`35578c6`), the GPU times `bae8243`'s, best of four rounds on a quiet machine. Nothing since then draws anything new
- **Duskwick with its people, the boat and creatures about**, before and after the Lamp Round, at noon and at 22:00 (budget 200 main, 300 total, 1.3 M; M11's numbers for the bare land in brackets):

  | View | FP main / total | TP | Triangles, total | GPU median, FP · TP |
  |---|---|---|---|---|
  | 0 the jetty, over the town | 114 / 164 (90 / 125) | 122 / 165 (100 / 130) | 0.46 M | 4.96 · 5.79 ms |
  | 1 the Tower from the saddle | 73 / 97 (70 / 91) | 80 / 101 (80 / 98) | 0.18 | 3.49 · 3.88 |
  | 2 across the lagoon from the west | 127 / 160 (102 / 128) | 127 / 154 (109 / 131) | 0.48 | 4.90 · 5.51 |
  | 3 the isle from the Tower's ledge | 100 / 122 (93 / 112) | 99 / 115 (92 / 107) | 0.37 | 3.95 · 4.39 |

  Over a grid at 22:00 in third person, 8 ways each: the town (72 places) at most **146 / 185**, at the jetty's head, (-20, 140) looking south-east; the whole isle (85 places) 143 / 176. No 90th percentile was taken. 23 of 24 instanced types. Coverage: 73 land cells, 55 by a find, 12 by a view, 2 by a path, 4 (5.5 %) by a filled curio; 106 points of interest (68 wanted)
- The two Hollows (budget 120 calls, 150 k triangles, both cameras): `hollow_duskwick_1` 43 / 52 main calls (FP / TP), 59 k triangles; `hollow_duskwick_2` 36 / 44, 56 k. The other realms are as M11 measured them
- **genMs** (limit 1,200): duskwick 628-777 in the page. **Swaps** (limit 1,500): home → duskwick 616-706, the first in a page 789-880, home again 1,331-1,395, under a card that stays 4.0 s (S-087b, above; before it 1,360-1,540, 2,300-2,320 and 1,260)
- Precache: core **28.4 MB** (221 files; the charter's 30), 28.1 after M11; left out of the first download 5.3 MB in 24 files. Bundles: duskwick 1.96 MB (31 files), under_roots 0.65, sandbox 0.29 (limit 2.5)
- Save: **v9**, unchanged. Fixtures, compact: a new game 0.6 KB, the end of chapter 7 1.96 KB, of chapter 8 2.49 KB, the largest (`v8-ch7`, migrated) 2.65 KB
- Economy (`tests/economy.test.js`): shipped 1,215 gems and 136.5 of drops for 1,310 of things to buy, **103.2 %**: a warning (under 105) and not a failure (under 90), as R41 has it, because Kinako's 700 gems of goods come before the isles that pay for them. By the end of Act Two, as built, 1,125 for 1,310. The whole plan 119.7 %
- Tests, local, on the final tree (`75b7df6`; after it only documents): `bun test` **1,697** pass (121 s); the Pages build and pwa; smoke, with and without art; the playthrough (134 s), the opening, the sky ride; on the GPU, several jobs at a time, `duskwick` 22 + 22 + 22 + 23 = **89**, `travel` 35, `travel-layout` at 1920 × 1080 and 390 × 844, the counters' part of it at 320 × 568 and 667 × 375,
  `realm` 48, `dungeons` 67, `bosses` 23, `tools` 15, the core suites with `wp1`-`wp3` 126, `wp4`-`wp7` 150, `wp8`, `wp9` and `act1` 53, `collect` 62 at 1920 × 1080 and 62 at 390 × 844, `story` 19 and `species` 23, `wenna` 35 with `wenna-layout` 5 (also at 390 × 844 without art and at 667 × 375), `journal` 17 with `journal-layout` 9 (the same two sizes), `act-home` 16;
  all eleven chapters: `ch1`-`ch7`, `act1-orders`, `sandbox` (125 s) and **`ch8`** (28 s); the chain of saves holds (`ch7-end` is `ch8-start`). In software WebGL, as on GitHub: the voyage tests of `travel` (its shards 1 and 2 of 6).
  One of them failed at first, under a load of 12: `duskwick` "there and back" took 2.3-3.1 s for a swap; alone it passes (1.33-1.39 s of 1.5). **Not run**: the heavy suites
- CI: 33 jobs (6 `e2e`, 24 `inpage`, `unit`, `pwa`, `playthrough`): `duskwick-4` and `chapters 3` are new, all green on GitHub; the times of some `duskwick` tests in `tests/inpage-times.json` were guesses until they have
- Art: [briefs/batch-04.md](briefs/batch-04.md), 36 briefs (6 folk and a lamp, 2 creatures, 9 of Duskwick's landmarks, houses and small things, 13 of the Lamplighter kit, 6 pieces of the Hollows); every slot was tried with a GLB. Pictures added in M12: `portrait_wick`, `portrait_flick`, `portrait_kinako`, `horizon_home` and two rows of `icons_items`, 0.22 MB.
  Never painted: the turnaround sheets of Granny Wick, Flick and Kinako
- Notes: R14, R15, R16, R26, R36, R37, R38 and R41 are folded into the bible ("reconciled S-094"; R36 since S-087, R40 too). DESIGN has "Act Two: The Dimming" (§9b), a page for Duskwick (§11b) and what stands on every land (§11c); ARCHITECTURE "Where chapter 8 lives" (9a.12) and the rig families (10.6). Names: rows for the Wicklings, the Long House, the bazaar pier, the Hollows' rooms.
  The 190 new texts were read; one was changed ("cozy", the in-game spelling, in the Sizzle Beetle's page).
  **Trying a GLB in each of batch 04's slots** found four things, mended here: a generator's textured GLB was passed over in silence by 21 slots (`tools/kit_mesh.mjs` makes what they read; `tests/kit-mesh.test.js`), Mote's face showed white under his hood, his jam jar was inked black and its test looked for the wrong ink, the chimney had a brief and no slot.
  **Owner decisions**: none new. Open, on their defaults: the names (CANON §15), R42 (the Interlude against 1.5 h), the length of the Lamp Round and of later set pieces (story.md decision 40).
  Known gaps: nobody has played M12 by hand with touch or a pad, or listened to `candleFwup`, `wingBuzz`, `lampNote`, `doorOld` and `bazaarBell` in place; Lamp Log 2, the acorns and six chests wait for later tools and chapters, in plain sight; the first voyage without `KHR_parallel_shader_compile` (no browser of ours) still links its programs under the card

## 2026-12-24 · M11 Travel and the Duskwick land (S-080 - S-087); perf checkpoint 2

- **State: closed.** PR: #205 (merge `fedb804`) · CI: run 51755048850, 31 of 31 jobs green in 7.6 min, longest job 7.5 min (`duskwick-1`), 94 job-minutes; its first run failed on two tests' own measuring (a time limit for a GPU held to software drawing; draw calls counted on an unsettled frame) · Pages: run 51756160878.
  *(whoever opens and merges the PR fills these in and puts "closed" here)*
- Steps: S-080 (`d6fb143`), S-081 (`53ad5cf`), S-082a (`0393fe9`), S-082b (`dbdaaa0`), S-083 (`959c9ff`), S-084a (`2b05a03`), S-084b (`8e80ef6`), S-085 (`c27dd7b`), S-086a (`b131059`), S-086b (`7211447`), S-087 (this checkpoint). On the branch with them, ahead of their milestone:
  S-089 (`02dd7b5`) and S-090 (`1308bc0`) of M12. S-080 and S-082a to S-085 were built ahead on three branches; feat/m10 came in with `a476ce2`. Splits as planned (S-082a/b, S-084a/b, S-086a/b). Fallbacks used: none for the pictures; every 3D thing is built in code and waits for its GLB (brief batch 04, S-094)
- Hours: **+1.6 h modelled** (`node tools/hours.mjs`), all of it Duskwick's exploration and finds, which nobody can reach before S-091: **0 h visible**. Cumulative 7.8 h modelled, 6.2 of them open to players. The plan's budget for M11 was 0 h visible and 2 h for Duskwick in M12.
  By bucket, the game as built, hidden realms included: main story 4.90 h, side stories 0.33, optional dungeons and Hollows 0.16, exploration 1.16, collectible hunting 0.54, activities 0.63, post-game 0.07, 100 % 7.79 h. CANON §11 buckets this milestone adds to: exploration, collectible hunting
- Realms: shipped as M10 left them. New and **still hidden: `duskwick`** (`hidden: true`, S-091 opens it), beside sandbox, sandbox_gates, sandbox_dungeon, sandbox_dark, sandbox_cottage (`debug: true`). **Release check** on the sixteen committed saves and the end saves of ch5 to ch7: the chart shows home and Duskwick in
  fog on every one, and nothing but fog with the Lamplighter's Chart in hand and every story flag set; the only act card is `act1`. What a player gets of M11 is home's five benches, the map's two tabs and travel between benches
- Machine: hardware WebGL (`INPAGE_GPU=1`, AMD Radeon RENOIR through ANGLE), 1920 × 1080, dynamic resolution off. The GPU times ran with no other browser, but other agents' tests loaded the CPU, with which the iGPU shares its power: a single sweep moved the same view by up to 5 ms, so home's are each view's best of three
- **Duskwick** (budget 200 main, 300 total, 1.3 M triangles, both cameras; `G.debug.perf.views`), at noon; at 22:00 the same main pass and up to 6 more in all. The calls are after the review's fixes (133 / 166 before them); the GPU times are the first run's, in a calmer hour than the second (4.6-7.6 median, 8.7 worst p90):

  | View | FP main / total, tris main / total | TP | GPU median / p90, FP · TP |
  |---|---|---|---|
  | 0 the jetty, over the town | 90 / 125, 0.28 M / 0.38 M | 100 / 130, 0.32 / 0.42 | 5.4 / 5.6 · 6.2 / 6.6 ms |
  | 1 the Tower from the saddle | 70 / 91, 0.14 / 0.16 | 80 / 98, 0.15 / 0.17 | 4.2 / 4.6 · 4.3 / 4.4 |
  | 2 across the lagoon from the west | 102 / 128, 0.33 / 0.41 | 109 / 131, 0.36 / 0.44 | 6.0 / 9.4 · 6.1 / 8.3 |
  | 3 the isle from the Tower's ledge | 93 / 112, 0.32 / 0.36 | 92 / 107, 0.31 / 0.35 | 4.4 / 4.5 · 4.9 / 5.0 |

  22 of 24 instanced types. Coverage: 73 land cells, 53 pass by a find, 14 by a view, 2 by a path, 4 (5.5 %, limit 12) by a filled curio; 91 points of interest on 84,860 m² (68 wanted)
- **Home**: the WP7 sweep (`wp7-sweep`, 72 views, noon, best of three, before the review's fixes): main calls at most 181 / 177 (FP `peaks-W`, TP `village-N`), GPU median view 5.2 / 5.5 ms, worst 7.9 (`woods-S`), worst 90th percentile 8.4; 60-61 fps in all. After them, on a busier machine, best of four: 5.5 / 5.9, worst 8.8, p90 9.4, 60 fps.
  Eight of its heaviest views taken in turns on both builds, five times each: level (`woods-S` 8.0 before, 8.2 after; whichever build ran first after a pause was the slower one)
- **The village after chapter 7 was over the target in many views, and is not any more.** The step first measured and mended two views (the plaza due north, Hoot's first easel) and called them the fullest; its review found 80 of 2,512 views over 200 by 22:00, up to **219 / 278**, and up to 206 by noon, from the north side back over
  the village: (24, -11) and (16, -11) to the south-west, (8, -35) and (0, -27) to the south. Now (charter #budgets-over steps 1 and 2: cull, merge; nothing moved or left out): **at most 188 / 242**, 185 / 228 by noon; on a grid in third person at 22:00, 8 ways each, 192 places every 8 m round the plaza and 183 every 16 m over the whole
  island, **none over 191 / 242**. Far ground is drawn up to four chunks at a time (-10 to -14), the cottages and the shop are one shape (-10), a villager in parts or a finch past 30 m is one still shape (-5 to -12), ink past its fade is not drawn, a chest at rest is one shape. Triangles: at most 1.27 M in all (+0.03), from the Woods east.
  Tests: `collect`, the five fullest views; `wp7`, each of the pieces against the picture it replaces
- The other realms, four views in both cameras (worst main calls FP / TP; triangles; worst GPU median / 90th percentile; `genMs`, the median of five in the page):

  | Realm | Calls | Triangles | GPU | genMs |
  |---|---|---|---|---|
  | cloudbell | 70 / 80 | 0.44 M | 5.4 / 8.9 ms | 3.6 |
  | under_roots | 99 / 104 | 89 k | 2.9 / 3.0 | 5.5 |
  | nook | 47 / 59 | 83 k | 3.6 / 3.8 | 1.0 |
  | hollow_home_1 | 36 / 44 | 56 k | 2.9 / 3.1 | 0.8 |
  | hollow_home_2 | 35 / 43 | 55 k | 3.6 / 4.0 | 0.8 |
  | lighthouse | 31 / 47 | 68 k | 4.1 / 4.3 | 1.1 |
  | puddles_grotto | 43 / 52 | 70 k | 3.7 / 3.8 | 1.1 |

- **genMs** (limit 1,200): duskwick 584-770 in the page, median 657 of five; home 458-568, median 520; in Bun, busier, 665 the median
- **Swaps** (limit 1,500 between lands): by the *Dandelion* home → duskwick 1,356 and 1,372 ms of work, home again 1,265 and 1,448, under a card that stays 4.0 s; **the first voyage in a page 2,284 and 1,644, over the limit**, for the shaders and models of a new land (3,801 on a busy machine, the card then 4.5 s). Not mended here: it is **step S-087b**, which S-094 waits for, so before players can sail. Nothing tested these times before the review: `duskwick` 'there and back' now holds a warm page's voyage, `travel` the sandbox's. Without the boat 1,300-1,460 and 1,158-1,312. home → sandbox 127-159, back 34-45.
  **Back from the lighthouse 36-49 ms, 65-88 before** (limit 100): the arenas' vine walls and the sled run keep the shapes they are built from; 22 and 7 ms of it
- **Precache: core 28.1 MB (218 files; the charter's 30)**, 33.4 MB before this step (M10 32.0). Left out of the first download, 5.2 MB in 22 files, all of which still ship: the in-page tests' code (1.29 MB), the eight first ground tiles (2.89: spares since the ktx2 set), two older title paintings (0.95), three faces of Mote that
  nothing shows before S-128 (0.09). Moved: the Nook's two window paintings into `under_roots`. No picture was encoded again. The build warns from 30 MB on and fails at 40, as before. Bundles: duskwick 1.90 MB, under_roots 0.65, sandbox 0.29 (limit 2.5)
- Save: v9, unchanged; the end of chapter 7 is 1.95 KB compact, the largest fixture (`v8-ch7`, much found) 2.65 KB
- Economy (`tests/economy.test.js`): shipped 1,155 gems and 117 of drops for 610 of things to buy, 208.5 %, Duskwick's chests included
- Tests, local, on this step's tree: `bun test` 1,577 pass (127-174 s); the Pages build; pwa; smoke, with and without art; the playthrough, the opening, the sky ride; on the GPU `duskwick` 49, `travel` 33, `travel-layout` at both sizes, `realm` 42, `collect` 62 at 1920 × 1080 and 62 at 390 × 844, `dungeons` 67, `wenna` 35,
  `act1 act-home wp8 wp9 wp5 story` 122, `bosses species tools` 61, `story species journal journal-layout` 68, the core suites with `wp1`-`wp4`, `wp6` 215 (a run of `journal` straight after `wp6` in one page fails one handover test, before this step too; CI never does that); all ten chapters (69 s); `wp7-sweep` three times. Not run then: the other heavy suites, `journal-layout` and `wenna-layout` at CI's phone sizes
- Tests after the review's fixes (2026-12-25): `bun test` 1,577; every in-page suite of CI on the GPU: the core suites with `wp1`-`wp3` 125, `wp8 wp9 act1` 53, `wp4`-`wp7` 150, `story species journal journal-layout` 68, `realm` 42, `duskwick` 49, `travel` 33, `wenna` and `wenna-layout` 40, `act-home` 16, `dungeons` 67, `bosses tools` 38, `collect` 62 at both sizes, the
  layout suites at CI's phone sizes; in software WebGL `duskwick:1/3` (16) and the new tests; smoke with and without art, sky ride, opening, playthrough, pwa, all ten chapters. Heavy: `wp7-hitch` passes; HUD CPU 0.2-0.3 ms (limit 0.3); **the viewmodel's pass 0.35 / 0.36 ms at rest / swinging against 0.3**, twice, with other agents on the machine:
  nothing of this step touches it, and it had not been measured since M01, so it is to be measured again on a calm machine
- CI: 31 jobs (5 `e2e`, 23 `inpage`): `duskwick-1` to `-3` and `travel` are new, all green on GitHub
- Art: no brief batch scheduled (the next is S-094's); M11's pictures are S-080's to S-086b's (`docs/art/prompts.md`), this step made none
- Notes: R7-R13, R17, R20, R29, R32, R36, R39 and R40 are folded into the bible ("reconciled S-087"). ARCHITECTURE 9a.12 "How to build a land" with the table of an isle's passes; DESIGN §9d "Travel" and §14's new column. Names: Duskwick's sites and benches have their glossary rows; the 140 new texts were read, none changed.
  **Owner decisions**: none new; CANON's defaults for the names still hold (M10's note). Known gaps: the first voyage's 2.3 s (S-087b); the evening village has some ten draw calls left in its fullest views, so whoever adds a person or a thing there (Kinako at home, a festival) measures the grid again; nobody has played M11 by hand with touch or a pad;
  running `realm` in one page after `wenna` and `wp7` reads 25 geometries more than its baseline, on the code before this step too (CI gives `realm` pages of its own)

## 2026-12-24 · M10 Collections, hearts and the Completion page (S-071 - S-079)

- **State: closed.** PR: #203 (merge `31aca48`) · CI: run 51638670651, 27 of 27 jobs green in 9.1 min, longest job 8.7 min (`wp8 wp9 act1`), 75 job-minutes · Pages: run 51640127795.
- Steps: S-071 (`f041660`), S-072 (`69e4aa7`), S-074 (`e3db199`), S-076 (`acaab4a`), S-075a (`9edcb4a`), S-075b (`8bdb36c`), S-073 (`f475b00`), S-078 (`1c0b4cd`), S-078b (`7f752d2`), S-077 (`16b931b`), S-079 (this close-out). The first seven were
  built ahead on two branches and joined in `427fa4e` and `822bfe1`; feat/m09 came in with `ce1c134` and `a66405e`; reviews fixed in `997d2ca`, `271863e`, `e906da3`, `f6e4dcf`, `43cf556`, `9a85058`, `0f58a47`, `71d7bf6`, `953479d`, `970c56a`, `bf8a51e`. Splits as planned (S-075a/b).
  Fallbacks used: none for the pictures; every new 3D thing is code-built and waits for its GLB (brief batch 03)
- Hours: **+0.7 h modelled** (`node tools/hours.mjs`: M10 0.65 h), against the plan's budget of +1.0 h; cumulative **6.2 h modelled** (5.5 after M09), where the plan's budgets add up to 8.0 h. That is 35 % and 23 % under them: the budgets were estimates from before the
  model (S-078b). By bucket, the game as built: main story 4.90 h (Act I 3.31, Interlude 1.58), side stories 0.33, optional dungeons and Hollows 0.16, exploration 0.13, activities 0.57, post-game 0.07, 100 % 6.17 h. The whole plan models at 91.55 h (floor 90, `tests/hours.test.js` green).
  CANON §11 buckets this milestone adds to: side stories, optional dungeons and Hollows, exploration
- Realms: shipped home, cloudbell, `nook` and `under_roots` (from I.6), and new `hollow_home_1`, `hollow_home_2`, `lighthouse`, `puddles_grotto`: all four `hidden: false`, each behind a home door that waits for the Lantern. Still hidden: sandbox, sandbox_gates, sandbox_dungeon,
  sandbox_dark, sandbox_cottage (`debug: true`). **Release check** on all fourteen committed saves and the end saves of ch5 to ch7: without the Lantern the lighthouse, the well and both rings are hidden; at the end of chapter 7 the lighthouse is open, the well opens after the first Peek and a ring as its panel sinks; the chart
  shows only fog, with every story flag set too; `act1` is the only act card. `world-prints.json` is as on `main`; the new post-passes `placeHollowDoors` (89, 31) and `placeVistas` (97, 37) moved nothing
- Machine: hardware WebGL (`INPAGE_GPU=1`, AMD Radeon RENOIR through ANGLE), 1920 × 1080, dynamic resolution off. Other agents worked on the laptop all along (load 15-20): calls and triangles do not depend on that, **times do** and read high
- The new realms (worst of the four fixed views, `G.debug.perf.views`; budget 120 calls, 150 k triangles, 150 ms to generate):

  | Realm | FP main / total, tris | TP calls, tris | genMs in the page |
  |---|---|---|---|
  | `hollow_home_1` | 34 / 40, 26.0 k | 44, 56.0 k | 1.9-2.4 (29.7 the first time) |
  | `hollow_home_2` | 35 / 41, 24.6 k | 43, 54.6 k | 1.9-3.5 (17.1) |
  | `lighthouse` | 31 / 35, 27.0 k | 47, 68.2 k | 2.4-3.3 (14.8) |
  | `puddles_grotto` | 47 / 53, 40.5 k | 57, 71.3 k | 2.0-2.7 (7.0) |

  `under_roots` and `nook` as M09 measured them (104 calls, 89.2 k; 51, 79.6 k)
- Home (budget 200 main, 300 total, 1.3 M). After chapter 7, from the plaza due north in TP: 187 / 235 by noon, **201 / 256** at 22:00 (M09: 201 / 255). **New worst view: Hoot's first easel by the Peaks bridge, looking west over the village, at 22:00: 207 / 252 (FP), 206 / 245 (TP)**; noon 193 / 223 and 192 / 218,
  and 190 / 221 on an island that has not bloomed further than Act One. It is the village and the woods in one picture and not the easel, which is one draw. From Hoot's Board at most 200 / 258, from the two rings 196 / 241. At most 1.21 M triangles. A step that touches the village at night should take something out of these two views
- Swaps, on that busy machine, three rounds: into a Hollow 2.49 s the first time in a page (its shaders), then 149-287 ms; into the lighthouse 380, then 181-255; into the grotto 458, then 210-251. **Back home, limit 100 ms: 63-89 ms** from the second round on (the first 93-132). The test of the lighthouse's door (quickest of
  three under 100 ms) failed in two of three full phone-size runs under that load (138 and 197 ms), and passed in the third, in both desktop runs and alone (90.9 ms): little room there
- Precache: core **32.0 MB** (223 files; M09 31.3 MB; the build's limit is 40 MB, the charter still says 30): +372 KB of pictures, the rest code, texts and tests' own realm data; bundles as before (under_roots 580.8 KB, sandbox 291.4 KB)
- Save: **v9** (`collect`, nine maps; the `maxHp` clamp 20 → 32); v6, v7 and v8 fixtures migrate; the end of chapter 7 is 1.95 KB compact (M09: 1.8 KB), a new game 0.6 KB
- Economy (`tests/economy.test.js`): shipped 835 gems and 93 of drops for 610 of things to buy, 152.1 %; the plan 11,480 / 9,590, 119.7 %
- Tests, local, on this close-out's own tree: `bun test` 1,327 pass (73-93 s); the Pages build and pwa; smoke, with and without art; the playthrough; on the GPU `collect` 60 at 1920 × 1080 (201 s) and 60 at 390 × 844 (197 s), `realm` 39 (56 s), `wenna` and `wenna-layout` 39 (199 s), chapters `ch1`-`ch7`, `act1-orders` and `sandbox` (118 s).
  `wp5 act1 story` 63. **Run by the join of M09 (`6c08e05`) and not again**: opening, sky ride, `act1 wp8 wp9` 53, `story species journal` 43, `bosses` 23, `tools act-home` 31, `dungeons` 33 and 34; before that join, `wp1`-`wp7`. This step's game code since then only fills empty model slots. The heavy suites were not run in M10
- CI: 27 jobs (19 of them `inpage`; M09 had 25): `collect` and `collect-phone` are new. Now and then a run of `collect` ended red with every test green, a sketch's request reported as aborted (the test's own frame, mended after the close-out in `c0e5ff6`)
- Art: [briefs/batch-03.md](briefs/batch-03.md) (24 models and 2 pictures); 9 pictures added (372 KB): `icons_collect`, four sketches, the Board's cork, two papers, Puddle's portrait. The turnaround sheets of Nell and the *Dandelion* and an icon for the lily pad were never painted
- Notes: **owner decision 1** (the names): this repository holds no answer of the owner and no council record, so what is on screen is the **CANON §15 default** (Duskwick for Candlecove since 2026-11-22; Wenna, Mote, Starkin, Lamplighters as written). The vision issue's Log needs that line from whoever opens the PR; if an answer
  stands in the issue itself, it wins. Decisions 2 (Shellby wrote the bottle) and 3 (14 hearts, six petals) are applied by default too. R5, R6, R21, R22, R24, R25, R27, R28, R30 and R35 are folded into the bible ("reconciled S-079"). DESIGN has §9c "Collectibles, hearts and completion"; ARCHITECTURE §10.11 says how to add to a kind.
  Trying a GLB in each of the batch's slots found four faults, mended with tests (`js/debug/tests/glb-slots.js`): nothing read the slots of the easel and the Board, the jetty had none, Puddle drowned in his ink line, and ten slots would have been normalised off their places. The tone audit of the 150 new texts changed none.
  Known gaps: `home:v4` waits for its balcony (S-248), so home has three of four vistas; the ending's "100 %" of home needs the Lantern; nobody has played M10 by hand with touch or a pad, or listened to `petalChime`, `plip` and the pencil in place; no villager points to the well; R42 (the Interlude measured against 1.5 h) is the
  owner's to confirm; at 91.6 h the plan is under the 95 h at which CANON §11 names two levers

## 2026-12-24 · M09 The Interlude II: Wenna wakes, Act One's turn ships (S-064 - S-070)

- **State: closed.** PR: #202 (merge `3c9d0fc`) · CI: run 51637872194, 25 of 25 jobs green in 4.1 min, longest job 4.0 min (the playthrough), 54 job-minutes · Pages: run 51638581369.
  *(whoever opens and merges the PR fills these in and puts "closed" here)*
- Steps: S-064 (`48d8ac5`), S-065 (`b29890c`), S-066 (`e9e0aed`), S-068a (`a2e8e42`), S-068b (`6b928bd`), S-067 (`89a9fec`), S-069 (`f2e6dc5`), S-070 (this close-out). The first five were built ahead beside M08 and joined in
  `0e897c6`; reviews fixed in `778a534`, `369bef2`, `74f35e1`, `cd052df`, `4c987fa`, `221318f`, `1740045`, `caf1274`. Splits as planned in INDEX (S-068a/b). Fallbacks used: none for the pictures (eight paintings); Nell, the ducks, the jetty and the
  *Dandelion* are built in code and wait for their GLB (batch 03, S-079)
- Hours: **+3.0 h** by the plan (ch7 2.0 h, home finds and the Nook 0.7 h, I.6 and the new lines 0.3 h; an estimate as before S-078b, nobody has timed it); cumulative 7.3 h visible (INDEX target 7.0 h, and Sledding's 0.3 h, which
  its row does not count); CANON §11 bucket(s): main path Act I and the Interlude, dungeons
- Realms: shipped home, cloudbell, and **from I.6 on `nook` and `under_roots`**: both keep `hidden: true` with `hiddenTill: 'flag:wennaAwake'` (systems decision 49, in place of the plan's `hidden: false`). Still hidden: sandbox, sandbox_gates,
  sandbox_dungeon, sandbox_dark, sandbox_cottage (`debug: true`). **Release check**, on all fifteen start saves and the end saves of ch5 to ch7: the root door and the stair are open exactly when `wennaAwake` is set, and hidden before; the chart
  shows Duskwick in fog on every one, and nothing but fog with the Lamplighter's Chart in hand and every story flag set; `act1` is the only act card and ships with chapter 7; no home print moved (`world-prints.json` is as on `main`). A raw **v6
  bloomed save** Continues into I.6 at 18:00 in the page, and at noon shows "Visit the Great Tree at dusk" and waits
- Machine: hardware WebGL (`INPAGE_GPU=1`, AMD Radeon RENOIR through ANGLE), 1920 × 1080, dynamic resolution off. Other agents worked on the laptop all along: calls and triangles do not depend on that, **times do** and read high
- The village and the Shores (`G.debug.perf.views('home')`, main / total calls, tris main / total; budget 200 / 300, 1.3 M). *After* is the end of chapter 7: Nell home, the jetty built, the *Dandelion* at it:

  | View, noon | before I.6 FP | after FP | before TP | after TP |
  |---|---|---|---|---|
  | village (0) | 173 / 224, 0.80 / 1.01 M | 177 / 228, 0.80 / 1.02 M | 182 / 228, 0.79 / 1.01 M | 179 / 226, 0.78 / 1.00 M |
  | Shores (2) | 173 / 205, 0.87 / 0.96 M | 176 / 207, 0.87 / 0.96 M | 175 / 202, 0.86 / 0.96 M | 180 / 207, 0.86 / 0.96 M |

  - After chapter 7, by night (22:00): village 191 / 251 (FP), 193 / 247 (TP); Shores 190 / 231, 194 / 229; at most 1.04 M. An island that has not bloomed, same hour: at most 167 / 209. So the evening village stands at the 200 line, and
    **one view is over it**: from the spawn due north, TP, 201 / 255 (hard limit 350). Noon there: 187 / 234. The next step that puts anything into the village should take something out of that view
  - From the beach, the jetty and Nell's door, four directions each: at most 183 main and 228 in all by noon, 181 and 240 by night
  - `wp7-sweep` (a fresh save, 72 views, FP / TP): main 181/175, total 213/217; tris main 0.96 M/0.96 M, total 1.12 M/1.15 M; main-pass GPU median view 8.3/10.6 ms, worst 11.8/12.7 ms, and 44 fps in the worst FP view, all on a machine that was running
    two other browser jobs: no lower than that can be said of them
- `under_roots`: with M08's save as M08 measured it, but for the dais view, 2 calls more (the two roots of the story); **on a played-through save** its dais view is 98 / 102, 66.9 k (FP) and 104, 89.2 k (TP), because Pip's Lantern, the lit lanterns and the brass pipe are
  in it. Budget 120, 150 k. `nook`: at most 51 calls, 79.6 k
- Swaps, alone on the machine (four rounds; `main` the same hour in brackets): home → `nook` 1.33 s the first time in a page (1.16), then 164-167 ms (140-157); `nook` → `under_roots` 680 ms first (581), then 190-240 (166-179); back 160-199 (145-168);
  **`nook` → home 50-66 ms** (44-59; limit 100). genMs in the page: `under_roots` 5.8-21.9, `nook` 1.1-15.3
- Precache: core 31.3 MB (211 files; M08 30.9 MB; the tool's limit is 40 MB, the charter still says 30), of which S-064's pictures are 43 KB, S-065's 38 KB, S-066's 17 KB and Nell's portrait 38 KB; bundles as M08 left them (under_roots 580.8 KB,
  sandbox 291.4 KB)
- Save: v8, no bump: flags (`bloomDusk`, `wennaAwake`, `nellHome`, `lanternGot`, `rolloCalm`, `jettyOpen`, `ch7`, `scene:*`, `seen:*`, `met:nell`, `wennaLine`), the quest `mq-ch7`, the item `lantern`; the end of chapter 6 is 1.1 KB compact, of chapter 7 1.8 KB
- Tests, local. This close-out, on its own tree: `bun test` 1,092 pass (52-62 s); the Pages build and pwa pass; smoke, with and without art; opening 90 s; the playthrough 140 s; on the GPU `wenna` 10, 13 and 12 (45 s to 2 min a shard), `wenna-layout` 4
  on the desktop, 4 on an upright phone without art and 4 on one held sideways; chapters `ch1`-`ch7`, `act1-orders` and `sandbox` pass (58 s and 57 s); `act1 wp8 wp9` 53, `story species journal journal-layout` 47, `dungeons` 34 and 33, `realm` 27, `tools act-home` 31,
  `bosses` 23. `smoke look feel-basic save-migrate wp1 wp2 wp3` 125, `wp4`-`wp7` 143, and the sky ride: every group of ci.yml, then, though not in software WebGL. Earlier on the branch, by the steps' own agents and not again: `bosses-heavy` 4, and the two chapter jobs in software WebGL (168 s and 160 s, before `caf1274`)
- CI: 25 jobs (17 of them `inpage`; M08's end had 20): `chapters 1` and `2`, `wenna-1` to `-3` are new; all green in their first run on GitHub
- Art: no brief batch here (M09's models go into batch 03, S-079); 8 pictures added (136 KB). The turnaround sheets `docs/art/ref/nell.webp` and `dandelion.webp` were never painted
- Notes: owner decisions 1 (the names) and 7 (the Act One card) are applied as the bible records them. R1, R2, R3, R18, R23, R27, R28, R31, R33 and R34 are folded into the bible ("reconciled S-070"); of R28 the grotto's own section is left to S-077, which rewrites it. DESIGN has §9b
  "The acts". The tone audit of the milestone's new texts changed two: the notes on Nell's mooring post had double quotes inside the line. There is no docs test since `c321b80`; the old one, run from history on this tree, finds every anchor link between the bible, the steps and the
  briefs sound (what fails in it is its own list of links that were once missing, its count of 416 steps, and batch 02's "Acceptance" fields, as at M08's close). Known gaps: nobody has played it by hand with touch or a pad, or listened to `rootCreak`, `lightOut`, `mote`, `boatBell`, `duckRipple` and Nell's
  reel in place; the jetty's deck leaves 9 cm to walk past Nell; the stone bar of the big door, the wall that can be hopped twice, a GLB root door that does not swing and Sir Rollo's plushie without a shelf are as M08 left them

## 2026-12-23 · M08 The Interlude I: Pip's Nook and Under the Roots built, hidden (S-056a - S-063)

- **State: closed.** On `main` since `40d85e3`, CI green on `02fe0ad` (16 of 16 jobs). The first runs there failed on three faults of the
  tests, not the game: the unit tests' file order (`8ad013e`) and two of Sir Rollo's that relied on real time (`56955e4`, `02fe0ad`)
- Steps: S-056a (`d714371`), S-056b (`f9316d7`), S-057 (`309739c`), S-058 (`41c1947`), S-059 (`25575a3`), S-060 (`48a5448`), S-060b
  (`f164f60`), S-062 (`5d535e7`), S-061a (`80197d1`), S-061b (`fc9b908`), S-063 (`1e607a4`); reviews of them fixed in `c3a22f6`, `747b810`,
  `df3140b`, `bceb078`, `cd218af`, `d4f098a`, the reviews of the whole milestone in `cfa0d36` - `970815b`, smaller faults in `cffbeb8`, `9587409`, `2b2f845`, `2d66e32`; splits as planned in INDEX; fallbacks used: none for the 2D art (twelve paintings), every new 3D
  thing is code-built and waits for its GLB (brief batch 02)
- Hours: 0 h visible, **+3.0 h built** (the plan's figure: ch7 2.0 h, home finds and the Nook 1.0 h; not timed with a player), shipped by M09;
  cumulative 4.3 h visible (an estimate, as before S-078b: M07's 4.0 h and Sledding's 0.3 h); INDEX target 4.0 h; CANON §11 bucket(s): none yet
- Realms: shipped home, cloudbell; still hidden `under_roots` and `nook` (both `hiddenTill: flag:wennaAwake`), sandbox, sandbox_gates,
  sandbox_dungeon, sandbox_dark, sandbox_cottage (`debug: true`). **Release check**: no code outside the debug tests sets `wennaAwake`; on all
  eight save fixtures the root door and the Nook's stair are `hidden`, and none Continues in either realm; in the page there is no door, no prompt and
  nothing solid on a bloomed island (`dungeons`); `tests/playthrough.mjs`, `smoke`, `opening`, `skyride` and
  `world-prints.json` are byte for byte as on `main`
- Machine: hardware WebGL (`INPAGE_GPU=1`, AMD Radeon RENOIR through ANGLE), 1920 × 1080, noon, dynamic resolution off. Other agents worked on the
  laptop all along (load 6-10): calls and triangles do not depend on that, **times do** and read high
- The new realms (`G.debug.perf.views`; no shadow pass indoors, main and total differ by the FP hands' 5 calls). Budget 120 calls, 150 k triangles:

  | View | `under_roots` FP main / total, tris | TP calls, tris | `nook` FP main / total, tris | TP calls, tris |
  |---|---|---|---|---|
  | 0 | 79 / 84, 62.6 k | 85, 84.9 k | 39 / 44, 40.1 k | 47, 65.5 k |
  | 1 | 58 / 63, 39.5 k | 65, 66.8 k | 18 / 23, 23.9 k | 32, 56.6 k |
  | 2 | 46 / 51, 33.1 k | 46, 30.1 k | 19 / 24, 27.2 k | 29, 59.0 k |
  | 3 | 33 / 38, 31.4 k | 34, 28.3 k | 38 / 43, 46.6 k | 49, 79.2 k |

  (`under_roots`: the Drip Hall's dais, the Glow Pit, the Wick Room, the Oil Cellar; `nook`: the entry, the bed corner, the stair, the doorway to the
  Hollow.) Sir Rollo at work in his hall: at most 86 calls and 57 k (FP), 89 and 88 k (TP). `sandbox_dark`: at most 37 calls, 55 k
  - genMs (compile included; budget 150 ms), in the page: `under_roots` 39.1 ms the first time, then 9.7-18.7; `nook` 24.9, then 2.3-9.1. Alone in `bun`
    on the loaded machine `under_roots` settles at 10-15 ms, with single runs of up to 262 ms while it warms up
  - Swaps (`realms.last.ms`, five rounds): home → `nook` 2.18 s the first time in a page (its shaders), then 360-718 ms; **`nook` → home 62.6, 72.9, 73.9,
    84.7 and 108.1 ms** (limit 100 ms: the resident island, nothing generated; the one over is the loaded machine's, but most of the limit is used; the
    test holds the quickest of up to four to it, 68.8 ms in the last run).
    `nook` → `under_roots` 1.05 s first, then 228-330 ms; back 176-344 ms
  - The solver: `under_roots` 519 states, 0.9 s; 11 rooms, 8 counted, 16 beats, 4 compound (R14 asks 12 and 2)
- **Sir Rollo's balance** (`bosses-heavy`, 50 whole fights by scripted players, the same numbers in every run since the page rehearses first, `970815b`): careful, 4 hearts, wooden sword: 20 of 20
  won, 19 inside 45-90 s (59.7-91.6 s, median 71.8 s), at most 1 heart lost; Shiny Sword median 43.05 s (32.5-70.6 s), 10 of 10; never dodging: 3 of 10 won, dizzy after
  71.7 s at the earliest; rematch (6 hearts, Shiny Sword) median 47.9 s, 1.11 × the first fight. The never-dodging row holds because of his
  armour, a rule the spec does not have (creatures decision 41); the numbers of his def are the spec's
- Budgets, home (worst of 72 views, FP / TP, `wp7-sweep`): calls main 194/199, total 228/229; tris main 1.04 M/1.05 M, total 1.18 M/1.19 M (all
  `arena-woods-S`); 59.3 fps or better; main-pass GPU median view 6.9/5.9 ms, worst 13.9 ms (`woods-S`, over the 11 ms target on this
  loaded machine) / 7.6 ms. Calls and triangles are as M07 measured them: M08 draws nothing on a home without `wennaAwake`. `generateWorld(7151)`, side by side with `main` under the same load: no slower (main 0.58-1.63 s
  warm, this branch 0.55-1.38 s)
- Precache: core 30.9 MB (203 files; M07 30.4 MB; the tool's limit is 40 MB, the charter still says 30); bundles under_roots 580.8 KB (8 files; plan 735 KB,
  limit 2.5 MB), sandbox 291.4 KB
- Save: v8, no bump; new keys `S.items.lantern`, `S.abilities.lantern`, `S.dungeons.under_roots`, `S.chests['under_roots:…']`,
  `S.bosses['under_roots:rollo']`, and `owed` in the stored string while a chest's gems lie on the floor; fixture `act1-bloomed` 0.66 KB compact, unchanged
- Tests, local, all on `970815b`, the last commit that changes code: `bun test` 948 pass; on the GPU every in-page group of ci.yml, none failing:
  `smoke look feel-basic save-migrate wp1 wp2 wp3` 125, `wp8 wp9 act1` 53, `wp4`-`wp7` 143, `story species journal journal-layout` 47 (and
  `journal-layout` on a phone without art 5), `bosses` 23, `realm` 36, `tools` 15, `dungeons` 34 and 33, `act-home` 16; `bosses-heavy` 4; with
  `?noassets=all` `tools` 15, `dungeons` 67, `bosses` 23; in software WebGL smoke, opening, skyride, the playthrough and the Pages
  build with pwa pass; chapter `sandbox` passes. `bosses` S-045, which failed on the GPU on `main` too, read the toasts of the
  test before it (mended). `wp7-sweep` was last run on `1e607a4`; nothing since draws on home
- CI time, estimated from local GPU times by the ratios main's last run gave: `realm` n/4 9-13 min, `dungeons` 1/2 10 and 2/2 13, `story-species-journal` 7,
  `tools` 5, `bosses` about 5, the others as on `main` (at most 7.5). Every job within the charter's 15 min
- Art: [briefs/batch-02.md](briefs/batch-02.md) (61 briefs: every model slot of S-051 - S-062); assets added by the milestone: the dungeon's bundle (two wall
  sets, the bud door, the drip, the loading card), two window paintings, two Bestiary cards, Sir Rollo's portrait, the tools' icons
- Notes: reconciliations R8, R9 (Sir Rollo's key, plushie and hall), R13 (the Nook's ids) and R16 (the Dimling's card) are folded into creatures,
  side-content, atlas-home and the index source; DESIGN has §11a "Dungeons". The tone audit of the milestone's 67 new texts changed four: the Hollow's door
  spoke as Pip ("I'll come back …"), who never speaks; Sir Rollo said "Hmph", which is Grumble Shroom's; a hint named the Lamplighters, whom nobody names
  before chapter 8. Trying a GLB in every slot of batch 02 found three faults, all mended with a test: a loaded Lantern stopped its own module every
  frame, a GLB torch had no flame, a GLB wall-lantern once lit was lost in the dark fog. Known gaps: a GLB root door does not swing (S-066 needs its `leaf`), the
  heartwood's veins would not glow over a GLB; a wall of three digits can still be hopped twice (d2 must fix `W.ledge`); the stone bar of the big door is
  spoken of and not drawn (S-104b); a bought Sir Rollo plushie shows nowhere before S-305, Miso says where it waits; nobody has listened to Sir
  Rollo's two sounds; nobody has played it by hand with touch or a pad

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
