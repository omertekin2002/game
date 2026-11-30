// Sanity checks for the content tables in js/data.js. Run with `bun test`.
import { expect, test } from 'bun:test';
import { BOSSES, CATCHER_TALK, CFG, ENEMY, ERRANDS, HANDOVER, HOOT_STAR, INSTALMENTS, MEMORY_LINES, MISO_THORN, NPCS, REASONS, REGIONS, SECRETS, SEED_ORDER, SEEDS, SHOP, errands, reasonFor, shellbyInstalment, hootStar, memoryLine } from '../js/data.js';
import { freshState } from '../js/save.js';

test('every enemy in a region spawn table exists in ENEMY', () => {
  for (const r of REGIONS) {
    for (const [type, weight] of r.enemies) {
      expect({ region: r.id, type, known: type in ENEMY }).toEqual({ region: r.id, type, known: true });
      expect(weight).toBeGreaterThan(0);
    }
  }
});

test('enemy definitions have positive hp and radius', () => {
  for (const [type, def] of Object.entries(ENEMY)) {
    expect({ type, hp: def.hp > 0, r: def.r > 0 }).toEqual({ type, hp: true, r: true });
  }
});

test('shop items have unique ids and positive prices', () => {
  expect(new Set(SHOP.map((s) => s.id)).size).toBe(SHOP.length);
  for (const item of SHOP) {
    expect(Number.isFinite(item.price)).toBe(true);
    expect(item.price).toBeGreaterThan(0);
  }
});

test('each starseed has a boss and a region', () => {
  const regionIds = REGIONS.map((r) => r.id);
  for (const key of SEED_ORDER) {
    expect(SEEDS[key]).toBeDefined();
    expect(BOSSES[key]).toBeDefined();
    expect(regionIds).toContain(key);
  }
});

test('the default seed is a positive integer', () => {
  expect(Number.isInteger(CFG.seed)).toBe(true);
  expect(CFG.seed).toBeGreaterThan(0);
});

test('the ERRANDS table is well-formed', () => {
  expect(ERRANDS.length).toBeGreaterThan(0);
  expect(new Set(ERRANDS.map((e) => e.id)).size).toBe(ERRANDS.length);
  const npcIds = NPCS.map((n) => n.id), regionIds = REGIONS.map((r) => r.id);
  for (const e of ERRANDS) {
    expect(typeof e.id).toBe('string');
    expect(npcIds).toContain(e.npc);
    expect(regionIds).toContain(e.region);
    expect(Number.isInteger(e.count) && e.count > 0).toBe(true);
    expect(typeof e.unlock).toBe('function');
    expect(e.reward.gems).toBeGreaterThan(0);
    expect(typeof e.name === 'string' && e.name.length > 0).toBe(true);
    expect(typeof e.hint === 'string' && e.hint.length > 0).toBe(true);
    expect(['use', 'walk']).toContain(e.how);
    expect(typeof e.list === 'string' && typeof e.item === 'string').toBe(true);
    for (const k of ['startToast', 'allToast', 'itemLabel']) expect(typeof e[k] === 'string' && e[k].length > 0).toBe(true);
    expect(errands.forItem(e.item)).toBe(e);
    expect(errands.forNpc(e.npc)).toBe(e);
  }
  // item ids share the save's errand item flags (S.shells): no two errands may name the same one
  const ids = ERRANDS.flatMap((e) => errands.items(e));
  expect(new Set(ids).size).toBe(ids.length);
  expect(new Set(ERRANDS.map((e) => e.item)).size).toBe(ERRANDS.length);
  expect(new Set(ERRANDS.map((e) => e.list)).size).toBe(ERRANDS.length);
  expect(errands.get('clover')).toMatchObject({ npc: 'clover', region: 'shores', count: 5, reward: { gems: 50 } });
  expect(errands.items(errands.get('clover'))).toEqual(['shell1', 'shell2', 'shell3', 'shell4', 'shell5']);
  expect(errands.get('ribbit')).toMatchObject({ npc: 'ribbit', region: 'village', item: 'lantern', list: 'lanterns', how: 'walk', keep: true, follow: true, count: 4, reward: { gems: 50 } });
  expect(errands.items(errands.get('ribbit'))).toEqual(['lantern1', 'lantern2', 'lantern3', 'lantern4']);
  expect(errands.get('clover')).toMatchObject({ item: 'shell', list: 'shells', how: 'use' });
  expect(errands.get('clover').keep).toBeFalsy();
  expect(errands.get('clover').follow).toBeFalsy();
});

const clover = NPCS.find((n) => n.id === 'clover');
const save = (patch = {}) => ({ ...freshState(CFG.seed), ...patch });
const pinched = (patch = {}) => save({ bosses: { shores: true }, ...patch });
const allShells = { shell1: true, shell2: true, shell3: true, shell4: true, shell5: true };

test("before Captain Pinch is beaten, Clover's lines are unchanged and the errand stays locked", () => {
  const S = save({ errands: {} });
  expect(clover.lines(S)).toEqual([
    'Going to the Sunny Shores? Follow this path south to the sea. Captain Pinch\'s cove is at its very end, just past the striped lighthouse on the beach, and he charges in a straight line like a runaway cart!',
    'When a glowing stripe runs across the sand in front of him, that is where he will charge. Sidestep out of it, or {dash} sideways, and he bonks the arena wall. Dizzy crab, free hits!',
    'Little crabs raise their claws before they charge. Step aside, then bonk them while they catch their breath. A big third swing knocks their claws right open!',
  ]);
  expect(errands.talk(S, errands.get('clover'))).toBeNull();
  expect(S.errands).toEqual({});
});

test("Clover's lines are short, non-empty strings in every errand state", () => {
  const states = [
    save(), pinched(), pinched({ errands: { clover: 1 } }), pinched({ errands: { clover: 1 }, shells: { shell1: true } }),
    pinched({ errands: { clover: 1 }, shells: { shell1: true, shell2: true, shell3: true, shell4: true } }),
    pinched({ errands: { clover: 1 }, shells: allShells }), pinched({ errands: { clover: 2 }, shells: allShells }),
    pinched({ errands: { clover: 2 }, shells: allShells, ending: true }),
  ];
  const seen = new Set();
  for (const S of states) {
    const lines = clover.lines(S);
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) expect(typeof l === 'string' && l.length > 0).toBe(true);
    if (S.bosses.shores) for (const l of lines) expect(l.length).toBeLessThanOrEqual(150);   // the new lines stay short
    seen.add(lines.join('|'));
  }
  expect(seen.size).toBe(states.length);   // every state says something different
  expect(clover.lines(pinched({ errands: { clover: 1 }, shells: { shell1: true, shell3: true } }))[0]).toBe('2 of 5 rainbow shells! Keep looking, Pip!');
  expect(clover.lines(pinched({ errands: { clover: 2 }, ending: true })).join(' ')).toContain('Great Tree');
});

test("Clover's errand: start, pick up every shell once, finish once with the reward", () => {
  const e = errands.get('clover'), S = pinched({ coins: 7 });
  expect(errands.pick(S, e, 'shell1')).toBeNull();                 // not out before the errand starts
  expect(errands.talk(S, e)).toBe('start');
  expect(S.errands).toEqual({ clover: 1 });
  expect(errands.talk(S, e)).toBeNull();                           // no shells yet: just cheering
  expect(errands.pick(S, e, 'shell3')).toBe(1);
  expect(errands.pick(S, e, 'shell3')).toBeNull();                 // already picked up
  expect(errands.pick(S, e, 'shell9')).toBeNull();                 // not one of hers
  for (const id of ['shell1', 'shell2', 'shell4']) errands.pick(S, e, id);
  expect(errands.found(S, e)).toBe(4);
  expect(errands.talk(S, e)).toBeNull();
  expect(errands.pick(S, e, 'shell5')).toBe(5);
  expect(errands.talk(S, e)).toBe('done');
  expect(S.errands.clover).toBe(2);
  expect(S.coins).toBe(57);
  expect(errands.talk(S, e)).toBeNull();                           // no second reward
  expect(S.coins).toBe(57);
  expect(errands.done(S)).toBe(1);
});

test("Clover's shells show only while they are out; picking one up hides it and never touches a lantern", () => {
  const e = errands.get('clover'), S = pinched({ errands: { clover: 1 } });
  expect(errands.itemShown(S, e, 'shell1')).toBe(true);
  errands.pick(S, e, 'shell1');
  expect(errands.itemShown(S, e, 'shell1')).toBe(false);
  expect(errands.itemFound(S, e, 'shell1')).toBe(true);
  expect(errands.following(S, e)).toBe(false);   // Clover never follows
  expect(Object.keys(S.shells)).toEqual(['shell1']);
});

const ribbit = NPCS.find((n) => n.id === 'ribbit');
const bloomed = (patch = {}) => save({ ending: true, bosses: { woods: true, peaks: true, shores: true }, seeds: { woods: 2, peaks: 2, shores: 2 }, ...patch });
const allLanterns = { lantern1: true, lantern2: true, lantern3: true, lantern4: true };

test("before the bloom, Mayor Ribbit's lines are unchanged and the parade stays locked", () => {
  const e = errands.get('ribbit');
  expect(ribbit.lines(save())).toEqual([
    'Ribbit! Welcome, welcome! Mayor Ribbit, at your service. Best lily pad in town, ask anyone.',
    'Every corner of our isle has something tall to aim for. North, a giant purple mushroom pokes over the Whispering Woods.',
    'East, over the river bridge, a frosty crystal twinkles on top of Frostcap Peaks. South, a striped lighthouse watches the Sunny Shores.',
    'And west, a windmill turns over Bloom Meadow. No guardian there, just flowers and secrets. Lots of secrets. Croak.',
  ]);
  expect(ribbit.lines(save({ seeds: { woods: 1, peaks: 0, shores: 0 } }))).toEqual(['One Starseed back already? I hereby declare a holiday! ...Right after the other two.']);
  expect(ribbit.lines(save({ seeds: { woods: 2, peaks: 1, shores: 0 } }))).toEqual(['Two down! I have been practising my victory croak. RIBBIT! ...It needs work.']);
  expect(ribbit.lines(save({ seeds: { woods: 2, peaks: 2, shores: 1 } }))).toEqual(['All three! Quick, put them on the pedestal! I want to see the Tree bloom before my nap.']);
  // every guardian beaten and every Starseed placed, but the ending not played: still locked
  const S = save({ bosses: { woods: true, peaks: true, shores: true }, seeds: { woods: 2, peaks: 2, shores: 2 } });
  expect(errands.talk(S, e)).toBeNull();
  expect(S.errands).toEqual({});
  for (const id of errands.items(e)) expect(errands.itemShown(S, e, id)).toBe(false);
});

test("Mayor Ribbit's lines are short, non-empty strings in every parade state", () => {
  const e = errands.get('ribbit');
  const states = [
    bloomed(), bloomed({ errands: { ribbit: 1 } }), bloomed({ errands: { ribbit: 1 }, shells: { lantern2: true } }),
    bloomed({ errands: { ribbit: 1 }, shells: { lantern1: true, lantern2: true, lantern3: true } }),
    bloomed({ errands: { ribbit: 1 }, shells: allLanterns }), bloomed({ errands: { ribbit: 2 }, shells: allLanterns }),
  ];
  const seen = new Set();
  for (const S of states) {
    const lines = ribbit.lines(S);
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) expect(typeof l === 'string' && l.length > 0 && l.length <= 155).toBe(true);
    seen.add(lines.join('|'));
  }
  expect(seen.size).toBe(states.length);
  expect(ribbit.lines(bloomed())[0]).toBe('A blooming Great Tree! This calls for a parade. You lead, I will hop behind.');
  expect(ribbit.lines(bloomed())).toContain(e.hint);                 // he says where the lanterns are
  expect(ribbit.lines(bloomed({ errands: { ribbit: 1 }, shells: { lantern1: true, lantern4: true } }))[0]).toBe('2 of 4 lanterns lit! Lead on, Pip!');
  expect(ribbit.lines(bloomed({ errands: { ribbit: 1 }, shells: { lantern1: true, lantern2: true, lantern4: true } }))[0]).toBe('3 of 4 lanterns lit! Just one more!');
  expect(ribbit.lines(bloomed({ errands: { ribbit: 1 }, shells: allLanterns })).join(' ')).toContain('victory croak finally works');
  // Clover's rainbow shells never count as lanterns
  expect(errands.found(bloomed({ errands: { ribbit: 1 }, shells: { shell1: true, shell2: true, shell3: true, shell4: true } }), e)).toBe(0);
});

test("Ribbit's parade: unlocked by the bloom, he follows while lanterns are left, each lights once, the reward is paid once", () => {
  const e = errands.get('ribbit'), S = bloomed({ coins: 3 });
  expect(errands.following(S, e)).toBe(false);
  expect(errands.pick(S, e, 'lantern1')).toBeNull();               // nothing to light before the parade starts
  expect(errands.talk(S, e)).toBe('start');
  expect(S.errands).toEqual({ ribbit: 1 });
  expect(errands.following(S, e)).toBe(true);
  for (const id of errands.items(e)) expect([errands.itemShown(S, e, id), errands.itemFound(S, e, id)]).toEqual([true, false]);
  expect(errands.talk(S, e)).toBeNull();                           // mid-parade: just cheering
  expect(errands.pick(S, e, 'lantern3')).toBe(1);
  expect(errands.pick(S, e, 'lantern3')).toBeNull();               // lighting is idempotent
  expect(errands.pick(S, e, 'shell1')).toBeNull();                 // not one of his
  expect(errands.pick(S, e, 'lantern5')).toBeNull();
  expect([errands.itemShown(S, e, 'lantern3'), errands.itemFound(S, e, 'lantern3')]).toEqual([true, true]);   // a lit lantern stays
  errands.pick(S, e, 'lantern1'); errands.pick(S, e, 'lantern2');
  expect(errands.following(S, e)).toBe(true);
  expect(errands.talk(S, e)).toBeNull();
  expect(errands.pick(S, e, 'lantern4')).toBe(4);
  expect(errands.following(S, e)).toBe(false);                     // all lit: he heads home
  expect(errands.talk(S, e)).toBe('done');
  expect(S.errands.ribbit).toBe(2);
  expect(S.coins).toBe(53);
  expect(errands.talk(S, e)).toBeNull();                           // no second reward
  expect(S.coins).toBe(53);
  expect(errands.following(S, e)).toBe(false);
  for (const id of errands.items(e)) expect([errands.itemShown(S, e, id), errands.itemFound(S, e, id)]).toEqual([true, true]);
  expect(Object.keys(S.shells).sort()).toEqual(['lantern1', 'lantern2', 'lantern3', 'lantern4']);
  expect(errands.done(S)).toBe(1);
  S.errands.clover = 2;
  expect(errands.done(S)).toBe(2);
});

test("Elder Shellby's intro is short and keeps its story; his first hints keep what the cut pages taught", () => {
  const sh = NPCS.find((n) => n.id === 'shellby');
  const intro = sh.intro.join(' ');
  expect(sh.intro.length).toBeGreaterThan(0);
  expect(sh.intro.length).toBeLessThanOrEqual(4);   // story.md #I.1: three pages and a fourth box (S-008)
  expect(intro).toContain('sneeze');
  for (const [boss, region, dir] of [['Grumble Shroom', 'Whispering Woods', 'north'], ['Frostbun', 'Frostcap Peaks', 'east'], ['Captain Pinch', 'Sunny Shores', 'south']]) {
    expect(intro).toContain(boss);
    expect(intro).toContain(region);
    expect(intro).toContain(dir);
  }
  expect(sh.intro[2]).toEndWith('Off you sprout!');
  expect(sh.intro[3]).toBe('The guardians are older than they look. Be gentle, and they\'ll be gentle back.');   // home.npc.shellby.intro.4
  // the cut pages' facts, in his lines before any Starseed is found: the Great Tree to steer by, the compass, the
  // signpost, Miso's potions
  const first = sh.lines(freshState(CFG.seed)).join(' ');
  for (const fact of ['Great Tree', 'compass', 'signpost', 'Miso sells potions']) expect(first).toContain(fact);
});

test('the Catchers\' reasons (REASONS): three Look lines, one per Catcher, each ≤ 220 characters with its text id', () => {
  expect(REASONS.map((r) => r.t)).toEqual(['home.reason.grumble', 'home.reason.pinch', 'home.reason.frost']);
  expect(REASONS.map((r) => r.boss).sort()).toEqual(Object.keys(BOSSES).sort());
  for (const r of REASONS) {
    expect(typeof r.text === 'string' && r.text.length > 0).toBe(true);
    expect(r.text.length).toBeLessThanOrEqual(220);
    expect(typeof r.name === 'string' && r.name.length > 0).toBe(true);
  }
  // only the middle night-light, the tally and the cradle answer Look
  expect(reasonFor({ id: 'home:reason-grumble-2', kind: 'nightlight' })).toBe(REASONS[0]);
  expect(reasonFor({ id: 'home:reason-grumble-1', kind: 'nightlight' })).toBeNull();
  expect(reasonFor({ id: 'home:reason-pinch-tally', kind: 'tally' })).toBe(REASONS[1]);
  expect(reasonFor({ id: 'home:reason-frost-cradle', kind: 'cradle' })).toBe(REASONS[2]);
  for (const kind of ['rings', 'spyglass', 'scarf']) expect(reasonFor({ id: 'x', kind })).toBeNull();
});

// the key tokens a player-facing line may carry (js/hud/keys.js header, contract C7)
const KEY_TOKENS = ['move', 'look', 'attack', 'jump', 'dash', 'sprint', 'interact', 'potion', 'view', 'shoulder', 'lock', 'map', 'pause', 'roll', 'lockon', 'use', 'swing', 'hop', 'zoom', 'camera', 'ok', 'back', 'tabPrev', 'tabNext'];
test('the Catchers\' handover (HANDOVER, CATCHER_TALK): three lines and the Talk lines per Catcher, each ≤ 220 characters with its text id and known tokens only', () => {
  // all three Catchers hand their Starseed over (S-005 Grumble, S-006 Pinch and Frostbun)
  expect(Object.keys(HANDOVER).sort()).toEqual([...SEED_ORDER].sort());
  expect(Object.keys(CATCHER_TALK).sort()).toEqual([...SEED_ORDER].sort());
  const lines = [];
  for (const id of SEED_ORDER) {
    expect(BOSSES[id]).toBeDefined();
    expect(HANDOVER[id].map((l) => l.t)).toEqual([1, 2, 3].map((n) => `home.handover.${id}.${n}`));
    expect(CATCHER_TALK[id].placed.map((l) => l.t)).toEqual([`home.catcher.${id}.placed`]);
    expect(CATCHER_TALK[id].before.map((l) => l.t)).toEqual([`home.catcher.${id}.before.1`, `home.catcher.${id}.before.2`]);
    lines.push(...HANDOVER[id], ...CATCHER_TALK[id].placed, ...CATCHER_TALK[id].before);
  }
  expect(new Set(lines.map((l) => l.t)).size).toBe(lines.length);
  for (const l of lines) {
    expect(typeof l.text === 'string' && l.text.length > 0).toBe(true);
    expect(l.text.length).toBeLessThanOrEqual(220);
    // braces only as known key tokens (contract C7, js/hud/keys.js); no "defeat" (Tone); no "~" (Machine)
    for (const m of l.text.matchAll(/\{([a-zA-Z]*)\}/g)) expect(KEY_TOKENS).toContain(m[1]);
    expect(l.text.replace(/\{[a-zA-Z]+\}/g, '')).not.toMatch(/[{}]/);
    expect(l.text).not.toMatch(/defeat/i);
    expect(l.text).not.toContain('~');
  }
  expect(HANDOVER.woods[0].text).toBe('Hmph. Fine. FINE. Take it.');
  expect(HANDOVER.woods[2].text).toBe('Bring it home. Tell her Grumble kept it warm.');
  // Captain Pinch talks like a skipper: his handover and his Talk lines each carry "ye", "aye" or "belay" (story.md #I.2
  // as written: not every single line does)
  const skipper = /\b(ye|aye|belay)\b/i;
  expect(HANDOVER.shores.some((l) => skipper.test(l.text))).toBe(true);
  expect([...CATCHER_TALK.shores.placed, ...CATCHER_TALK.shores.before].some((l) => skipper.test(l.text))).toBe(true);
  expect(HANDOVER.shores[0].text).toBe('Belay that! ...Aye, aye. Ye\'ve a kind hand, I\'ll give ye that.');
  expect(HANDOVER.peaks[0].text).toBe('Brrr-rrr... no. Mine.');
  expect(HANDOVER.peaks[2].text).toBe('You will keep it warm? Promise? ...Hop to it, then.');
});

test('Shellby\'s instalments (INSTALMENTS): three boxes and the post-bloom wording, each ≤ 220 characters with its text id and known tokens only', () => {
  expect(INSTALMENTS.map((e) => e.key)).toEqual(['inst:1', 'inst:2', 'inst:3']);
  expect(INSTALMENTS.map((e) => e.t)).toEqual([1, 2, 3].map((n) => `home.npc.shellby.inst.${n}`));
  expect(INSTALMENTS[2].bloomT).toBe('home.npc.shellby.inst.3b');
  const texts = [...INSTALMENTS.map((e) => e.text), INSTALMENTS[2].bloomText];
  for (const l of texts) {
    expect(typeof l === 'string' && l.length > 0).toBe(true);
    expect(l.length).toBeLessThanOrEqual(220);
    for (const m of l.matchAll(/\{([a-zA-Z]*)\}/g)) expect(KEY_TOKENS).toContain(m[1]);
    expect(l.replace(/\{[a-zA-Z]+\}/g, '')).not.toMatch(/[{}]/);
    expect(l).not.toContain('~');
    expect(l).not.toContain('*');   // the dialogue box has no italic markup
    expect(l).not.toMatch(/\baltar\b/i);
  }
  expect(INSTALMENTS[0].text).toEndWith('like a letter. Still here, it says.');
  expect(INSTALMENTS[2].text).toEndWith('...Well. Go on, then.');
  expect(INSTALMENTS[2].bloomText).toEndWith('...Well. Never mind me.');
});

test('shellbyInstalment: keyed to how many seeds are home, once each; missed ones after the bloom, in order', () => {
  const st = (seeds, patch = {}) => save({ seeds: { woods: 0, peaks: 0, shores: 0, ...seeds }, flags: {}, ...patch });
  const key = (S) => { const e = shellbyInstalment(S); return e && e.key; };
  expect(shellbyInstalment(st({}))).toBeNull();                                   // 0 placed
  expect(shellbyInstalment(st({ woods: 1 }))).toBeNull();                         // one carried, none placed
  const one = st({ peaks: 2 });
  expect(shellbyInstalment(one)).toEqual({ key: 'inst:1', t: 'home.npc.shellby.inst.1', text: INSTALMENTS[0].text });
  one.flags['inst:1'] = true;
  expect(shellbyInstalment(one)).toBeNull();                                      // told once
  // any order: which seed is home does not matter
  for (const k of SEED_ORDER) expect(key(st({ [k]: 2 }))).toBe('inst:1');
  const two = st({ woods: 2, shores: 2, peaks: 1 });                              // 2 placed, the third carried
  expect(key(two)).toBe('inst:2');
  two.flags['inst:2'] = true;
  expect(shellbyInstalment(two)).toEqual({ key: 'inst:3', t: 'home.npc.shellby.inst.3', text: INSTALMENTS[2].text });
  two.flags['inst:3'] = true;
  expect(shellbyInstalment(two)).toBeNull();                                      // inst:1 missed: kept for after the bloom
  expect(key(st({ woods: 2, peaks: 2 }))).toBe('inst:2');                         // 2 placed, third not found
  expect(key(st({ woods: 2, peaks: 1, shores: 1 }))).toBe('inst:1');              // 1 placed and all found: inst:1 first
  // after the bloom: every unheard one, one per Talk, in order, inst:3 in its post-bloom wording
  const b = st({ woods: 2, peaks: 2, shores: 2 }, { ending: true });
  const told = [];
  for (let e; (e = shellbyInstalment(b)); ) { told.push(e); b.flags[e.key] = true; }
  expect(told.map((e) => e.key)).toEqual(['inst:1', 'inst:2', 'inst:3']);
  expect(told[2]).toEqual({ key: 'inst:3', t: 'home.npc.shellby.inst.3b', text: INSTALMENTS[2].bloomText });
  expect(shellbyInstalment(b)).toBeNull();                                        // all three set
  const partial = st({ woods: 2, peaks: 2, shores: 2 }, { ending: true, flags: { 'inst:1': true, 'inst:3': true } });
  expect(key(partial)).toBe('inst:2');
  // pure: no change to S
  const snap = JSON.stringify(partial);
  shellbyInstalment(partial);
  expect(JSON.stringify(partial)).toBe(snap);
});

test('Hoot\'s star line (HOOT_STAR, S-011b): one box ≤ 220 characters with its text id, no tokens or markup', () => {
  expect(HOOT_STAR.key).toBe('seen:hoot.star');
  expect(HOOT_STAR.t).toBe('home.npc.hoot.star.1');
  expect(HOOT_STAR.text).toBe('Hoo. A star that moves. Stars do not move. I have written to myself about it.');
  expect(HOOT_STAR.text.length).toBeLessThanOrEqual(220);
  expect(HOOT_STAR.text).not.toMatch(/[{}~*]/);
  expect(HOOT_STAR.text).not.toMatch(/\bMote\b/);   // nothing is explained (II.M names Mote)
});

test('hootStar: once, at night (19.8 h to 4.6 h), after the first seed is home', () => {
  const st = (seeds, flags = {}) => save({ seeds: { woods: 0, peaks: 0, shores: 0, ...seeds }, flags });
  expect(hootStar(st({}), 23)).toBeNull();                       // no seed home
  expect(hootStar(st({ woods: 1 }), 23)).toBeNull();             // carried, not placed
  const one = st({ shores: 2 });
  expect(hootStar(one, 12)).toBeNull();                          // by day
  expect(hootStar(one, 19.7)).toBeNull();
  expect(hootStar(one, 4.6)).toBeNull();
  for (const h of [19.8, 22, 0, 4.5]) expect(hootStar(one, h)).toBe(HOOT_STAR);
  for (const k of SEED_ORDER) expect(hootStar(st({ [k]: 2 }), 23)).toBe(HOOT_STAR);   // any seed
  expect(hootStar(st({ woods: 2, peaks: 2, shores: 2 }), 23)).toBe(HOOT_STAR);
  // shown once: the Talk marks it seen
  one.flags[HOOT_STAR.key] = true;
  expect(hootStar(one, 23)).toBeNull();
  // pure: no change to S; Shellby's instalments are unchanged by it
  const two = st({ woods: 2 }), snap = JSON.stringify(two);
  hootStar(two, 23);
  expect(JSON.stringify(two)).toBe(snap);
  expect(shellbyInstalment(two).key).toBe('inst:1');
  // Hoot's own lines stay as shipped
  const hoot = NPCS.find((n) => n.id === 'hoot');
  expect(hoot.lines(two).some((l) => l === HOOT_STAR.text)).toBe(false);
});

test('the villagers\' Act I memory lines (MEMORY_LINES, S-012): six lists of story rows, each ≤ 220 characters with its text id; "~" only for Miso', () => {
  const VILLAGERS = ['shellby', 'ribbit', 'miso', 'clover', 'hoot', 'digby'];
  expect(Object.keys(MEMORY_LINES)).toEqual(['1']);
  expect(Object.keys(MEMORY_LINES[1]).sort()).toEqual([...VILLAGERS].sort());
  for (const id of VILLAGERS) expect(NPCS.some((n) => n.id === id)).toBe(true);
  const ids = [];
  for (const [npc, rows] of Object.entries(MEMORY_LINES[1])) {
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(rows.length).toBeLessThanOrEqual(4);   // at most four save facts per list (charter #memory-line-rules)
    expect(rows.map((r) => r.t)).toEqual(rows.map((_, i) => `home.npc.${npc}.mem.1.${i + 1}`));
    // the last row is the default: it holds for any save
    expect(rows.at(-1).when(save())).toBe(true);
    expect(rows.at(-1).when({})).toBe(true);
    for (const r of rows) {
      ids.push(r.t);
      expect(typeof r.when).toBe('function');
      expect(typeof r.text === 'string' && r.text.length > 0).toBe(true);
      expect(r.text.length).toBeLessThanOrEqual(220);
      for (const m of r.text.matchAll(/\{([a-zA-Z]*)\}/g)) expect(KEY_TOKENS).toContain(m[1]);
      expect(r.text.replace(/\{[a-zA-Z]+\}/g, '')).not.toMatch(/[{}]/);
      expect(r.text).not.toContain('*');   // the dialogue box has no italic markup
      if (npc !== 'miso') expect(r.text).not.toContain('~');
    }
  }
  expect(new Set(ids).size).toBe(ids.length);
  // "~" is Miso's: every one of her rows carries it
  for (const r of MEMORY_LINES[1].miso) expect(r.text).toContain('~');
  // word for word from story.md #memory-lines (spot checks: the first and last row of each list)
  expect(MEMORY_LINES[1].shellby[1].text).toBe('Grumble first! Good thinking. Get the grumpiest one out of the way, that\'s what I always say.');
  expect(MEMORY_LINES[1].hoot[0].text).toBe('My paper on your gentle defeat of Grumble Shroom has been very well received. By me.');   // "gentle defeat" is allow-listed (charter)
  expect(MEMORY_LINES[1].digby.at(-1).text).toBe('You walk like somebody with somewhere to be. I can hear it. Good for you.');
});

test('memoryLine: the first Act I fact that holds, once, after the first guardian is calmed and before Wenna wakes', () => {
  const st = (patch = {}) => save({ flags: {}, ...patch });
  const text = (npc, S) => { const m = memoryLine(npc, S); return m && m.text; };
  const row = (npc, n) => MEMORY_LINES[1][npc][n].text;
  // no guardian beaten yet → nothing, for every villager (R8)
  for (const npc of Object.keys(MEMORY_LINES[1])) expect(memoryLine(npc, st())).toBeNull();
  expect(memoryLine('shellby', st({ flags: { 'calm:woods': 1 } }))).toBeNull();   // a flag alone is not a calmed guardian
  // woods beaten, calmed first → Shellby's Grumble row, with its key and text id
  const woods = st({ bosses: { woods: true }, flags: { 'calm:woods': 1 } });
  expect(memoryLine('shellby', woods)).toEqual({ key: 'mem:shellby:1', t: 'home.npc.shellby.mem.1.2', text: row('shellby', 1) });
  expect(text('shellby', st({ bosses: { peaks: true }, flags: { 'calm:peaks': 1 } }))).toBe(row('shellby', 0));
  expect(text('shellby', st({ bosses: { shores: true, woods: true }, flags: { 'calm:shores': 1, 'calm:woods': 2 } }))).toBe(row('shellby', 2));
  // calm:peaks 1 wins over a later calm:woods (row order)
  expect(text('shellby', st({ bosses: { peaks: true, woods: true }, flags: { 'calm:woods': 2, 'calm:peaks': 1 } }))).toBe(row('shellby', 0));
  expect(text('shellby', st({ bosses: { woods: true } }))).toBe(row('shellby', 3));   // no calm order (migrated): the default
  // said once
  woods.flags['mem:shellby:1'] = true;
  expect(memoryLine('shellby', woods)).toBeNull();
  expect(memoryLine('hoot', woods)).not.toBeNull();   // per villager
  // Act I is over
  expect(memoryLine('shellby', st({ bosses: { woods: true }, flags: { 'calm:woods': 1, wennaAwake: true } }))).toBeNull();
  // no list for this villager (or not a villager)
  expect(memoryLine('wenna', woods)).toBeNull();
  expect(memoryLine('constructor', woods)).toBeNull();
  expect(memoryLine('shellby', null)).toBeNull();
  // Miso: the sword with no plushie → the sword row; a plushie wins; else the default
  const beaten = { bosses: { woods: true }, flags: { 'calm:woods': 1 } };
  expect(text('miso', st({ ...beaten, swordLevel: 2 }))).toBe(row('miso', 1));
  expect(text('miso', st({ ...beaten, swordLevel: 2, plushies: { woods: true } }))).toBe(row('miso', 0));
  expect(text('miso', st(beaten))).toBe(row('miso', 2));
  // Ribbit and Clover: the shells errand done; keepsakes
  const keeps = (n) => Object.fromEntries(SECRETS.slice(0, n).map((k) => [k.id, true]));
  const pinch = { bosses: { shores: true }, flags: { 'calm:shores': 1 } };
  expect(text('ribbit', st({ ...pinch, errands: { clover: 2 }, secrets: keeps(2) }))).toBe(row('ribbit', 0));
  expect(text('ribbit', st({ ...pinch, errands: { clover: 1 }, secrets: keeps(2) }))).toBe(row('ribbit', 1));
  expect(text('ribbit', st({ ...pinch, secrets: keeps(1) }))).toBe(row('ribbit', 2));
  expect(text('clover', st({ ...pinch, errands: { clover: 2 } }))).toBe(row('clover', 0));
  expect(text('clover', st(pinch))).toBe(row('clover', 1));
  expect(text('clover', st(beaten))).toBe(row('clover', 2));
  // Hoot: Grumble beaten; else keepsakes ≥ 2; else the default
  expect(text('hoot', st(beaten))).toBe(row('hoot', 0));
  expect(text('hoot', st({ ...pinch, secrets: keeps(2) }))).toBe(row('hoot', 1));
  expect(text('hoot', st(pinch))).toBe(row('hoot', 2));
  // Digby: a keepsake; else Frostbun beaten; else the default
  expect(text('digby', st({ ...pinch, secrets: keeps(1) }))).toBe(row('digby', 0));
  expect(text('digby', st({ bosses: { peaks: true }, flags: { 'calm:peaks': 1 } }))).toBe(row('digby', 1));
  expect(text('digby', st(pinch))).toBe(row('digby', 2));
  // pure: no change to S
  const p = st({ ...beaten, swordLevel: 2 }), snap = JSON.stringify(p);
  memoryLine('miso', p);
  expect(JSON.stringify(p)).toBe(snap);
});

test('Miso\'s thornvine hint (MISO_THORN, S-013): one line ≤ 220 characters with its text id and her "~", last, with the Shiny Sword while a ring is uncut', () => {
  expect(MISO_THORN.t).toBe('home.npc.miso.thorn');
  expect(MISO_THORN.text).toBe('That Shiny Sword cuts thornvine, you know. Those purple brambles out in the wilds are hiding something~');
  expect(MISO_THORN.text.length).toBeLessThanOrEqual(220);
  expect(MISO_THORN.text).toContain('~');
  const miso = NPCS.find((n) => n.id === 'miso'), st = (patch = {}) => save({ flags: {}, ...patch });
  const ids = ['home:thorn-woods', 'home:thorn-peaks', 'home:thorn-shores', 'home:thorn-meadow'];
  expect(miso.lines(st())).not.toContain(MISO_THORN.text);                          // the starter sword: no hint
  const sword = st({ swordLevel: 2 });
  expect(miso.lines(sword).at(-1)).toBe(MISO_THORN.text);                          // last, after her shipped lines
  expect(miso.lines(sword).slice(0, -1)).toEqual(miso.lines(st()));
  const three = Object.fromEntries(ids.slice(0, 3).map((id) => ['gate:' + id, true]));
  expect(miso.lines(st({ swordLevel: 2, flags: three })).at(-1)).toBe(MISO_THORN.text);   // one ring still uncut
  const all = Object.fromEntries(ids.map((id) => ['gate:' + id, true]));
  expect(miso.lines(st({ swordLevel: 2, flags: all }))).not.toContain(MISO_THORN.text);   // every ring cut
  // a plushie line keeps its place before it
  const plush = miso.lines(st({ swordLevel: 2, shopHeart: true, bosses: { woods: true }, plushies: { woods: true } }));
  expect(plush.length).toBe(3);
  expect(plush[1]).toContain('plushies');
  expect(plush[2]).toBe(MISO_THORN.text);
});
