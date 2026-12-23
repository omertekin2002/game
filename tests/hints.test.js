// js/hints.js (S-038b, Ask the Tree): the nudge then the answer for every quest step, registered hint sources first, the
// "nothing" and "done" lines, Shellby's voice until Wenna wakes, step targets, and that asking writes nothing.
import { afterEach, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CFG } from '../js/data.js';
import { freshState, loadSave } from '../js/save.js';
import { HINT_VOICES, askCtx, askHint, emptiest, hintVoice, mainInReach, registerHintSource } from '../js/hints.js';
import { addQuests, removeQuests } from '../js/quests.js';
import { has, t } from '../js/text/index.js';
import { finishSave } from './lib/finished-save.js';

const FIXTURES = new URL('./fixtures/saves/', import.meta.url);
const fixture = (name) => loadSave(JSON.parse(readFileSync(new URL(name + '.json', FIXTURES), 'utf8')), CFG.seed);
const ask = (S, questId, level, ctx = {}) => askHint(S, { questId, level, ...ctx });

const cleanup = [];
afterEach(() => { while (cleanup.length) cleanup.pop()(); });
const plant = (...qs) => { addQuests(qs); cleanup.push(() => removeQuests(qs.map((q) => q.id))); };
const source = (fn) => cleanup.push(registerHintSource(fn));

describe('Ask the Tree on the Act I quest', () => {
  test('a new game ("The Sneeze", the talk step): the nudge, then the answer naming Elder Shellby', () => {
    const S = { ...fixture('act1-fresh'), introDone: false };
    const a = ask(S, 'mq-act1', 1);
    expect(a).toEqual({ voice: 'shellby', pre: 'Hmm, let me think, dear...', text: 'Somebody by the Tree is waiting for you, dear.', id: 'ht.mq-act1.talk.n', level: 1, target: null, source: 'quest' });
    const b = ask(S, 'mq-act1', 2);
    expect(b.id).toBe('ht.mq-act1.talk.a');
    expect(b.text).toContain('Elder Shellby');
    expect(b.text).toContain('{interact}');   // the answer may name a key: fmtKeys turns it into the device's glyph
  });
  test('act1-fresh (intro done) asks about the seeds step; act1-1seed\'s answer has no target', () => {
    expect(ask(fixture('act1-fresh'), 'mq-act1', 1).id).toBe('ht.mq-act1.seeds.n');
    const a = ask(fixture('act1-1seed'), 'mq-act1', 2);
    expect([a.id, a.text, a.target]).toEqual(['ht.mq-act1.seeds.a', t('ht.mq-act1.seeds.a'), null]);
  });
  test('act1-3carried (carrying a seed) gives placement advice; all three carried says holding all three', () => {
    const S = fixture('act1-3carried');
    expect(ask(S, 'mq-act1', 1)).toMatchObject({ id: 'ht.mq-act1.carry.n', text: 'That Starseed you\'re carrying wants to go home to the Tree.', source: 'quest' });
    expect(ask(S, 'mq-act1', 2)).toMatchObject({ id: 'ht.mq-act1.bloom.a', source: 'quest' });
    expect(ask({ ...S, seeds: { woods: 1, peaks: 1, shores: 1 } }, 'mq-act1', 1).text).toBe('You\'re holding all three. Where do they go?');
    // selecting another quest while carrying a seed still asks about that quest
    expect(ask({ ...S, errands: { clover: 1 } }, 'errand-clover', 1).id).toBe('ht.errand-clover.find.n');
  });
  test('a level other than 2 is the nudge', () => {
    for (const level of [undefined, 0, 1, 3, '2']) expect(ask(fixture('act1-fresh'), 'mq-act1', level)).toMatchObject({ level: 1, id: 'ht.mq-act1.seeds.n' });
  });
  test('without a quest id it asks about the active main step in reach', () => {
    expect(ask(fixture('act1-fresh'), undefined, 1).id).toBe('ht.mq-act1.seeds.n');
    expect(mainInReach(fixture('act1-fresh')).st.id).toBe('seeds');
  });
});

describe('errands', () => {
  test('a started errand gives its own step\'s hint, its answer the shipped errand hint', () => {
    const S = fixture('act1-bloomed');
    S.errands = { ...S.errands, clover: 1 };
    expect(ask(S, 'errand-clover', 1)).toMatchObject({ id: 'ht.errand-clover.find.n', source: 'quest' });
    expect(ask(S, 'errand-clover', 2).id).toBe('home.errand.clover.hint');
  });
});

describe('nothing active', () => {
  test('after the bloom with nothing selected: "plenty asleep"; once every Completion row is full: "all yours"', () => {
    const S = fixture('act1-bloomed');
    expect(ask(S, undefined, 1)).toMatchObject({ id: 'ui.ask.nothing.home', text: 'There\'s still plenty asleep on Starseed Isle, dear.', source: 'nothing', target: null });
    expect(ask(S, 'mq-act1', 2).id).toBe('ui.ask.nothing.home');          // a done quest has no step to ask about
    expect(ask(S, 'errand-ribbit', 1).id).toBe('ui.ask.nothing.home');    // nor a quest that has not started
    expect(ask(S, undefined, 1, { complete: true })).toMatchObject({ id: 'ui.ask.done.home', text: 'The isle is all yours, dear. Go and enjoy it.' });
  });
  test('a realm without its own lines uses home\'s', () => {
    expect(has('ui.ask.nothing.cc')).toBe(false);
    expect(ask(fixture('act1-bloomed'), undefined, 1, { realm: 'cc' }).id).toBe('ui.ask.nothing.home');
  });
  test('a main step whose target is in another realm is in reach only when ctx.reachable says so', () => {
    plant({ id: 'mq-test-far', n: 60, kind: 'main', start: null, steps: [{ id: 'go', text: 'qt.mq-act1.talk', target: { realm: 'cc' }, done: null, hint: ['ht.mq-act1.talk.n', 'ht.mq-act1.talk.a'] }] });
    const S = { ...fixture('act1-bloomed'), quests: { 'mq-test-far': 0 } };
    expect(ask(S, undefined, 1).source).toBe('nothing');
    expect(ask(S, undefined, 1, { realm: 'cc' }).id).toBe('ht.mq-act1.talk.n');
    expect(ask(S, undefined, 1, { reachable: (r) => r === 'cc' }).id).toBe('ht.mq-act1.talk.n');
    expect(ask(S, 'mq-test-far', 1).id).toBe('ht.mq-act1.talk.n');      // selected in the journal: always its own hint
  });
});

describe('targets', () => {
  test('the step\'s raw target comes back with both levels', () => {
    plant({ id: 'test-hint-target', n: 150, kind: 'side', start: null, steps: [{ id: 'go', text: 'qt.errand-ribbit.return', target: [20, -30], done: null, hint: ['ht.errand-ribbit.return.n', 'ht.errand-ribbit.return.a'] }] });
    const S = { ...fixture('act1-bloomed'), quests: { 'test-hint-target': 0 } };
    expect(ask(S, 'test-hint-target', 1).target).toEqual([20, -30]);
    expect(ask(S, 'test-hint-target', 2)).toMatchObject({ id: 'ht.errand-ribbit.return.a', target: [20, -30] });
  });
});

describe('hint sources', () => {
  test('a registered source wins over the quest hint while its condition holds', () => {
    const S = fixture('act1-fresh'), seen = [];
    let room = 'hall';
    source((s, ctx) => { seen.push(ctx); return room === 'hall' ? ['ht.errand-ribbit.lead.n', 'home.errand.ribbit.hint'] : null; });
    expect(ask(S, 'mq-act1', 1, { room: 'hall' })).toMatchObject({ id: 'ht.errand-ribbit.lead.n', source: 'source', target: null });
    expect(ask(S, 'mq-act1', 2).id).toBe('home.errand.ribbit.hint');
    expect(seen[0]).toMatchObject({ questId: 'mq-act1', level: 1, realm: 'home', room: 'hall' });
    room = 'yard';
    expect(ask(S, 'mq-act1', 1)).toMatchObject({ id: 'ht.mq-act1.seeds.n', source: 'quest' });
  });
  test('the first source that answers wins; a bad answer is skipped; unregistering removes it', () => {
    const S = fixture('act1-fresh');
    const off = registerHintSource(() => 'nope');
    cleanup.push(off);
    source(() => ['ht.errand-clover.find.n', 'ht.errand-clover.return.a']);
    source(() => ['ht.errand-ribbit.lead.n', 'home.errand.ribbit.hint']);
    expect(ask(S, 'mq-act1', 1).id).toBe('ht.errand-clover.find.n');
    expect(() => registerHintSource(null)).toThrow();
  });
  test('unregistered, the quest hint is back', () => {
    const off = registerHintSource(() => ['ht.errand-clover.find.n', 'ht.errand-clover.return.a']);
    off(); off();
    expect(ask(fixture('act1-fresh'), 'mq-act1', 1).source).toBe('quest');
  });
});

describe('the voice', () => {
  test('Elder Shellby until Wenna wakes, then wenna (S-065 registers her; until then Shellby\'s pre line)', () => {
    expect(HINT_VOICES.shellby).toEqual({ name: 'Elder Shellby', portrait: 'npc_turtle', frame: 'default', pre: 'ui.ask.shellby.pre' });
    expect(Object.keys(HINT_VOICES)).toEqual(['shellby']);
    const S = fixture('act1-fresh');
    expect(hintVoice(S)).toBe('shellby');
    S.flags = { ...S.flags, wennaAwake: true };
    expect(hintVoice(S)).toBe('wenna');
    expect(ask(S, 'mq-act1', 1)).toMatchObject({ voice: 'wenna', pre: 'Hmm, let me think, dear...' });
  });
});

describe('asking is free', () => {
  test('askHint changes nothing in the save (deep-equal before and after)', () => {
    for (const name of ['act1-fresh', 'act1-1seed', 'act1-3carried', 'act1-bloomed']) {
      const S = fixture(name), before = JSON.stringify(S);
      for (const level of [1, 2]) for (const questId of [undefined, 'mq-act1', 'errand-clover', 'errand-ribbit']) ask(S, questId, level, { complete: level === 2 });
      expect(JSON.stringify(S)).toBe(before);
    }
  });
  test('askCtx: the realm from the save; complete and the emptiest land from the Completion page', () => {
    const S = freshState(CFG.seed);
    expect(askCtx(S, null, 'mq-act1', 2)).toEqual({ questId: 'mq-act1', level: 2, realm: 'home', complete: false });
    expect(askCtx({ ...S, realm: { id: 'cc' } }, { chests: [] }, undefined, 1)).toEqual({ questId: undefined, level: 1, realm: 'cc', complete: false });
  });
  test('S-074: all done in the lands Pip has been to is complete, whatever realm he asks in and with no World', () => {
    const S = finishSave({ ...freshState(CFG.seed), introDone: true, ending: true });
    expect(askCtx(S, null, undefined, 1).complete).toBe(true);
    expect(askCtx({ ...S, realm: { id: 'under_roots', spawn: null } }, null, undefined, 1).complete).toBe(true);
    delete S.visited['cloudbell:cloudbell'];
    expect(askCtx(S, null, undefined, 1).complete).toBe(true);         // Cloudbell, where he has not been, is no unfinished business of his
    expect(askCtx({ ...S, plushies: {} }, null, undefined, 1)).toMatchObject({ complete: false, land: undefined });   // nor does it say all is found while a row is short
    delete S.chests.coin_3;
    expect(askCtx(S, null, undefined, 1)).toMatchObject({ complete: false, land: undefined });   // home, and he is there
    expect(ask(S, undefined, 1, askCtx(S, null, undefined, 1)).id).toBe('ui.ask.nothing.home');
    // asked from the gardens, whose one row is full: home, where the chest is
    expect(askCtx({ ...S, realm: { id: 'cloudbell', spawn: null }, visited: { ...S.visited, 'cloudbell:cloudbell': true } }, null, undefined, 1).land).toBe('home');
  });
  test('S-074: of two lands with things left to find, the emptier one', () => {
    const g = (id, found, total) => ({ id, found, total, full: found >= total }), id = (...gs) => { const e = emptiest(gs); return e && e.id; };
    expect([id(g('a', 5, 10), g('b', 1, 10)), id(g('b', 1, 10), g('a', 5, 10))]).toEqual(['b', 'b']);
    expect(id(g('a', 3, 30), g('b', 2, 4), g('c', 4, 5))).toBe('a');   // by its share, not by what is left
    expect(id(g('a', 1, 2), g('b', 0, 1), g('c', 9, 9))).toBe('b');
    expect([id(g('a', 1, 2), g('b', 2, 4)), id(g('c', 9, 9)), id()]).toEqual(['a', null, null]);   // alike: the first
    // standing in the gardens with nothing found there and half of home done: they are the emptiest, so no other land is named
    const S = finishSave({ ...freshState(CFG.seed), introDone: true, ending: true });
    delete S.chests.coin_3; delete S.visited['cloudbell:cloudbell']; S.realm = { id: 'cloudbell', spawn: null };
    expect(askCtx(S, null, undefined, 1)).toMatchObject({ complete: false, land: undefined });
  });
  test('S-074: the "nothing" line names the emptiest land when it is another one', () => {
    const S = fixture('act1-bloomed');
    expect(ask(S, undefined, 1, { land: 'cloudbell' })).toMatchObject({ id: 'ui.ask.nothing.land', text: 'There\'s a lot still sleeping on Cloudbell Gardens.', source: 'nothing' });
    expect(ask(S, undefined, 1, { realm: 'cloudbell', land: 'home' }).id).toBe('ui.ask.nothing.home');   // home has its own words
    expect(ask(S, undefined, 1, { land: 'cloudbell', complete: true }).id).toBe('ui.ask.done.home');
  });
});
