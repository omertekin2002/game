// Keyboard bindings (js/keybinds.js): what a stored `keys` value turns into, the swap on a rebind, the keyboard map
// input.js builds from them, and the code → keycap label. Run with `bun test`. The module is pure (no DOM).
import { describe, expect, test } from 'bun:test';
import {
  KEY_ACTIONS, DEFAULT_KEYS, RESERVED, bindable, sanitizeKeys, effectiveKeys, bindKey, activeSecondary, buildKeymap, keyLabel,
} from '../js/keybinds.js';

describe('defaults', () => {
  test('every rebindable action has its own bindable default key, and pause is not one of them', () => {
    const codes = KEY_ACTIONS.map(([, c]) => c);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) expect(bindable(c), c).toBe(true);
    expect(KEY_ACTIONS.map(([a]) => a)).not.toContain('pause');
    expect(DEFAULT_KEYS).toMatchObject({ up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD', jump: 'Space', dash: 'ShiftLeft', interact: 'KeyE', map: 'KeyM', tool: 'KeyT', journal: 'KeyL' });
    expect(KEY_ACTIONS.slice(-2)).toEqual([['tool', 'KeyT'], ['journal', 'KeyL']]);   // S-035b, then S-037a: appended after map
  });

  test('the fixed keys are reserved', () => {
    for (const c of ['Escape', 'KeyP', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'NumpadEnter', 'Tab', 'Backquote']) {
      expect(RESERVED.has(c), c).toBe(true);
      expect(bindable(c), c).toBe(false);
    }
  });
});

describe('sanitizeKeys: a stored value', () => {
  test('a valid one is kept as is', () => {
    expect(sanitizeKeys({ jump: 'KeyO', map: 'Digit1' })).toEqual({ jump: 'KeyO', map: 'Digit1' });
  });

  test('anything that is no plain object gives no bindings', () => {
    for (const junk of [null, undefined, 7, 'KeyO', true, [], ['KeyO'], () => 1]) expect(sanitizeKeys(junk)).toEqual({});
  });

  test('wrong types, unknown actions, odd codes and reserved keys are dropped, per action', () => {
    const k = sanitizeKeys({
      jump: 7, attack: null, dash: { code: 'KeyO' }, potion: ['KeyO'], view: '', shoulder: 'Key T', lockOn: '<script>',
      interact: 'Escape', up: 'ArrowUp', down: 'KeyP', left: 'Tab', right: 'Backquote', pause: 'KeyO', sprint: 'KeyO',
      __proto__: { map: 'KeyZ' }, map: 'KeyU',
    });
    expect(k).toEqual({ map: 'KeyU' });
    expect(sanitizeKeys({ jump: 'x'.repeat(40) })).toEqual({});
  });

  test('a stored key equal to the default is not kept', () => {
    expect(sanitizeKeys({ jump: 'Space', dash: 'ShiftLeft' })).toEqual({});
  });

  test('two actions on one key both fall back to their defaults', () => {
    expect(sanitizeKeys({ jump: 'KeyO', attack: 'KeyO', map: 'KeyU' })).toEqual({ map: 'KeyU' });
  });

  test('a stored key that is another action\'s default falls back, and so does what that frees up', () => {
    expect(sanitizeKeys({ jump: 'KeyE' })).toEqual({});                       // E is interact's default
    // up on J (attack's default): up falls back to W; nothing else shares a key
    expect(sanitizeKeys({ up: 'KeyJ', map: 'KeyU' })).toEqual({ map: 'KeyU' });
    // a swap that is stored whole is fine
    expect(sanitizeKeys({ jump: 'KeyE', interact: 'Space' })).toEqual({ jump: 'KeyE', interact: 'Space' });
    // dropping jump (back to Space) makes it clash with interact on Space: both go back
    expect(sanitizeKeys({ jump: 'KeyR', interact: 'Space' })).toEqual({});
  });

  test('the result is frozen and never shares the input', () => {
    const raw = { jump: 'KeyO' }, k = sanitizeKeys(raw);
    expect(Object.isFrozen(k)).toBe(true);
    raw.jump = 'KeyY';
    expect(k.jump).toBe('KeyO');
  });

  test('effectiveKeys fills in the defaults', () => {
    expect(effectiveKeys({ jump: 'KeyO' })).toEqual({ ...DEFAULT_KEYS, jump: 'KeyO' });
    expect(effectiveKeys(undefined)).toEqual({ ...DEFAULT_KEYS });
  });
});

describe('S-035b: the tool action (T)', () => {
  test('rebinds, swaps and sanitizes like any action', () => {
    expect(bindKey({}, 'tool', 'KeyG')).toEqual({ keys: { tool: 'KeyG' }, swapped: null, error: null });
    const r = bindKey({}, 'tool', 'KeyE');                 // Use's key: Use takes T
    expect(r).toEqual({ keys: { tool: 'KeyE', interact: 'KeyT' }, swapped: 'interact', error: null });
    expect(bindKey(r.keys, 'interact', 'KeyE')).toEqual({ keys: {}, swapped: 'tool', error: null });   // back to the defaults
    expect(sanitizeKeys({ jump: 'KeyT' })).toEqual({});      // T is the tool's default
    expect(sanitizeKeys({ tool: 'KeyT' })).toEqual({});      // its own default is not stored
    expect(sanitizeKeys({ tool: 'Escape' })).toEqual({});    // reserved
    expect(bindKey({}, 'tool', 'Tab').error).toBe('reserved');
  });

  test('T gives tool in the keymap; a rebound tool frees it', () => {
    expect(buildKeymap({}).map.KeyT).toBe('tool');
    const { map } = buildKeymap({ tool: 'KeyG' });
    expect([map.KeyG, map.KeyT]).toEqual(['tool', undefined]);
  });
});

describe('S-037a: the journal action (L, Hoot\'s Field Notes)', () => {
  test('rebinds, swaps and sanitizes like any action', () => {
    expect(DEFAULT_KEYS.journal).toBe('KeyL');
    expect(bindKey({}, 'journal', 'KeyG')).toEqual({ keys: { journal: 'KeyG' }, swapped: null, error: null });
    const r = bindKey({}, 'journal', 'KeyM');               // the map's key: the map takes L
    expect(r).toEqual({ keys: { journal: 'KeyM', map: 'KeyL' }, swapped: 'map', error: null });
    expect(bindKey(r.keys, 'map', 'KeyM')).toEqual({ keys: {}, swapped: 'journal', error: null });   // back to the defaults
    expect(sanitizeKeys({ map: 'KeyL' })).toEqual({});       // L is the journal's default
    expect(sanitizeKeys({ journal: 'KeyL' })).toEqual({});   // its own default is not stored
    expect(sanitizeKeys({ journal: 'Escape' })).toEqual({}); // reserved
    expect(bindKey({}, 'journal', 'Tab').error).toBe('reserved');
  });

  test('L gives journal in the keymap; a rebound journal frees it', () => {
    expect(buildKeymap({}).map.KeyL).toBe('journal');
    const { map } = buildKeymap({ journal: 'KeyG' });
    expect([map.KeyG, map.KeyL]).toEqual(['journal', undefined]);
  });
});

describe('bindKey', () => {
  test('a free key is bound', () => {
    expect(bindKey({}, 'jump', 'KeyO')).toEqual({ keys: { jump: 'KeyO' }, swapped: null, error: null });
  });

  test('a key another action has swaps the two', () => {
    const r = bindKey({}, 'jump', 'KeyE');
    expect(r.swapped).toBe('interact');
    expect(r.keys).toEqual({ jump: 'KeyE', interact: 'Space' });
    // swapping back to the defaults stores nothing
    expect(bindKey(r.keys, 'interact', 'KeyE')).toEqual({ keys: {}, swapped: 'jump', error: null });
  });

  test('binding an action back to its own default drops it from storage', () => {
    expect(bindKey({ jump: 'KeyO', map: 'KeyU' }, 'jump', 'Space').keys).toEqual({ map: 'KeyU' });
  });

  test('its own key again changes nothing', () => {
    expect(bindKey({ jump: 'KeyO' }, 'jump', 'KeyO')).toEqual({ keys: { jump: 'KeyO' }, swapped: null, error: null });
  });

  test('reserved keys and unknown actions are refused and leave the bindings alone', () => {
    for (const c of ['Escape', 'KeyP', 'ArrowLeft', 'Enter', 'Tab', 'Backquote', '', null]) {
      expect(bindKey({ jump: 'KeyO' }, 'map', c)).toEqual({ keys: { jump: 'KeyO' }, swapped: null, error: 'reserved' });
    }
    expect(bindKey({}, 'pause', 'KeyO').error).toBe('unknown');
    expect(bindKey({}, 'sprint', 'KeyO').error).toBe('unknown');
  });
});

describe('buildKeymap', () => {
  test('defaults: the old fixed map, sprint on every roll key', () => {
    const { map, held } = buildKeymap({});
    expect(map).toEqual({
      KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
      KeyJ: 'attack', Space: 'jump', KeyK: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash',
      KeyE: 'interact', KeyF: 'interact', Enter: 'interact', NumpadEnter: 'interact', KeyR: 'potion', KeyV: 'view', KeyX: 'shoulder', KeyQ: 'lockOn',
      KeyM: 'map', Tab: 'map', KeyT: 'tool', KeyL: 'journal', Escape: 'pause', KeyP: 'pause',
    });
    expect(held).toEqual({ KeyK: 'sprint', ShiftLeft: 'sprint', ShiftRight: 'sprint' });
  });

  test('a rebound action leaves its old key and its extra keys; the fixed keys stay', () => {
    const { map, held } = buildKeymap({ jump: 'KeyO', dash: 'KeyG', map: 'KeyU', interact: 'KeyH' });
    expect(map.KeyO).toBe('jump');
    expect(map.Space).toBeUndefined();
    expect(map.KeyG).toBe('dash');
    for (const c of ['ShiftLeft', 'ShiftRight', 'KeyK', 'KeyF', 'Tab', 'KeyE', 'KeyM']) expect(map[c], c).toBeUndefined();
    expect(held).toEqual({ KeyG: 'sprint' });
    expect(map.KeyU).toBe('map');
    expect(map.KeyH).toBe('interact');
    expect([map.Enter, map.NumpadEnter, map.Escape, map.KeyP, map.ArrowUp]).toEqual(['interact', 'interact', 'pause', 'pause', 'up']);
  });

  test('a key bound to an action wins over another action\'s extra key', () => {
    const k = { jump: 'KeyK', attack: 'KeyF' };
    expect(activeSecondary(k)).toEqual({ dash: ['ShiftRight'], interact: [], map: ['Tab'] });
    const { map, held } = buildKeymap(k);
    expect(map.KeyK).toBe('jump');
    expect(map.KeyF).toBe('attack');
    expect(held).toEqual({ ShiftLeft: 'sprint', ShiftRight: 'sprint' });
  });
});

describe('keyLabel', () => {
  test('short names for codes', () => {
    const cases = {
      KeyT: 'T', Digit1: '1', Numpad1: 'Num 1', NumpadAdd: 'Num +', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl',
      AltLeft: 'Alt', Space: 'Space', Semicolon: ';', Quote: '\'', Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[',
      Minus: '-', Equal: '=', F5: 'F5', CapsLock: 'Caps Lock', ArrowUp: '↑', Escape: 'Esc', SomethingNew: 'SomethingNew',
    };
    for (const [c, l] of Object.entries(cases)) expect(keyLabel(c), c).toBe(l);
    expect(keyLabel(undefined)).toBe('');
  });
});
