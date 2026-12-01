# Progress

Dated close-out entries, newest first: the steps a milestone closed, its measured numbers (budgets per view, precache,
save size), its hours and its test results. Each `chore: close Mxx` and `perf: checkpoint n` step appends one entry in
the format of [bible/charter.md#progress-template](bible/charter.md#progress-template).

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
