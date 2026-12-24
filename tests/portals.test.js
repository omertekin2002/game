// Portals at runtime (S-026, js/portals.js; docs/roadmap/bible/systems.md#portals): when a portal is hidden, locked or
// open, and what the debug force and showHidden change. Run with `bun test`.
import { afterEach, describe, expect, test } from 'bun:test';
import { portalState, portalDest, forcePortal, unforcePortal, isForced, showHiddenPortals, hiddenPortalsShown } from '../js/portals.js';
import { HOME_PORTALS } from '../js/content/portals.js';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { freshState } from '../js/save.js';
import { give } from '../js/items.js';

const home = (over = {}) => ({ id: 'home:x', x: 0, z: 0, r: 1.2, how: 'use', to: { realm: 'home', spawn: 'tree' }, needs: null, locked: null, ...over });
afterEach(() => { unforcePortal(); showHiddenPortals(false); });

describe('portalState', () => {
  test('needs: hidden until the condition holds, then open', () => {
    const S = freshState(), p = home({ needs: 'flag:lanternGot' });
    expect(portalState(p, S)).toBe('hidden');
    S.flags.lanternGot = true;
    expect(portalState(p, S)).toBe('open');
    expect(portalState(home(), S)).toBe('open');   // needs null holds
  });
  test('a realm not in REALMS, or hidden there, keeps the portal hidden whatever its needs', () => {
    const S = freshState();
    expect(portalState(home({ to: { realm: 'cottage_dormy', spawn: 'entry' } }), S)).toBe('hidden');
    expect(REALMS.sandbox.hidden).toBe(true);
    expect(portalState(home({ to: { realm: 'sandbox', spawn: 'north' } }), S)).toBe('hidden');
    expect(showHiddenPortals(true)).toBe(true);
    expect(hiddenPortalsShown()).toBe(true);
    expect(portalState(home({ to: { realm: 'sandbox', spawn: 'north' } }), S)).toBe('open');
    expect(portalState(home({ to: { realm: 'cottage_dormy', spawn: 'entry' } }), S)).toBe('hidden');   // still not in REALMS
  });
  test('whoever is in a realm still hidden for his save (?realm=under_roots before Wenna wakes) finds its ways out open, and only from in there', () => {
    const S = freshState(), W = generateRealm('under_roots'), N = generateRealm('nook'), of = (V, id) => V.portals.find((p) => p.id === id);
    const all = (ctx) => ['under_roots:exit', 'under_roots:lift'].map((id) => portalState(of(W, id), S, ctx));
    expect(all({ realm: 'home' })).toEqual(['hidden', 'hidden']);
    expect(all({ realm: 'under_roots' })).toEqual(['open', 'open']);
    S.realm = { id: 'under_roots', spawn: 'entry' };
    expect(all()).toEqual(['open', 'open']);
    expect([portalState(of(N, 'nook:exit'), S, { realm: 'nook' }), portalState(of(N, 'nook:stair'), S, { realm: 'nook' })]).toEqual(['open', 'hidden']);   // (the stair's own need stands)
    expect(portalState(home({ to: { realm: 'nook', spawn: 'entry' } }), S, { realm: 'sandbox' })).toBe('hidden');   // a debug realm's portals are as they are marked
  });
  test('locked: offered while locked.needs fails, open once it holds', () => {
    const S = freshState(), p = home({ locked: { needs: 'flag:act2done', say: 'Not yet.' } });
    expect(portalState(p, S)).toBe('locked');
    S.flags.act2done = true;
    expect(portalState(p, S)).toBe('open');
  });
  test('the nine home portals: none is offered on a fresh save; with every need met only those whose realm is built (the lighthouse, S-075b; the well, S-077)', () => {
    const S = freshState();
    expect(HOME_PORTALS.map((p) => portalState(p, S))).toEqual(HOME_PORTALS.map(() => 'hidden'));
    give(S, 'lantern');
    Object.assign(S.flags, { lanternGot: true, act2done: true, 'met:dormy': true, 'met:nell': true, 'met:hazel': true, 'met:mochi': true, 'met:primrose': true, 'ss07.peeked': true });
    S.quests['ss-03'] = 1;
    expect(HOME_PORTALS.filter((p) => portalState(p, S) !== 'hidden').map((p) => [p.id, portalState(p, S)])).toEqual([['home:well', 'open'], ['home:lighthouse', 'open']]);
    delete S.flags.lanternGot; delete S.flags['ss07.peeked'];
    expect(HOME_PORTALS.filter((p) => portalState(p, S) !== 'hidden')).toEqual([]);   // (the Lantern in his hand is not enough: the flag is)
  });
});

describe('G.debug.portals.force', () => {
  test('lifts needs and the hidden-realm rule, and sends the portal where `to` says, for this page only', () => {
    const S = freshState(), well = HOME_PORTALS[0];
    expect(portalState(well, S)).toBe('hidden');
    forcePortal(well.id, { realm: 'sandbox', spawn: 'north' });
    expect(isForced(well.id)).toBe(true);
    expect(portalState(well, S)).toBe('open');
    expect(portalDest(well)).toEqual({ realm: 'sandbox', spawn: 'north' });
    expect(well.to).toEqual({ realm: 'puddles_grotto', spawn: 'entry' });   // the record itself is untouched
    unforcePortal(well.id);
    expect(portalState(well, S)).toBe('hidden');
    expect(portalDest(well)).toBe(well.to);
  });
  test('without `to` it keeps its destination: a realm not in REALMS stays hidden; a locked portal stays locked', () => {
    const S = freshState();
    forcePortal('home:cottage1');
    expect(portalState(HOME_PORTALS[1], S)).toBe('hidden');
    const p = home({ needs: 'flag:act2done', locked: { needs: 'flag:ch13', say: 'Not yet.' } });
    forcePortal(p.id);
    expect(portalState(p, S)).toBe('locked');
  });
});
