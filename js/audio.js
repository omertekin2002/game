/* Starseed Isle — procedural audio (Web Audio API, zero assets). Classic script → G.audio. Nothing here ever throws.
 *
 *   G.audio.init()                      unlock / resume (user gesture; idempotent)
 *   G.audio.sfx(name, o?)               a sound; o = { x, y, z (world point: pan, distance gain, behind-you low-pass from
 *                                       the listener), vol, rate (pitch ×), pan (−1..1 without a position), dur, bus,
 *                                       at (start on the audio clock, ≤ 1 s ahead; default now), ref and max (S-092: at full
 *                                       loudness within ref m, gone at max m, for a bell that carries further than the rest) }.
 *                                       Unknown names are silent. A name the event layer claimed this frame or the
 *                                       next is dropped (so an old direct call never doubles an event-driven sound)
 *   G.audio.play(name, o?)              the same without the claim filter (the event layer, js/audio-bus.js)
 *   G.audio.listener(x, y, z, yaw)      the ear (WP5 module, every render frame): Pip's eye + the look yaw
 *   G.audio.place(x, y, z, ref?, max?)  → { pan, gain, lp, dist, front, behind } (the positional maths; tests)
 *   G.audio.emitter(name, o)            → { set(x, y, z), stop(), alive } a moving / long sound (≤ 6 live)
 *   G.audio.ambience(id | null, o?)     region bed crossfade (village / woods / peaks / shores / meadow, or an added
 *                                       bed); o.night 0..1, o.dim true / false (the land is dim: the beds' `dim` rows)
 *   G.audio.heartbeat(k, o?)            low-health beat (0 = off; 0..1 = how urgent, still soft) on the HUD's wall-clock
 *                                       beat: o = { period (s, TUNE.hud.beat), lead (fraction of a period) }
 *   G.audio.duck(k)                     music gain multiplier, eased (dialogue ducking)
 *   G.audio.echo([s, dB] | null)        S-059: every sound and the ambience heard once more, s later and dB quieter (one
 *                                       room's `echo`, js/dungeon-mod.js); null: none. Never the music
 *   G.audio.claim(names) / defer(names) event layer: claimed names drop direct calls; deferred ones wait for this task
 *   G.audio.config(o) / setVolumes({ music, sfx, amb })   TUNE.actors.audio / settings multipliers (0..1)
 *   G.audio.layer(n?)                   music layer level 0-9 (a track's `layers` parts play while level ≥ their minLevel),
 *                                       applied from the next bar; no argument → the level. A track starts at its
 *                                       startLayer (default 9) unless layer(n) was called since the last track started
 *   G.audio.music(track), setMuted, toggleMute, setMusicVolume, setSfxVolume, muted, current, ready, tracks, sfxNames
 *   G.audio.ahead(s)                    S-081: the running track's next s seconds (≤ 6) handed to the audio thread at once: the
 *                                       page is about to be busy that long (a realm swap under the sailing card), and the tune plays on
 *   G.audio.addTrack(name, def)         S-028: a realm's track (or a `from` variant) → true, or false + console.warn
 *                                       listing the problems (art-audio #music-format); never throws
 *   G.audio.addAmbience(name, bed)      S-028: a realm's ambience bed (wind, waves, ev, drone, tones, dim) → true / false
 *   G.audio.check(name)                 the track validator on a stored track → its problems ([] = fine)
 *   G.audio.track()                     the playing (or requested, before init) track's name; tracks / beds: live lists
 *   G.audio.render(name | [[name, o], …] | null, o, { sec, sr, listener, bed, track, layer }) → Promise<{ peak, rmsL, rmsR, hf, … }> offline
 *   G.audio.info()                      → { state, listener, voices, emitters, bed, duck, heart, volumes }
 * ?noaudio=1: G.audio is a stub (every call a no-op, no AudioContext).
 */
(function () {
  'use strict';

  var root = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : {});
  root.G = root.G || {};

  var noop = function () {};
  var DEAD = { set: noop, stop: noop, alive: false };
  if (/[?&]noaudio=1/.test((root.location && root.location.search) || '')) {
    root.G.audio = {
      init: function () { return false; }, sfx: noop, play: noop, music: noop, listener: noop, place: function () { return null; },
      emitter: function () { return DEAD; }, ambience: noop, heartbeat: noop, duck: noop, ahead: noop, echo: noop, claim: noop, defer: noop, config: noop,
      setVolumes: noop, setMuted: function (m) { return !!m; }, toggleMute: function () { return false; }, setMusicVolume: noop, layer: function () { return 0; },
      setSfxVolume: noop, muted: false, current: null, ready: false, tracks: [], beds: [], sfxNames: [], stub: true,
      addTrack: function () { return false; }, addAmbience: function () { return false; }, track: function () { return null; },
      check: function () { return []; },
      render: function () { return Promise.resolve(null); }, info: function () { return { stub: true }; }
    };
    return;
  }

  var MUTE_KEY = 'starseed-isle-muted';
  var FADE = 1.0;            // music crossfade seconds
  var LOOKAHEAD = 0.18;      // seconds scheduled ahead of the audio clock
  var TICK_MS = 25;

  /* ------------------------------------------------------------------ state */
  var ctx = null, offline = false;
  var master = null, comp = null, lim = null, musicBus = null, duckG = null, sfxBus = null, ambBus = null;
  var mRevIn = null, sRevIn = null, mSend = null, sSend = null;   // reverb sends (into the one shared convolver)
  var echoD = null, echoG = null, echoNow = null;                 // S-059: the echo's delay and gain, [s, dB] or null
  var noiseBuf = null;
  var timer = null;
  var cur = null;                 // current music instance
  var wanted = null;              // last requested track (so music() before init() works)
  var level = 9, levelSet = false; // music layer level (layer()); levelSet: layer(n) called since the last track start
  var muted = false;
  var musicVol = 0.35, sfxVol = 0.7, AMB_VOL = 0.6;
  var volK = { music: 1, sfx: 1, amb: 1 }, duckK = 1;
  var visHooked = false, gestureHooked = false;
  var live = {}, lastT = {}, liveAll = [];
  // positional: the ear (game convention: yaw = atan2(dx, dz), right = (−cos, sin)) and the TUNE.actors.audio numbers
  var lis = { x: 0, y: 0, z: 0, yaw: 0, set: false };
  var CFG = { ref: 2.5, max: 45, minGain: 0.03, lpFront: 18000, lpBehind: 1400, panK: 0.9 };
  var outNode = null, curRate = 1, curRev = 1, EMPTY = {}, curOpts = EMPTY;
  var emitters = [];
  var bed = null, bedId = null, night = 0, hbK = 0, hbN = null, hbPer = 0.9, hbLead = 0.15, hbLog = [];

  try { muted = root.localStorage && root.localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { muted = false; }

  // audio's own random numbers (mulberry32 from a fixed seed, like player-fx.js and vm/fx.js), never Math.random: what
  // sounds is decided on the audio clock (wall time: the per-sound rate limits, the music and ambience schedulers), so the
  // number of draws per frame varies run to run, and drawing them from Math.random moved the tests' seeded simulation
  // stream (a villager's wander after a talk; #184)
  var rs = 0x5eed1e55;
  function rnd() {
    rs = (rs + 0x6D2B79F5) | 0;
    var t = Math.imul(rs ^ (rs >>> 15), 1 | rs);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function rv(a) { return 1 + (rnd() * 2 - 1) * a; }          // random multiplier 1±a
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function clamp01(x) { x = +x; return x !== x ? 0 : Math.max(0, Math.min(1, x)); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function fin(v) { return typeof v === 'number' && isFinite(v); }
  function warn(m) { try { if (root.console && root.console.warn) root.console.warn('[audio] ' + m); } catch (e) { /* ignore */ } }

  /* --------------------------------------------------------------- primitives */
  function wire(node, o) {
    node.connect(o.dest || outNode || sfxBus);
    if (o.rev && !o.dest) {
      var s = ctx.createGain();
      s.gain.value = o.rev * curRev;
      node.connect(s);
      s.connect(sRevIn);
    }
  }

  function envelope(gp, t, v, a, h, d) {
    if (d <= a) d = a + 0.01;
    gp.setValueAtTime(0.0001, t);
    gp.linearRampToValueAtTime(v, t + a);
    if (h != null && h > a && h < d) gp.setValueAtTime(v, t + h);
    gp.exponentialRampToValueAtTime(0.0001, t + d);
    return d;
  }

  // oscillator voice. o: t,d,f,f1,fd,type,v,a,h,lp,lp1,q,vib[hz,depthHz],detune,dest,rev (sfx pitch × curRate)
  function T(o) {
    var t = o.t, v = o.v == null ? 0.3 : o.v, a = o.a == null ? 0.006 : o.a, k = o.dest ? 1 : curRate;
    var osc = ctx.createOscillator(), g = ctx.createGain(), last = osc;
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(Math.min(o.f * k, 18000), t);
    var d = Math.max(o.d, a + 0.01);
    if (o.f1 && o.f1 !== o.f) osc.frequency.exponentialRampToValueAtTime(Math.min(18000, Math.max(20, o.f1 * k)), t + (o.fd || d));
    if (o.detune) osc.detune.value = o.detune;
    if (o.vib) {
      var lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = o.vib[0];
      lg.gain.value = o.vib[1] * k;
      lfo.connect(lg); lg.connect(osc.frequency);
      lfo.start(t); lfo.stop(t + d + 0.1);
    }
    if (o.lp) {
      var fl = ctx.createBiquadFilter();
      fl.type = 'lowpass';
      fl.Q.value = o.q || 0.5;
      fl.frequency.setValueAtTime(o.lp, t);
      if (o.lp1) fl.frequency.exponentialRampToValueAtTime(o.lp1, t + d);
      osc.connect(fl); last = fl;
    }
    envelope(g.gain, t, v, a, o.h, d);
    last.connect(g);
    wire(g, o);
    osc.start(t);
    osc.stop(t + d + 0.05);
  }

  // filtered noise burst. o: t,d,f,f1,q,type,v,a,dest,rev
  function N(o) {
    var t = o.t, v = o.v == null ? 0.2 : o.v, a = o.a == null ? 0.004 : o.a, k = o.dest ? 1 : curRate;
    var d = Math.max(o.d, a + 0.01);
    var src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    fl.type = o.type || 'bandpass';
    fl.Q.value = o.q || 0.8;
    fl.frequency.setValueAtTime(Math.min(18000, (o.f || 1000) * k), t);
    if (o.f1) fl.frequency.exponentialRampToValueAtTime(Math.min(18000, o.f1 * k), t + d);
    envelope(g.gain, t, v, a, null, d);
    src.connect(fl); fl.connect(g);
    wire(g, o);
    src.start(t, rnd() * 1.4);
    src.stop(t + d + 0.05);
  }

  // glassy bell (sfx or music via dest)
  function bell(t, f, ring, v, dest, rev) {
    var o = { t: t, dest: dest, rev: rev };
    T({ t: t, dest: dest, rev: rev, f: f, d: ring, v: 0.26 * v, a: 0.004 });
    T({ t: t, dest: dest, rev: rev, f: f * 2.76, d: ring * 0.4, v: 0.07 * v, a: 0.003 });
    T({ t: t, dest: dest, rev: rev, f: f * 5.4, d: ring * 0.15, v: 0.025 * v, a: 0.002 });
    return o;
  }

  /* ------------------------------------------------------------------- graph */
  // the impulse: filtered noise, darker along the tail, a 12 ms fade-in, an exponential decay (IR_DECAY per second: about
  // the old 2.2 s power-curve tail over its first second, where the ear hears it) and a linear fade over the last IR_FADE
  // s. Built with running multiplies (no Math.pow per sample): the first gesture's graph build is ~4-5× cheaper
  var IR_DECAY = 1.7, IR_FADE = 0.3;
  function makeIR(c, sec) {
    var sr = c.sampleRate, len = Math.floor(sr * sec), inv = 1 / len;
    var buf = c.createBuffer(2, len, sr);
    var step = Math.exp(-IR_DECAY / sr), preN = sr * 0.012, fadeAt = len - Math.floor(sr * IR_FADE), fStep = 1 / Math.max(1, len - fadeAt);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch), lp = 0, env = 1, fade = 1;
      for (var i = 0; i < len; i++) {
        var k = 0.62 - 0.5 * i * inv;                 // tail gets darker
        lp += ((rnd() * 2 - 1) - lp) * k;
        var pre = i < preN ? i / preN : 1;
        if (i >= fadeAt) fade -= fStep;
        d[i] = lp * env * pre * (fade > 0 ? fade : 0);
        env *= step;
      }
    }
    return buf;
  }
  /** the reverb sends carry their bus's level (one convolver serves both buses, and returns past them): music = its
   *  volume × the duck × 0.7, sfx = its volume × 0.55 (the old per-bus return gains) */
  function sendLevels(t, tc) {
    try {
      if (mSend) mSend.gain.setTargetAtTime(0.7 * musicVol * volK.music * duckK, t, tc);
      if (sSend) sSend.gain.setTargetAtTime(0.55 * sfxVol * volK.sfx, t, tc);
    } catch (e) { /* ignore */ }
  }

  /** the whole bus graph on context c: music → duck → comp, sfx → comp, ambience → comp, comp → master → limiter */
  function makeGraph(c, live, echo) {
    var g = {};
    g.master = c.createGain(); g.master.gain.value = live && muted ? 0 : 1;
    g.comp = c.createDynamicsCompressor();
    g.comp.threshold.value = -14; g.comp.knee.value = 18; g.comp.ratio.value = 5;
    g.comp.attack.value = 0.004; g.comp.release.value = 0.22;
    g.lim = c.createDynamicsCompressor();           // a brick-wall-ish limiter: stacked sounds never clip
    g.lim.threshold.value = -3; g.lim.knee.value = 0; g.lim.ratio.value = 20;
    g.lim.attack.value = 0.002; g.lim.release.value = 0.12;
    g.musicBus = c.createGain(); g.musicBus.gain.value = musicVol * volK.music;
    g.duckG = c.createGain(); g.duckG.gain.value = duckK;
    g.sfxBus = c.createGain(); g.sfxBus.gain.value = sfxVol * volK.sfx;
    g.ambBus = c.createGain(); g.ambBus.gain.value = AMB_VOL * volK.amb;
    g.musicBus.connect(g.duckG); g.duckG.connect(g.comp); g.sfxBus.connect(g.comp); g.ambBus.connect(g.comp);
    g.comp.connect(g.master); g.master.connect(g.lim); g.lim.connect(c.destination);
    g.echoD = c.createDelay(1); g.echoG = c.createGain();      // one copy, no feedback (echo())
    g.echoD.delayTime.value = echo ? echo[0] : 0.25; g.echoG.gain.value = echo ? Math.pow(10, echo[1] / 20) : 0;
    g.sfxBus.connect(g.echoD); g.ambBus.connect(g.echoD); g.echoD.connect(g.echoG); g.echoG.connect(g.comp);
    var sr = c.sampleRate;
    g.noiseBuf = c.createBuffer(1, sr * 2, sr);
    var nd = g.noiseBuf.getChannelData(0);
    for (var i = 0; i < nd.length; i++) nd[i] = rnd() * 2 - 1;
    // ONE stereo reverb (1.2 s impulse) for music and sfx: each send keeps its own high-pass and carries its bus's level
    // (sendLevels), and the shared return goes to the compressor. Half the convolution work of the old two 2.2 s
    // reverbs, and a far shorter impulse to build on the first gesture
    var ir = makeIR(c, 1.2);
    var conv = c.createConvolver(); conv.buffer = ir;
    g.mRevIn = c.createBiquadFilter(); g.mRevIn.type = 'highpass'; g.mRevIn.frequency.value = 260;
    g.mSend = c.createGain(); g.mSend.gain.value = 0.7 * musicVol * volK.music * duckK;
    g.mRevIn.connect(g.mSend); g.mSend.connect(conv);
    g.sRevIn = c.createBiquadFilter(); g.sRevIn.type = 'highpass'; g.sRevIn.frequency.value = 300;
    g.sSend = c.createGain(); g.sSend.gain.value = 0.55 * sfxVol * volK.sfx;
    g.sRevIn.connect(g.sSend); g.sSend.connect(conv);
    conv.connect(g.comp);
    return g;
  }
  function useGraph(c, g) {
    ctx = c; master = g.master; comp = g.comp; lim = g.lim; musicBus = g.musicBus; duckG = g.duckG; sfxBus = g.sfxBus;
    ambBus = g.ambBus; mRevIn = g.mRevIn; sRevIn = g.sRevIn; mSend = g.mSend; sSend = g.sSend; noiseBuf = g.noiseBuf;
    echoD = g.echoD; echoG = g.echoG;
  }
  function graphNow() {
    return { ctx: ctx, g: { master: master, comp: comp, lim: lim, musicBus: musicBus, duckG: duckG, sfxBus: sfxBus, ambBus: ambBus, mRevIn: mRevIn, sRevIn: sRevIn, mSend: mSend, sSend: sSend, noiseBuf: noiseBuf, echoD: echoD, echoG: echoG } };
  }

  function build() {
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    var c;
    try { c = new AC({ latencyHint: 'interactive' }); } catch (e) { c = new AC(); }
    useGraph(c, makeGraph(c, true, echoNow));
    return true;
  }

  /* -------------------------------------------------------------- positional */
  /** where a world point sits for the ear: pan (−1 left … +1 right of the view), distance gain (inverse from ref,
   *  smoothly 0 at max), a low-pass that closes as the source goes behind (and a little with distance) */
  function place(x, y, z, ref, max) {
    ref = ref || CFG.ref; max = max || CFG.max;
    var dx = x - lis.x, dy = (fin(y) ? y : lis.y) - lis.y, dz = z - lis.z;
    var dh = Math.sqrt(dx * dx + dz * dz), dist = Math.sqrt(dh * dh + dy * dy);
    var fx = Math.sin(lis.yaw), fz = Math.cos(lis.yaw), rx = -Math.cos(lis.yaw), rz = Math.sin(lis.yaw);
    var side = dx * rx + dz * rz, front = dx * fx + dz * fz;
    var pan = dh > 0.05 ? clamp(side / Math.max(dh, 1), -1, 1) * CFG.panK : 0;
    var gain = (ref / Math.max(ref, dist)) * (1 - smooth(max * 0.7, max, dist));
    var behind = dh > 0.3 ? clamp(-front / dh, 0, 1) : 0;
    var lp = CFG.lpFront * Math.pow(CFG.lpBehind / CFG.lpFront, behind) * clamp(1 - dist / 120, 0.45, 1);
    gain *= 1 - 0.15 * behind;
    return { pan: pan, gain: gain, lp: lp, dist: dist, front: dh > 0.05 ? front / dh : 1, behind: behind };
  }
  function chain(c, P, bus) {
    var inG = c.createGain(), lp = c.createBiquadFilter(), out = c.createGain();
    var pn = c.createStereoPanner ? c.createStereoPanner() : null;
    lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.value = clamp(P.lp, 60, 20000);
    out.gain.value = P.gain;
    inG.connect(lp);
    if (pn) { pn.pan.value = clamp(P.pan, -1, 1); lp.connect(pn); pn.connect(out); } else lp.connect(out);
    out.connect(bus || sfxBus);
    return { input: inG, lp: lp, pan: pn, out: out };
  }
  function unchain(ch) { if (!ch) return; for (var k in ch) { try { if (ch[k] && ch[k].disconnect) ch[k].disconnect(); } catch (e) { /* ignore */ } } }


  /* ---------------------------------------------------------------- SFX bank */
  var SFX = {
    swing: function (t) {
      var p = rv(0.08);
      N({ t: t, d: 0.16, v: 0.2, a: 0.025, type: 'bandpass', f: 500 * p, f1: 2600 * p, q: 1.1 });
      T({ t: t, f: 260 * p, f1: 620 * p, d: 0.13, v: 0.07, type: 'triangle', a: 0.02 });
      return 0.2;
    },
    hit: function (t) {
      var p = rv(0.1);
      T({ t: t, f: 260 * p, f1: 90 * p, d: 0.13, v: 0.5 });
      T({ t: t, f: 520 * p, f1: 300 * p, d: 0.07, v: 0.14, type: 'triangle' });
      N({ t: t, d: 0.06, v: 0.16, type: 'highpass', f: 1800 });
      return 0.15;
    },
    enemyDie: function (t) {
      var p = rv(0.06);
      N({ t: t, d: 0.34, v: 0.26, a: 0.01, type: 'lowpass', f: 2400, f1: 260, q: 0.7 });
      T({ t: t, f: 680 * p, f1: 160 * p, d: 0.3, v: 0.26, vib: [18, 25] });
      T({ t: t + 0.05, f: 900 * p, f1: 350, d: 0.2, v: 0.09, type: 'triangle' });
      T({ t: t + 0.13, f: 1760 * p, d: 0.2, v: 0.07, rev: 0.2 });
      return 0.4;
    },
    hurt: function (t) {
      T({ t: t, f: 560, f1: 250, d: 0.26, v: 0.32, type: 'triangle', vib: [14, 18] });
      T({ t: t, f: 340, f1: 180, d: 0.22, v: 0.2 });
      N({ t: t, d: 0.06, v: 0.1, type: 'lowpass', f: 700 });
      return 0.3;
    },
    coin: function (t) {
      var p = rv(0.03);
      T({ t: t, f: 1318.5 * p, d: 0.09, v: 0.2, type: 'triangle', a: 0.002 });
      T({ t: t + 0.06, f: 1975.5 * p, d: 0.26, v: 0.2, type: 'triangle', a: 0.002, rev: 0.12 });
      T({ t: t + 0.06, f: 3951 * p, d: 0.1, v: 0.045 });
      return 0.34;
    },
    heart: function (t) {
      var n = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < n.length; i++) {
        T({ t: t + i * 0.075, f: n[i], d: 0.32, v: 0.19, a: 0.004, rev: 0.2 });
        T({ t: t + i * 0.075, f: n[i] * 2, d: 0.14, v: 0.04 });
      }
      return 0.65;
    },
    chest: function (t) {
      T({ t: t, f: 110, f1: 190, d: 0.32, v: 0.1, type: 'sawtooth', lp: 520, vib: [9, 7] });
      N({ t: t, d: 0.2, v: 0.08, type: 'lowpass', f: 320 });
      var n = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      for (var i = 0; i < n.length; i++) T({ t: t + 0.32 + i * 0.075, f: n[i], d: 0.4, v: 0.19, a: 0.004, rev: 0.28 });
      var c = [1046.5, 1318.5, 1568];
      for (var j = 0; j < c.length; j++) T({ t: t + 0.72, f: c[j], d: 0.8, v: 0.08, a: 0.01, rev: 0.3 });
      return 1.5;
    },
    dash: function (t) {
      N({ t: t, d: 0.22, v: 0.22, a: 0.03, type: 'bandpass', f: 700, f1: 3600, q: 0.9 });
      T({ t: t, f: 180, f1: 520, d: 0.18, v: 0.07 });
      return 0.26;
    },
    talk: function (t) {
      var p = rv(0.2);
      T({ t: t, f: 560 * p, f1: 610 * p, d: 0.04, v: 0.085, a: 0.004 });
      return 0.06;
    },
    menu: function (t) {
      var p = rv(0.01);
      T({ t: t, f: 880 * p, f1: 940 * p, d: 0.065, v: 0.15, type: 'triangle', a: 0.003 });
      return 0.09;
    },
    select: function (t) {
      T({ t: t, f: 660, d: 0.11, v: 0.19, type: 'triangle', a: 0.004 });
      T({ t: t + 0.06, f: 990, d: 0.2, v: 0.19, type: 'triangle', a: 0.004, rev: 0.12 });
      return 0.28;
    },
    cancel: function (t) {
      T({ t: t, f: 520, d: 0.1, v: 0.17, type: 'triangle', a: 0.004 });
      T({ t: t + 0.07, f: 390, d: 0.16, v: 0.17, type: 'triangle', a: 0.004 });
      return 0.25;
    },
    bossHit: function (t) {
      T({ t: t, f: 170, f1: 45, d: 0.32, v: 0.6 });
      T({ t: t, f: 220, f1: 80, d: 0.14, v: 0.14, type: 'sawtooth', lp: 600 });
      N({ t: t, d: 0.22, v: 0.3, type: 'lowpass', f: 1000, f1: 200 });
      T({ t: t, f: 1100, d: 0.28, v: 0.1, rev: 0.1 });
      T({ t: t, f: 1700, d: 0.18, v: 0.06 });
      return 0.38;
    },
    bossDie: function (t) {
      T({ t: t, f: 130, f1: 30, d: 1.7, v: 0.5, a: 0.03 });
      N({ t: t, d: 1.7, v: 0.32, a: 0.05, type: 'lowpass', f: 700, f1: 90 });
      for (var i = 0; i < 4; i++) {
        var tt = t + 0.25 + i * 0.3;
        N({ t: tt, d: 0.22, v: 0.24, type: 'lowpass', f: 1600, f1: 280 });
        T({ t: tt, f: 520 * rv(0.1), f1: 150, d: 0.26, v: 0.18 });
      }
      var n = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093];
      for (var j = 0; j < n.length; j++) bell(t + 1.45 + j * 0.09, n[j], 0.9, 0.7, null, 0.35);
      for (var k = 0; k < 3; k++) T({ t: t + 2.05, f: [523.25, 659.25, 783.99][k], d: 1.1, v: 0.1, a: 0.02, rev: 0.4 });
      return 3.2;
    },
    seed: function (t) {
      var n = [783.99, 987.77, 1174.7, 1568, 1975.5, 2349.3];
      for (var i = 0; i < n.length; i++) bell(t + i * 0.075, n[i], 0.7, 0.75, null, 0.35);
      T({ t: t, f: 392, d: 1.1, v: 0.08, type: 'triangle', a: 0.25, rev: 0.3 });
      return 1.3;
    },
    fanfare: function (t) {
      var seq = [[392, 0, 0.13], [523.25, 0.14, 0.13], [659.25, 0.28, 0.13], [783.99, 0.42, 0.36],
                 [659.25, 0.84, 0.15], [783.99, 1.0, 0.15], [1046.5, 1.16, 0.95]];
      for (var i = 0; i < seq.length; i++) {
        var s = seq[i], f = s[0];
        T({ t: t + s[1], f: f, d: s[2] + 0.12, h: s[2], v: 0.15, type: 'square', lp: 2400, a: 0.01, rev: 0.2 });
        T({ t: t + s[1], f: f, d: s[2] + 0.12, h: s[2], v: 0.16, type: 'triangle', a: 0.01 });
        T({ t: t + s[1], f: f * 2, d: s[2] + 0.1, h: s[2] * 0.5, v: 0.03 });
      }
      var ch = [261.63, 329.63, 392, 523.25];
      for (var j = 0; j < ch.length; j++) T({ t: t + 1.16, f: ch[j], d: 1.15, h: 0.7, v: 0.09, type: 'triangle', a: 0.02, rev: 0.25 });
      for (var k = 0; k < 4; k++) bell(t + 1.3 + k * 0.1, [2093, 2637, 3136, 4186][k], 0.5, 0.35, null, 0.3);
      return 2.3;
    },
    bush: function (t) {
      var p = rv(0.1);
      N({ t: t, d: 0.1, v: 0.17, a: 0.01, type: 'bandpass', f: 3200 * p, f1: 5200 * p, q: 0.8 });
      N({ t: t + 0.05, d: 0.1, v: 0.14, a: 0.01, type: 'bandpass', f: 2800 * p, f1: 4600 * p, q: 0.8 });
      T({ t: t, f: 600 * p, f1: 400, d: 0.06, v: 0.06, type: 'triangle' });
      return 0.2;
    },
    pot: function (t) {
      var p = rv(0.08);
      T({ t: t, f: 220, f1: 120, d: 0.1, v: 0.2 });
      N({ t: t, d: 0.05, v: 0.22, type: 'highpass', f: 2500 });
      N({ t: t + 0.03, d: 0.05, v: 0.18, type: 'highpass', f: 3500 });
      N({ t: t + 0.07, d: 0.06, v: 0.14, type: 'highpass', f: 3000 });
      T({ t: t, f: 1500 * p, f1: 900, d: 0.1, v: 0.11, type: 'triangle' });
      T({ t: t + 0.02, f: 2300 * p, d: 0.13, v: 0.06, rev: 0.1 });
      return 0.3;
    },
    stomp: function (t) {
      T({ t: t, f: 130, f1: 38, d: 0.42, v: 0.75 });
      T({ t: t, f: 90, f1: 40, d: 0.3, v: 0.28, type: 'triangle' });
      N({ t: t, d: 0.32, v: 0.42, type: 'lowpass', f: 520, f1: 80 });
      return 0.5;
    },
    shoot: function (t) {
      var p = rv(0.06);
      T({ t: t, f: 880 * p, f1: 330 * p, d: 0.17, v: 0.2, type: 'triangle', a: 0.005 });
      N({ t: t, d: 0.11, v: 0.09, type: 'bandpass', f: 2200, f1: 900 });
      return 0.2;
    },
    splash: function (t) {
      N({ t: t, d: 0.42, v: 0.3, a: 0.02, type: 'bandpass', f: 1400, f1: 500, q: 0.7, rev: 0.15 });
      T({ t: t + 0.05, f: 350, f1: 800, d: 0.1, v: 0.12 });
      T({ t: t + 0.12, f: 450, f1: 1000, d: 0.09, v: 0.1 });
      return 0.5;
    },
    bubble: function (t) {
      var p = rv(0.15);
      T({ t: t, f: 380 * p, f1: 900 * p, d: 0.13, v: 0.2, a: 0.01 });
      T({ t: t + 0.12, f: 1800 * p, d: 0.04, v: 0.05 });
      N({ t: t + 0.13, d: 0.025, v: 0.07, type: 'highpass', f: 4000 });
      return 0.2;
    },
    snow: function (t) {
      N({ t: t, d: 0.3, v: 0.2, a: 0.04, type: 'lowpass', f: 3000, f1: 900, q: 0.5 });
      N({ t: t + 0.02, d: 0.05, v: 0.05, type: 'highpass', f: 5000 });
      T({ t: t, f: 2600, d: 0.15, v: 0.03, rev: 0.15 });
      return 0.35;
    },
    potion: function (t) {
      for (var i = 0; i < 3; i++) T({ t: t + i * 0.1, f: 320 + i * 60, f1: 520 + i * 60, d: 0.1, v: 0.2, a: 0.01 });
      var n = [1046.5, 1318.5, 1568, 2093];
      for (var j = 0; j < n.length; j++) T({ t: t + 0.36 + j * 0.065, f: n[j], d: 0.3, v: 0.11, a: 0.004, rev: 0.25 });
      return 0.85;
    },
    buy: function (t) {
      bell(t, 1568, 0.3, 0.8, null, 0.15);
      bell(t + 0.09, 2093, 0.6, 0.9, null, 0.2);
      N({ t: t, d: 0.03, v: 0.06, type: 'highpass', f: 6000 });
      N({ t: t + 0.09, d: 0.03, v: 0.06, type: 'highpass', f: 6500 });
      return 0.8;
    },
    error: function (t) {
      T({ t: t, f: 250, d: 0.1, v: 0.13, type: 'square', lp: 900, a: 0.008 });
      T({ t: t + 0.11, f: 190, d: 0.17, v: 0.13, type: 'square', lp: 800, a: 0.008 });
      return 0.32;
    },
    death: function (t) {
      T({ t: t, f: 700, f1: 110, d: 1.1, v: 0.28, type: 'triangle', vib: [7, 40] });
      T({ t: t, f: 350, f1: 55, d: 1.1, v: 0.2, vib: [5, 14] });
      T({ t: t + 1.05, f: 300, f1: 120, d: 0.18, v: 0.18 });
      return 1.4;
    },
    door: function (t) {
      T({ t: t, f: 160, f1: 90, d: 0.1, v: 0.34 });
      T({ t: t + 0.03, f: 140, f1: 210, d: 0.26, v: 0.07, type: 'sawtooth', lp: 450, vib: [11, 8] });
      T({ t: t + 0.3, f: 120, f1: 70, d: 0.13, v: 0.3 });
      N({ t: t + 0.3, d: 0.1, v: 0.1, type: 'lowpass', f: 500 });
      return 0.5;
    },
    place: (function () {
      var i = 0, n = [784, 987.77, 1174.7];
      return function (t) {
        var f = n[i++ % n.length];
        bell(t, f, 1.3, 0.9, null, 0.4);
        bell(t, f * 2, 0.8, 0.35, null, 0.4);
        T({ t: t, f: f / 2, d: 1.1, v: 0.1, type: 'triangle', a: 0.3, rev: 0.4 });
        N({ t: t, d: 0.5, v: 0.04, a: 0.2, type: 'bandpass', f: 3000, f1: 6000, q: 2 });
        return 1.5;
      };
    })(),
    bloom: function (t) {
      var m = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88];
      for (var i = 0; i < m.length; i++) {
        var f = mtof(m[i]);
        T({ t: t + i * 0.09, f: f, d: 0.9, v: 0.15, type: 'triangle', a: 0.004, lp: 4000, rev: 0.4 });
        T({ t: t + i * 0.09, f: f * 2, d: 0.35, v: 0.03 });
      }
      var ch = [261.63, 329.63, 392, 523.25, 659.25, 784];
      for (var j = 0; j < ch.length; j++) T({ t: t + 1.2, f: ch[j], d: 2.3, h: 1.1, v: 0.1, type: 'triangle', a: 0.15, rev: 0.45 });
      for (var k = 0; k < 10; k++) T({ t: t + 1.2 + k * 0.12, f: 2000 + rnd() * 2200, d: 0.22, v: 0.045, rev: 0.4 });
      return 3.6;
    },
    step: function (t) {
      var p = rv(0.2);
      N({ t: t, d: 0.045, v: 0.05, a: 0.004, type: 'lowpass', f: 700 * p });
      T({ t: t, f: 95 * p, f1: 60, d: 0.05, v: 0.035 });
      return 0.07;
    }
  };

  /* ------------------------------------------------- SFX bank: WP5 additions */
  // All soft and round (triangle / sine bodies, filtered noise, no harsh square leads); cues for danger are short and
  // readable rather than scary. o = the call's options (o.dur stretches the timed ones).
  function chirp(t, f0, f1, d, v, type) { T({ t: t, f: f0, f1: f1, d: d, v: v, type: type || 'sine', a: 0.004 }); }
  var MORE = {
    // ---- footsteps per surface (EV.STEP; every step, quiet, panned ±0.15 by foot)
    step_grass: function (t) { var p = rv(0.15); N({ t: t, d: 0.06, v: 0.225, a: 0.004, type: 'bandpass', f: 2400 * p, f1: 1400 * p, q: 0.7 }); T({ t: t, f: 90 * p, f1: 60, d: 0.05, v: 0.105 }); return 0.08; },
    step_dirt: function (t) { var p = rv(0.15); N({ t: t, d: 0.05, v: 0.24, a: 0.003, type: 'lowpass', f: 950 * p, f1: 420 }); T({ t: t, f: 85 * p, f1: 55, d: 0.06, v: 0.15 }); return 0.08; },
    step_sand: function (t) { var p = rv(0.15); N({ t: t, d: 0.07, v: 0.21, a: 0.006, type: 'bandpass', f: 3600 * p, q: 1.4 }); N({ t: t + 0.022, d: 0.05, v: 0.135, type: 'bandpass', f: 2700 * p, q: 1.6 }); return 0.1; },
    step_snow: function (t) { var p = rv(0.12); for (var i = 0; i < 3; i++) N({ t: t + i * 0.018, d: 0.03, v: 0.18, a: 0.002, type: 'bandpass', f: (1500 + i * 500) * p, q: 2.5 }); T({ t: t, f: 120 * p, f1: 70, d: 0.05, v: 0.09 }); return 0.1; },
    step_wood: function (t) { var p = rv(0.1); T({ t: t, f: 200 * p, f1: 150 * p, d: 0.07, v: 0.3, type: 'triangle' }); N({ t: t, d: 0.03, v: 0.135, type: 'bandpass', f: 750 * p, q: 1.2 }); return 0.09; },
    step_stone: function (t) { var p = rv(0.1); T({ t: t, f: 950 * p, f1: 700 * p, d: 0.025, v: 0.135, type: 'triangle' }); N({ t: t, d: 0.03, v: 0.18, type: 'highpass', f: 2500 }); T({ t: t, f: 80, f1: 60, d: 0.04, v: 0.105 }); return 0.06; },
    step_wade: function (t) { var p = rv(0.15); N({ t: t, d: 0.16, v: 0.33, a: 0.01, type: 'bandpass', f: 1300 * p, f1: 600 * p, q: 0.9 }); T({ t: t + 0.03, f: 380 * p, f1: 700 * p, d: 0.06, v: 0.135 }); return 0.2; },
    // ---- jump / land (C2)
    jump: function (t) { var p = rv(0.06); T({ t: t, f: 330 * p, f1: 560 * p, d: 0.09, v: 0.11, type: 'triangle', a: 0.01 }); N({ t: t, d: 0.12, v: 0.06, a: 0.02, type: 'bandpass', f: 900, f1: 2200, q: 0.8 }); return 0.14; },
    land: function (t) { var p = rv(0.08); T({ t: t, f: 120 * p, f1: 60, d: 0.1, v: 0.24 }); N({ t: t, d: 0.09, v: 0.1, type: 'lowpass', f: 900, f1: 300 }); return 0.14; },
    landHeavy: function (t) { T({ t: t, f: 100, f1: 45, d: 0.2, v: 0.34 }); N({ t: t, d: 0.18, v: 0.2, type: 'lowpass', f: 700, f1: 160 }); T({ t: t + 0.02, f: 300, f1: 200, d: 0.06, v: 0.05, type: 'triangle' }); return 0.24; },
    // ---- sword: three whooshes (A forehand sweeps up, B backhand sweeps down, C overhead: wind-up hiss, then the chop)
    swingA: function (t) { var p = rv(0.06); N({ t: t, d: 0.17, v: 0.26, a: 0.025, type: 'bandpass', f: 520 * p, f1: 2800 * p, q: 1.1 }); T({ t: t, f: 260 * p, f1: 640 * p, d: 0.13, v: 0.06, type: 'triangle', a: 0.02 }); return 0.2; },
    swingB: function (t) { var p = rv(0.06); N({ t: t, d: 0.17, v: 0.19, a: 0.02, type: 'bandpass', f: 2600 * p, f1: 700 * p, q: 1.1 }); T({ t: t, f: 600 * p, f1: 300 * p, d: 0.13, v: 0.055, type: 'triangle', a: 0.02 }); return 0.2; },
    swingC: function (t) { var p = rv(0.05); N({ t: t, d: 0.11, v: 0.1, a: 0.05, type: 'bandpass', f: 400 * p, f1: 1200 * p, q: 1.0 }); N({ t: t + 0.09, d: 0.16, v: 0.13, a: 0.01, type: 'bandpass', f: 2400 * p, f1: 500 * p, q: 1.0 }); T({ t: t + 0.09, f: 380 * p, f1: 150 * p, d: 0.16, v: 0.05, type: 'triangle' }); return 0.27; },
    swingSparkle: function (t) { for (var i = 0; i < 3; i++) T({ t: t + 0.03 + i * 0.035, f: [2637, 3136, 3951][i], d: 0.12, v: 0.035, a: 0.002 }); return 0.2; },
    clink: function (t) { var p = rv(0.04); T({ t: t, f: 2093 * p, d: 0.3, v: 0.13, a: 0.002, rev: 0.15 }); T({ t: t, f: 3140 * p, d: 0.18, v: 0.07, a: 0.002 }); T({ t: t, f: 5770 * p, d: 0.08, v: 0.03, a: 0.001 }); N({ t: t, d: 0.02, v: 0.12, type: 'highpass', f: 5000 }); return 0.32; },
    squish: function (t) { var p = rv(0.1); T({ t: t, f: 320 * p, f1: 160 * p, d: 0.1, v: 0.12, vib: [30, 30] }); return 0.12; },
    pop: function (t) { var p = rv(0.1); T({ t: t, f: 600 * p, f1: 1300 * p, d: 0.07, v: 0.3, a: 0.003 }); N({ t: t, d: 0.05, v: 0.16, type: 'bandpass', f: 2200, q: 1 }); return 0.1; },
    tink: function (t) { var p = rv(0.08); T({ t: t, f: 2600 * p, d: 0.05, v: 0.06, type: 'triangle', a: 0.001 }); return 0.07; },
    // ---- enemies: the notice chirp, the off-view announce, one wind-up cue each, the attack releases
    alert: function (t) { var p = rv(0.05); chirp(t, 880 * p, 1240 * p, 0.07, 0.13, 'triangle'); chirp(t + 0.08, 1180 * p, 1760 * p, 0.09, 0.13, 'triangle'); return 0.2; },
    announce: function (t) { var p = rv(0.03); chirp(t, 1320 * p, 1250 * p, 0.09, 0.12, 'triangle'); chirp(t + 0.12, 990 * p, 930 * p, 0.13, 0.12, 'triangle'); return 0.28; },
    windup_slime: function (t, o) { var d = o.dur || 0.4; T({ t: t, f: 260, f1: 120, fd: d, d: d + 0.04, v: 0.14, type: 'triangle', vib: [16, 24] }); return d + 0.06; },
    boing: function (t) { var p = rv(0.08); T({ t: t, f: 170 * p, f1: 430 * p, d: 0.18, v: 0.14, vib: [22, 18] }); return 0.2; },
    windup_mushroom: function (t, o) { var d = o.dur || 0.55; N({ t: t, d: d, v: 0.12, a: d * 0.75, type: 'bandpass', f: 650, f1: 2200, q: 1.2 }); T({ t: t, f: 300, f1: 430, d: d, v: 0.045, a: d * 0.6, type: 'triangle' }); return d + 0.05; },
    windup_bat: function (t) { var p = rv(0.06); chirp(t, 2300 * p, 2950 * p, 0.05, 0.08); chirp(t + 0.11, 2450 * p, 3100 * p, 0.05, 0.08); N({ t: t, d: 0.3, v: 0.05, a: 0.02, type: 'bandpass', f: 600, q: 0.8 }); return 0.32; },
    swoop: function (t) { N({ t: t, d: 0.35, v: 0.12, a: 0.04, type: 'bandpass', f: 1900, f1: 550, q: 1.1 }); return 0.38; },
    windup_bee: function (t, o) { var d = o.dur || 0.7; T({ t: t, f: 175, f1: 330, d: d, v: 0.07, a: 0.06, type: 'sawtooth', lp: 1100, vib: [28, 14] }); return d + 0.05; },
    zip: function (t) { T({ t: t, f: 330, f1: 520, d: 0.3, v: 0.07, type: 'sawtooth', lp: 1600, vib: [34, 16] }); N({ t: t, d: 0.25, v: 0.05, type: 'bandpass', f: 1400, f1: 2400 }); return 0.32; },
    windup_crab: function (t) { for (var i = 0; i < 4; i++) { var tt = t + i * 0.14; N({ t: tt, d: 0.02, v: 0.14, a: 0.001, type: 'bandpass', f: 2600, q: 2 }); T({ t: tt, f: 1300, d: 0.025, v: 0.06, type: 'triangle', a: 0.001 }); } return 0.5; },
    scuttle: function (t) { for (var i = 0; i < 6; i++) N({ t: t + i * 0.06, d: 0.02, v: 0.06, a: 0.001, type: 'bandpass', f: 3000 * rv(0.1), q: 2 }); return 0.4; },
    windup_snowpuff: function (t, o) { var d = o.dur || 0.6; N({ t: t, d: d, v: 0.1, a: d * 0.7, type: 'lowpass', f: 400, f1: 2600, q: 0.7 }); for (var i = 0; i < 3; i++) T({ t: t + d * (0.35 + i * 0.2), f: [2093, 2637, 3136][i], d: 0.2, v: 0.03, a: 0.003 }); return d + 0.1; },
    throw: function (t) { N({ t: t, d: 0.12, v: 0.12, a: 0.01, type: 'bandpass', f: 900, f1: 2400, q: 1 }); T({ t: t, f: 300, f1: 620, d: 0.1, v: 0.05, type: 'triangle' }); return 0.14; },
    whistle: function (t, o) { var d = Math.max(0.3, o.dur || 0.9); T({ t: t, f: 1700, f1: 760, d: d, v: 0.06, a: 0.05, vib: [6, 10] }); return d + 0.05; },
    emerge_ground: function (t) { T({ t: t, f: 180, f1: 460, d: 0.35, v: 0.09, vib: [18, 30] }); for (var i = 0; i < 3; i++) T({ t: t + 0.1 + i * 0.12, f: 500 + i * 160, f1: 900 + i * 160, d: 0.05, v: 0.04 }); return 0.5; },
    emerge_sky: function (t) { N({ t: t, d: 0.5, v: 0.07, a: 0.05, type: 'bandpass', f: 2200, f1: 700, q: 1 }); T({ t: t + 0.3, f: 1200, f1: 900, d: 0.15, v: 0.04, type: 'triangle' }); return 0.55; },
    emerge_bush: function (t) { N({ t: t, d: 0.12, v: 0.1, a: 0.01, type: 'bandpass', f: 3200, f1: 5000, q: 0.8 }); N({ t: t + 0.08, d: 0.14, v: 0.08, a: 0.01, type: 'bandpass', f: 2800, f1: 4400, q: 0.8 }); return 0.25; },
    emerge_water: function (t) { N({ t: t, d: 0.3, v: 0.14, a: 0.02, type: 'bandpass', f: 1400, f1: 500, q: 0.8 }); T({ t: t + 0.08, f: 350, f1: 800, d: 0.1, v: 0.06 }); return 0.35; },
    // ---- bosses: wind-up cues by attack kind (cute grumbles, never roars), releases, impacts
    windSlam: function (t, o) { var d = o.dur || 0.55; T({ t: t, f: 150, f1: 96, fd: d, d: d + 0.05, v: 0.2, type: 'triangle', vib: [9, 7] }); N({ t: t, d: d, v: 0.06, a: d * 0.5, type: 'lowpass', f: 320 }); return d + 0.1; },
    windShot: function (t, o) { var d = o.dur || 0.6; N({ t: t, d: d, v: 0.14, a: d * 0.7, type: 'bandpass', f: 500, f1: 1700, q: 1.1 }); T({ t: t, f: 220, f1: 330, d: d, v: 0.05, a: d * 0.5, type: 'triangle' }); return d + 0.05; },
    windCharge: function (t, o) { var d = o.dur || 0.8; for (var i = 0; i < 3; i++) N({ t: t + i * d * 0.3, d: d * 0.22, v: 0.11, a: 0.03, type: 'bandpass', f: 1500 * rv(0.1), q: 1.5 }); T({ t: t, f: 120, f1: 105, d: d, v: 0.1, type: 'triangle', vib: [11, 5] }); return d + 0.05; },
    // S-061a Sir Rollo: gravel ground under him as he curls up and winds himself up; the drop into a pit-plate, a deep clunk, the
    // plate's click and the roots creaking tight
    rolloCrunch: function (t) {
      N({ t: t, d: 0.7, v: 0.2, a: 0.05, type: 'bandpass', f: 380, f1: 900, q: 0.8 });
      for (var i = 0; i < 9; i++) N({ t: t + 0.03 + i * 0.07 - i * i * 0.0022, d: 0.04, v: 0.1 + i * 0.008, a: 0.002, type: 'bandpass', f: 700 + ((i * 397) % 900), q: 2 });
      return 0.75;
    },
    rolloClunk: function (t) {
      T({ t: t, f: 120, f1: 58, d: 0.3, v: 0.34 }); N({ t: t, d: 0.12, v: 0.22, type: 'lowpass', f: 700 });
      T({ t: t + 0.12, f: 1250, f1: 880, d: 0.05, v: 0.12, type: 'triangle', a: 0.001 });
      T({ t: t + 0.18, f: 150, f1: 215, d: 0.4, v: 0.06, type: 'sawtooth', lp: 620, vib: [12, 10], a: 0.04 });
      return 0.65;
    },
    chargeLock: function (t) { T({ t: t, f: 1400, f1: 1100, d: 0.04, v: 0.12, type: 'triangle', a: 0.001 }); N({ t: t, d: 0.02, v: 0.1, type: 'highpass', f: 3500 }); return 0.06; },
    windLunge: function (t) { for (var i = 0; i < 4; i++) { var tt = t + [0, 0.13, 0.34, 0.47][i]; N({ t: tt, d: 0.03, v: 0.17, a: 0.001, type: 'bandpass', f: 1800, q: 2 }); T({ t: tt, f: 900, d: 0.04, v: 0.08, type: 'triangle', a: 0.001 }); } return 0.55; },
    snap: function (t) { T({ t: t, f: 700, f1: 300, d: 0.08, v: 0.13, type: 'sawtooth', lp: 1600 }); N({ t: t, d: 0.04, v: 0.12, type: 'highpass', f: 3000 }); return 0.1; },
    windLeap: function (t, o) { var d = o.dur || 0.45; T({ t: t, f: 200, f1: 150, d: d, v: 0.12, type: 'triangle' }); N({ t: t, d: d, v: 0.08, a: d * 0.6, type: 'bandpass', f: 600, f1: 1500 }); return d + 0.05; },
    hup: function (t) { T({ t: t, f: 260, f1: 540, d: 0.14, v: 0.16, type: 'triangle' }); return 0.16; },
    leapWhistle: function (t, o) { var d = Math.max(0.5, o.dur || 1.15), h = d * 0.45; T({ t: t, f: 640, f1: 1500, d: h, h: h * 0.8, v: 0.09, a: 0.08, vib: [5, 12] }); T({ t: t + h, f: 1500, f1: 520, d: d - h, v: 0.1, a: 0.02, vib: [5, 12] }); return d + 0.05; },
    windSummon: function (t) { for (var i = 0; i < 4; i++) bell(t + i * 0.12, [784, 988, 1175, 1568][i], 0.5, 0.45, null, 0.2); return 0.9; },
    summon: function (t) { N({ t: t, d: 0.3, v: 0.1, type: 'lowpass', f: 1800, f1: 300 }); T({ t: t, f: 520, f1: 1040, d: 0.2, v: 0.06 }); return 0.35; },
    windRing: function (t) { T({ t: t, f: 300, f1: 210, d: 0.16, v: 0.13, type: 'triangle' }); return 0.18; },
    // S-042 archetypes: the swarm darter's rising buzz (its glow), the ghost's rising glass chime (its swell; the sound
    // comes before the shape) and its squeak when light first touches it
    swarmBuzz: function (t, o) { var d = o.dur || 0.6; T({ t: t, f: 220, f1: 520, fd: d, d: d + 0.04, v: 0.06, a: 0.04, type: 'sawtooth', lp: 1500, vib: [38, 18] }); return d + 0.06; },
    ghostChime: function (t, o) { var d = o.dur || 0.65; for (var i = 0; i < 4; i++) bell(t + i * d * 0.22, [1568, 1865, 2217, 2637][i], 0.5, 0.18 + i * 0.05, null, 0.35); T({ t: t, f: 880, f1: 1760, d: d, v: 0.025, a: d * 0.5, type: 'triangle', rev: 0.3 }); return d + 0.4; },
    // S-058 the Dimling: its wind-up, one pure note rising a fifth; its small flinch when light first touches it;
    // and how it comes into sight, a breath
    dimChime: function (t, o) { var d = o.dur || 0.65; T({ t: t, f: 880, f1: 1320, fd: d, d: d + 0.05, h: d * 0.8, v: 0.05, a: 0.04, rev: 0.35 }); return d + 0.3; },
    dimSqueak: function (t) { var p = rv(0.05); chirp(t, 1250 * p, 1900 * p, 0.09, 0.05); chirp(t + 0.11, 1700 * p, 1150 * p, 0.12, 0.035); return 0.25; },
    emerge_fade: function (t) { N({ t: t, d: 0.6, v: 0.035, a: 0.25, type: 'bandpass', f: 900, f1: 1600, q: 0.8 }); T({ t: t + 0.1, f: 660, f1: 740, d: 0.5, v: 0.02, a: 0.2, rev: 0.4 }); return 0.7; },
    squeak: function (t) { var p = rv(0.06); chirp(t, 1400 * p, 2300 * p, 0.07, 0.06, 'triangle'); chirp(t + 0.08, 2000 * p, 1500 * p, 0.06, 0.04, 'triangle'); return 0.16; },
    // S-089 Duskwick: the Sizzle Beetle's belly hissing hotter and the Coco Clonk's wobble, both rising through the wind-up;
    // a coconut cracking in two; and how a beetle comes up, sand running off its shell
    beetleHiss: function (t, o) { var d = o.dur || 0.65; N({ t: t, d: d, v: 0.07, type: 'highpass', f: 2200, f1: 4200 }); return d + 0.05; },
    cocoWobble: function (t, o) { var d = o.dur || 0.6; T({ t: t, f: 300, f1: 520, d: d, v: 0.05, type: 'triangle', vib: [9, 20] }); return d + 0.05; },
    coconutCrack: function (t) { N({ t: t, d: 0.12, v: 0.12, type: 'bandpass', f: 900 }); T({ t: t, f: 430, f1: 230, d: 0.07, v: 0.16, a: 0.001, type: 'triangle' }); return 0.14; },
    emerge_sand: function (t) { N({ t: t, d: 0.45, v: 0.07, a: 0.08, type: 'bandpass', f: 3000, f1: 1800, q: 0.9 }); T({ t: t + 0.05, f: 170, f1: 330, d: 0.3, v: 0.06, vib: [16, 20] }); return 0.55; },
    rumble: function (t, o) { var d = Math.max(0.5, o.dur || 2.2); N({ t: t, d: d, v: 0.22, a: 0.05, type: 'lowpass', f: 220, f1: 120, q: 0.7 }); T({ t: t, f: 58, f1: 46, d: d, v: 0.14, vib: [7, 4] }); return d + 0.05; },
    slide: function (t) { N({ t: t, d: 0.5, v: 0.12, a: 0.03, type: 'bandpass', f: 3200, f1: 1400, q: 0.9 }); return 0.55; },
    bonk: function (t) { T({ t: t, f: 170, f1: 85, d: 0.2, v: 0.3 }); T({ t: t, f: 560, f1: 920, d: 0.09, v: 0.07, vib: [25, 30] }); return 0.25; },
    bossPop: function (t) { var p = rv(0.1); T({ t: t, f: 520 * p, f1: 150, d: 0.26, v: 0.18 }); N({ t: t, d: 0.2, v: 0.16, type: 'lowpass', f: 1600, f1: 280 }); return 0.3; },
    // the handover sit (S-005): a soft low thump, then a descending "phew"
    bossSit: function (t) { T({ t: t, f: 110, f1: 70, d: 0.25, v: 0.22 }); T({ t: t + 0.15, f: 520, f1: 260, d: 0.4, v: 0.05, type: 'triangle' }); return 0.6; },
    // ---- healed regions (S-011, story.md #healed-regions): played once on the Place beat (non-positional), except the
    // Cairn's night hum (positional, every 4 s within 40 m: module act1)
    glowUp: function (t) { T({ t: t, f: 523, f1: 784, d: 0.5, v: 0.06, type: 'triangle' }); SFX.sparkle(t + 0.1); return 0.65; },
    // S-082a (atlas-isles.md #kit-bench): a Lamplighter bench found, its Spiral filling with light
    benchMark: function (t) { bell(t, 659, 1.0, 0.4); bell(t + 0.2, 988, 1.2, 0.35); return 1.4; },
    // S-082b (systems.md #collectibles): a keepsake of another land, not found yet, as Pip comes near it
    keepShimmer: function (t) { bell(t, 1047, 0.7, 0.3); bell(t + 0.12, 1568, 0.9, 0.28); return 1.05; },
    lampOn: function (t) { bell(t, 659, 1.0, 0.4); T({ t: t, f: 330, d: 0.3, v: 0.05 }); return 1.0; },
    // S-091b, the Lamp Round: a stilt lamp of Wickhaven catches, on Duskwick's own marimba (o.n 1-8: a step of the scale of B flat each, so that the eight are a tune), and the Long House's round door,
    // which has not been opened in a while: its latch, a creak of old hinges
    lampNote: function (t, o) { var f = [466.2, 523.3, 587.3, 698.5, 784, 932.3, 1174.7, 1396.9][Math.max(1, Math.min(8, (o && o.n) || 1)) - 1]; T({ t: t, f: f, d: 0.5, v: 0.2, a: 0.002, rev: 0.35 }); T({ t: t, f: f * 4, d: 0.08, v: 0.045, a: 0.001 }); T({ t: t + 0.01, f: f / 2, d: 0.6, v: 0.08, a: 0.004, rev: 0.3 }); return 0.7; },
    doorOld: function (t) { N({ t: t, d: 0.04, v: 0.2, a: 0.001, type: 'bandpass', f: 1900, q: 2 }); T({ t: t + 0.02, f: 240, f1: 150, d: 0.09, v: 0.16, type: 'triangle', a: 0.002 }); for (var i = 0; i < 5; i++) T({ t: t + 0.3 + i * 0.17, f: 250 + 32 * i, f1: 300 + 34 * i, d: 0.13, v: 0.035, a: 0.03, type: 'triangle', vib: [19, 22] }); return 1.3; },
    springBubble: function (t) { for (var i = 0; i < 3; i++) T({ t: t + i * 0.09, f: 400 + 120 * i, f1: 900, d: 0.08, v: 0.05 }); return 0.3; },
    wennaHum: function (t) { T({ t: t, f: 196, d: 0.9, v: 0.05 }); T({ t: t + 0.9, f: 262, d: 1.1, v: 0.05 }); return 2.0; },   // S-065: Wenna, near the pedestal
    plip: function (t) { T({ t: t, f: 1800, f1: 900, d: 0.08, v: 0.05 }); return 0.1; },   // S-077: the tiny frog in the well
    // S-088: Granny Wick's match and the soft fwup of her candle; Flick's wings, going very fast
    candleFwup: function (t) { N({ t: t, d: 0.08, v: 0.08, type: 'highpass', f: 3000 }); N({ t: t + 0.1, d: 0.35, v: 0.05, type: 'lowpass', f: 600 }); return 0.45; },
    wingBuzz: function (t) { for (var i = 0; i < 9; i++) N({ t: t + i * 0.055, d: 0.05, v: 0.022 + 0.012 * Math.sin(i / 8 * Math.PI), a: 0.012, type: 'bandpass', f: 520 + 30 * i, q: 2.2 }); return 0.55; },
    reel: function (t) { for (var i = 0; i < 4; i++) N({ t: t + i * 0.07, d: 0.35, v: 0.05, type: 'highpass', f: 2600 }); return 0.56; },   // S-068a: the reel on Nell's back
    // S-066, I.6: the Tree's leaves as she wakes, a window going out, a light flying up, a bell out on the water, the root door
    leafRustle: function (t) { N({ t: t, d: 0.5, v: 0.06, type: 'bandpass', f: 2400, f1: 4200 }); return 0.5; },
    lightOut: function (t) { bell(t, 880, 0.6, 0.25); T({ t: t, f: 880, f1: 440, d: 0.35, v: 0.05 }); return 0.6; },
    // the Lamp Thief (S-066, S-090): a rising glass trill, and the music box where he is, higher the nearer (o.k 0-1)
    mote: function (t) { for (var i = 0; i < 3; i++) T({ t: t + i * 0.06, f: 1320, f1: 2640, d: 0.5, v: 0.04, type: 'triangle' }); return 0.62; },
    moteTinkle: function (t, o) { bell(t, 1568 + 400 * (o && o.k > 0 ? Math.min(1, o.k) : 0), 0.4, 0.2); return 0.4; },
    bazaarBell: function (t) { bell(t, 1175, 0.8, 0.5); bell(t + 0.25, 1175, 0.8, 0.4); return 1.2; },   // S-092: Kinako's in
    boatBell: function (t) { bell(t, 660, 1.6, 0.4); return 1.6; },
    // S-068b, the speech on the beach: Mayor Ribbit's croak, and the five ducks one after the other
    croak: function (t) { T({ t: t, f: 180, f1: 120, d: 0.25, v: 0.12, type: 'sawtooth', lp: 900 }); return 0.3; },
    duckRipple: function (t) { for (var i = 0; i < 5; i++) T({ t: t + i * 0.12, f: 520, f1: 380, d: 0.12, v: 0.06, type: 'square', lp: 1800 }); return 0.62; },
    rootCreak: function (t) { N({ t: t, d: 0.6, v: 0.08, type: 'bandpass', f: 220, f1: 160 }); return 0.6; },
    cairnHum: function (t) { T({ t: t, f: 110, d: 2.5, a: 0.6, v: 0.05 }); T({ t: t, f: 165, d: 2.5, a: 0.6, v: 0.05 }); return 2.5; },
    // ---- thornvine (S-013, gates.js): a ring withering away (a soft dry sigh, no "poof") and its first-person cue, a dry
    // rustle played at the ring every 5 s while Pip is within 8 m of an uncut one (module act1)
    thornWither: function (t) { N({ t: t, d: 0.5, v: 0.08, type: 'bandpass', f: 2400, f1: 900 }); T({ t: t, f: 300, f1: 200, d: 0.3, v: 0.04 }); return 0.55; },
    thornRustle: function (t) { N({ t: t, d: 0.35, v: 0.04, type: 'bandpass', f: 3000, f1: 1800 }); return 0.4; },
    bossIntro: function (t) { T({ t: t, f: 98, f1: 60, d: 0.3, v: 0.32 }); T({ t: t + 0.05, f: 196, d: 0.4, h: 0.3, v: 0.08, type: 'triangle', lp: 900 }); T({ t: t + 0.5, f: 262, d: 0.7, h: 0.5, v: 0.09, type: 'triangle', lp: 1200, rev: 0.3 }); T({ t: t + 0.5, f: 392, d: 0.7, h: 0.5, v: 0.05, type: 'triangle', rev: 0.3 }); return 1.3; },
    // ---- player / pickups / UI names other packages may call (C8)
    pickupGem: function (t, o) { var p = rv(0.03); T({ t: t, f: 1318.5 * p, d: 0.09, v: 0.2, type: 'triangle', a: 0.002 }); T({ t: t + 0.06, f: 1975.5 * p, d: 0.26, v: 0.2, type: 'triangle', a: 0.002, rev: 0.12 }); if ((o.value || 1) > 1) T({ t: t + 0.12, f: 2637 * p, d: 0.3, v: 0.12, type: 'triangle', a: 0.002, rev: 0.15 }); return 0.4; },
    lockOn: function (t) { chirp(t, 1320, 1760, 0.07, 0.1, 'triangle'); T({ t: t + 0.06, f: 2637, d: 0.06, v: 0.04 }); return 0.14; },
    lockOff: function (t) { chirp(t, 1760, 1320, 0.08, 0.08, 'triangle'); return 0.1; },
    viewSwitch: function (t) { N({ t: t, d: 0.12, v: 0.06, a: 0.02, type: 'bandpass', f: 1200, f1: 2600, q: 0.9 }); T({ t: t + 0.08, f: 1800, d: 0.025, v: 0.04, type: 'triangle', a: 0.001 }); return 0.14; },
    uiMove: function (t) { T({ t: t, f: 1500, d: 0.03, v: 0.06, type: 'triangle', a: 0.002 }); return 0.04; },
    uiTick: function (t) { T({ t: t, f: 2200, d: 0.015, v: 0.05, type: 'triangle', a: 0.001 }); return 0.03; },
    uiOpen: function (t) { N({ t: t, d: 0.1, v: 0.05, a: 0.02, type: 'bandpass', f: 2600, q: 0.7 }); T({ t: t, f: 660, d: 0.1, v: 0.12, type: 'triangle' }); T({ t: t + 0.07, f: 990, d: 0.16, v: 0.12, type: 'triangle', rev: 0.1 }); return 0.25; },
    uiClose: function (t) { T({ t: t, f: 990, d: 0.08, v: 0.1, type: 'triangle' }); T({ t: t + 0.06, f: 660, d: 0.14, v: 0.1, type: 'triangle' }); return 0.22; },
    uiTab: function (t) { T({ t: t, f: 1100, d: 0.03, v: 0.08, type: 'triangle', a: 0.001 }); N({ t: t, d: 0.02, v: 0.04, type: 'bandpass', f: 2000, q: 1 }); return 0.05; },
    uiSlider: function (t) { T({ t: t, f: 1800, d: 0.02, v: 0.05, type: 'triangle', a: 0.001 }); return 0.03; },
    coach: function (t) { bell(t, 1568, 0.7, 0.6, null, 0.2); return 0.75; },
    waypoint: function (t) { bell(t, 2093, 0.5, 0.5, null, 0.2); bell(t + 0.08, 2637, 0.6, 0.45, null, 0.2); return 0.7; },
    shoulder: function (t) { N({ t: t, d: 0.1, v: 0.05, a: 0.02, type: 'bandpass', f: 1500, f1: 2200, q: 0.8 }); return 0.12; },
    eyelid: function (t) { N({ t: t, d: 0.4, v: 0.05, a: 0.15, type: 'lowpass', f: 800, f1: 2000 }); T({ t: t, f: 520, d: 0.5, v: 0.05, a: 0.2, type: 'triangle', rev: 0.3 }); return 0.55; },
    whoosh: function (t) { N({ t: t, d: 0.25, v: 0.12, a: 0.04, type: 'bandpass', f: 600, f1: 2400, q: 1 }); return 0.28; },
    sparkle: function (t) { for (var i = 0; i < 4; i++) T({ t: t + i * 0.05, f: [2093, 2637, 3136, 4186][i], d: 0.25, v: 0.05, a: 0.002, rev: 0.25 }); return 0.5; },
    creak: function (t) { T({ t: t, f: 180, f1: 245, d: 0.45, v: 0.07, type: 'sawtooth', lp: 700, vib: [11, 9] }); return 0.5; },
    // S-050 (dungeons.md#rules R4): a fall into a pit or deep water, never a hurt sound: a soft falling whistle and a
    // rising "hup" as Pip climbs out; a small paddle splash and two bubbles
    fall_whoops: function (t) { T({ t: t, f: 880, f1: 330, d: 0.32, v: 0.07, type: 'triangle', a: 0.01 }); T({ t: t + 0.42, f: 420, f1: 700, d: 0.14, v: 0.08, type: 'triangle', a: 0.01 }); N({ t: t + 0.4, d: 0.08, v: 0.04, type: 'lowpass', f: 900 }); return 0.6; },
    splash_paddle: function (t) { N({ t: t, d: 0.3, v: 0.2, a: 0.02, type: 'bandpass', f: 1300, f1: 600, q: 0.7, rev: 0.12 }); T({ t: t + 0.16, f: 420, f1: 900, d: 0.08, v: 0.08 }); T({ t: t + 0.3, f: 500, f1: 1100, d: 0.07, v: 0.07 }); return 0.4; },
    // S-052 (dungeons.md#rules R7): a dungeon door sliding open: a soft wooden rumble and a bright two-note chime on top
    door_open: function (t) { N({ t: t, d: 0.4, v: 0.08, a: 0.04, type: 'lowpass', f: 420, f1: 260 }); T({ t: t + 0.12, f: 784, d: 0.18, v: 0.05, a: 0.01, rev: 0.2 }); T({ t: t + 0.26, f: 1175, d: 0.22, v: 0.05, a: 0.01, rev: 0.25 }); return 0.5; },
    // S-053 (dungeons.md#entities): a stone block sliding one tile, a low grind; a crystal switch on (two notes up) and off
    // (the same two down)
    block_slide: function (t) { N({ t: t, d: 0.3, v: 0.3, a: 0.03, type: 'bandpass', f: 300, f1: 260, q: 0.8 }); T({ t: t + 0.27, f: 110, f1: 70, d: 0.09, v: 0.12 }); return 0.4; },
    switch_on: function (t) { bell(t, 784, 0.4, 0.5, null, 0.2); bell(t + 0.12, 1175, 0.6, 0.55, null, 0.25); return 0.75; },
    switch_off: function (t) { bell(t, 1175, 0.4, 0.45, null, 0.2); bell(t + 0.12, 784, 0.6, 0.45, null, 0.25); return 0.75; },
    // S-060 (dungeons.md#rules R7): a hidden bridge growing out of a pit in a second: a deep creak of roots, four soft knocks as the
    // planks come up one after the other, a warm note when they lie still
    bridge_rise: function (t) {
      N({ t: t, d: 0.95, v: 0.1, a: 0.12, type: 'lowpass', f: 240, f1: 520 });
      T({ t: t, f: 82, f1: 147, d: 0.9, v: 0.09, type: 'sawtooth', lp: 420, vib: [9, 5], a: 0.08 });
      for (var i = 0; i < 4; i++) { T({ t: t + 0.22 + i * 0.2, f: [196, 247, 294, 330][i], f1: [165, 208, 247, 294][i], d: 0.12, v: 0.13, type: 'triangle', a: 0.004 }); N({ t: t + 0.22 + i * 0.2, d: 0.05, v: 0.09, a: 0.002, type: 'bandpass', f: 700, q: 1.2 }); }
      bell(t + 0.96, 659, 1.1, 0.4, null, 0.25);
      return 1.6;
    },
    // S-060b (dungeons.md#depth-common, #rules R7): oil on its way through old pipes, five glugs that sink a little (0.4 s: a room the
    // flip changed), and a stone bar lifted off a door, somewhere (a scrape and a deep double knock)
    oil_run: function (t) { for (var i = 0; i < 5; i++) { var f = [330, 280, 300, 240, 210][i]; T({ t: t + i * 0.08, f: f * 0.62, f1: f * 1.35, d: 0.09, v: 0.15, a: 0.008, rev: 0.2 }); } N({ t: t, d: 0.42, v: 0.05, a: 0.05, type: 'lowpass', f: 700, f1: 380 }); return 0.5; },
    latch_clunk: function (t) { N({ t: t, d: 0.3, v: 0.12, a: 0.05, type: 'bandpass', f: 260, f1: 420, q: 1 }); for (var i = 0; i < 2; i++) { T({ t: t + 0.3 + i * 0.13, f: [120, 92][i], f1: [74, 56][i], d: 0.2, v: 0.18, a: 0.003, rev: 0.25 }); N({ t: t + 0.3 + i * 0.13, d: 0.06, v: 0.12, a: 0.002, type: 'lowpass', f: 900 }); } return 0.7; },
    // S-093b (dungeons.md#rules R7): a reliquary opens: a soft creak of roots, and five notes up as they fold back
    chime_up: function (t) { T({ t: t, f: 150, f1: 215, d: 0.7, v: 0.05, type: 'sawtooth', lp: 480, vib: [8, 6], a: 0.1 }); for (var i = 0; i < 5; i++) bell(t + 0.08 + i * 0.13, [523, 659, 784, 1047, 1319][i], 0.7 + i * 0.12, 0.34 + i * 0.04, null, 0.25); return 1.9; },
    // S-072: a heart petal near by (js/collect-mod.js, once per approach within 8 m)
    petalChime: function (t) { bell(t, 1319, 0.9, 0.5); bell(t + 0.1, 1760, 1.1, 0.45); return 1.3; },
    sketch: function (t) { N({ t: t, d: 1.2, v: 0.04, type: 'bandpass', f: 3200, f1: 2600 }); return 1.3; },   // S-076: Pip's pencil on Hoot's paper
    // S-057 (art-audio.md #sfx 14.1): the Lantern raised (a short sweep up and a sparkle) and lowered (the sweep back), and
    // something kindled with it: three rising bells over a breath of light
    lanternOn: function (t) { T({ t: t, f: 660, f1: 990, d: 0.18, v: 0.1, type: 'triangle' }); SFX.sparkle(t + 0.06); return 0.6; },
    lanternOff: function (t) { T({ t: t, f: 990, f1: 660, d: 0.18, v: 0.1, type: 'triangle' }); return 0.2; },
    lantern_pop: function (t) { bell(t, 523, 1.2, 0.5); bell(t + 0.12, 784, 1.4, 0.45); bell(t + 0.24, 1047, 1.8, 0.4); N({ t: t, d: 0.5, v: 0.06, type: 'bandpass', f: 3000, f1: 6000 }); return 2.0; },
    splashBig: function (t) { N({ t: t, d: 0.6, v: 0.36, a: 0.02, type: 'bandpass', f: 1200, f1: 380, q: 0.6, rev: 0.2 }); T({ t: t + 0.06, f: 300, f1: 760, d: 0.12, v: 0.12 }); T({ t: t + 0.16, f: 420, f1: 980, d: 0.1, v: 0.1 }); return 0.65; },
    leaves: function (t) { var p = rv(0.1); N({ t: t, d: 0.14, v: 0.1, a: 0.02, type: 'bandpass', f: 3200 * p, f1: 4800 * p, q: 0.7 }); N({ t: t + 0.07, d: 0.14, v: 0.08, a: 0.02, type: 'bandpass', f: 2800 * p, f1: 4200 * p, q: 0.7 }); return 0.25; },
    snore: function (t) { N({ t: t, d: 1.4, v: 0.03, a: 0.5, type: 'lowpass', f: 400, f1: 250 }); return 1.5; },   // S-086b: a Sleeping Acorn near by (js/acorns-mod.js, within 10 m)
    // S-075a: a bottle near the shore (a glassy clink), a Lamp Log in its niche (three soft notes)
    bottleClink: function (t) { bell(t, 2349, 0.4, 0.3); bell(t + 0.07, 2793, 0.5, 0.25); return 0.6; },
    logChime: function (t) { bell(t, 784, 0.6, 0.3); bell(t + 0.15, 988, 0.6, 0.28); bell(t + 0.3, 1175, 0.8, 0.26); return 1.1; },
    bell: function (t) { bell(t, 1046.5, 1.2, 0.8, null, 0.3); return 1.2; },
    skyBell: function (t) {
      // A quick brass attack and a softer, long glass overtone. The course
      // transposes the whole voice for each of the eighteen notes.
      bell(t, 523.25, 1.55, 0.83, null, 0.32);
      T({ t: t + 0.045, f: 1570, d: 0.93, v: 0.054, a: 0.04, rev: 0.36 });
      return 1.6;
    },
    starHarp: function (t) {
      // A plucked string, a fifth and a quiet shimmering octave.
      T({ t: t, f: 261.63, d: 1.94, v: 0.19, type: 'triangle', lp: 2300, lp1: 600, rev: 0.38 });
      T({ t: t, f: 784.89, d: 0.64, v: 0.052, rev: 0.26 });
      T({ t: t + 0.028, f: 523.25, d: 1.45, a: 0.031, v: 0.11, rev: 0.49, vib: [4.3, 2.3] });
      return 1.94;
    },
    whaleSong: function (t) {
      // Breath, a rising call and a softer answering slide.
      N({ t: t, d: 1.89, a: 0.39, v: 0.072, type: 'bandpass', f: 338, f1: 852, q: 0.94, rev: 0.35 });
      T({ t: t, d: 2.26, f: 107, f1: 196, fd: 0.92, a: 0.51, v: 0.23, rev: 0.5, vib: [3.6, 2.1] });
      T({ t: t + 0.12, d: 1.94, f: 216, f1: 392, fd: 0.85, a: 0.36, v: 0.14, rev: 0.47, vib: [3.6, 4.1] });
      T({ t: t + 0.91, d: 1.52, f: 392, f1: 196, fd: 1.14, a: 0.29, v: 0.092, rev: 0.51, vib: [4.1, 4.3] });
      return 2.45;
    },
    skyLift: function (t) {
      N({ t: t, d: 1.5, v: 0.125, a: 0.27, type: 'bandpass', f: 335, f1: 1460, q: 0.85, rev: 0.14 });
      for (var i = 0; i < 4; i++) bell(t + i * 0.112, [392, 523.25, 659.25, 784][i], 1, 0.41, null, 0.22);
      return 1.55;
    },
    hello: function (t) { var p = rv(0.12); chirp(t, 700 * p, 980 * p, 0.08, 0.07, 'triangle'); chirp(t + 0.1, 880 * p, 1180 * p, 0.1, 0.07, 'triangle'); return 0.22; },
    // ---- low health (soft "bum-bum", gentle and low, never a siren)
    heartbeat: function (t) { T({ t: t, f: 64, f1: 48, d: 0.12, v: 0.11 }); T({ t: t + 0.2, f: 56, f1: 42, d: 0.14, v: 0.08 }); N({ t: t, d: 0.06, v: 0.03, type: 'lowpass', f: 300 }); return 0.36; },
    // ---- ambience one-shots (the beds schedule them; o.vol / o.pan from the bed)
    ambBird: function (t) { var p = rv(0.12), n = 2 + ((rnd() * 3) | 0); for (var i = 0; i < n; i++) chirp(t + i * 0.09, 2700 * p, 3500 * p * rv(0.05), 0.06, 0.05); return 0.4; },
    ambCricket: function (t) { T({ t: t, f: 4200 * rv(0.04), d: 0.28, h: 0.24, v: 0.025, a: 0.01, vib: [32, 400] }); return 0.3; },
    ambGull: function (t) { var p = rv(0.08); T({ t: t, f: 900 * p, f1: 1350 * p, fd: 0.12, d: 0.36, v: 0.04, type: 'sawtooth', lp: 1900 }); T({ t: t + 0.42, f: 1000 * p, f1: 1250 * p, fd: 0.1, d: 0.28, v: 0.03, type: 'sawtooth', lp: 1800 }); return 0.75; },
    ambOwl: function (t) { T({ t: t, f: 430, f1: 380, d: 0.32, v: 0.06, a: 0.04 }); T({ t: t + 0.45, f: 410, f1: 360, d: 0.42, v: 0.055, a: 0.04 }); return 0.9; },
    ambChime: function (t) { var n = [1568, 1760, 2093, 2349, 2637]; for (var i = 0; i < 3; i++) bell(t + i * 0.18 * rv(0.3), n[(rnd() * n.length) | 0], 1.0, 0.25, null, 0.3); return 1.2; },
    ambTinkle: function (t) { for (var i = 0; i < 3; i++) T({ t: t + i * 0.07, f: 3500 + rnd() * 2000, d: 0.18, v: 0.02, a: 0.002, rev: 0.3 }); return 0.4; },
    // S-028 (art-audio #ambience 13.1): the lands' ambience one-shots, verbatim (each LIM [2, 0.4] and LOW_PRI below)
    ambMoth:      function (t) { N({ t: t, d: 0.18, v: 0.03, a: 0.02, type: 'bandpass', f: 900, q: 1.5 }); N({ t: t + 0.06, d: 0.16, v: 0.025, a: 0.02, type: 'bandpass', f: 1100, q: 1.5 }); return 0.3; },
    ambSaw:       function (t) { for (var i = 0; i < 2; i++) T({ t: t + i * 0.7, f: 180, f1: 220, d: 0.6, v: 0.025, type: 'sawtooth', lp: 900, vib: [9, 12] }); return 1.4; },
    ambDrip:      function (t) { T({ t: t, f: 1400 * rv(0.2), f1: 2600, d: 0.08, v: 0.05, a: 0.002, rev: 0.5 }); return 0.2; },
    ambBubble:    function (t) { T({ t: t, f: 400 * rv(0.2), f1: 900, d: 0.08, v: 0.04 }); return 0.1; },
    ambSteam:     function (t) { N({ t: t, d: 0.9, v: 0.05, a: 0.2, type: 'highpass', f: 2400 }); return 1.0; },
    ambAnvil:     function (t) { for (var i = 0; i < 3; i++) T({ t: t + i * 0.45, f: 2489, d: 0.5, v: 0.03, a: 0.001, rev: 0.4 }); return 1.5; },
    ambGlassChime: function (t) { var n = [1318.5, 1568, 1975.5, 2349]; T({ t: t, f: n[(rnd() * 4) | 0], d: 2.0, a: 0.3, v: 0.03, vib: [3, 4], rev: 0.5 }); return 2.1; },
    ambBuoyBell:  function (t) { bell(t, 784, 1.8, 0.25, null, 0.4); bell(t + 0.9, 784, 1.6, 0.2, null, 0.4); return 2.6; },
    ambMill:      function (t) { T({ t: t, f: 150, f1: 210, d: 0.7, v: 0.03, type: 'sawtooth', lp: 600, vib: [7, 8] }); return 0.8; },
    ambBaa:       function (t) { var p = rv(0.1); T({ t: t, f: 420 * p, f1: 380 * p, d: 0.5, v: 0.035, type: 'sawtooth', lp: 1400, vib: [18, 25] }); return 0.6; },
    ambQuack:     function (t) { for (var i = 0; i < 2; i++) T({ t: t + i * 0.16, f: 700, f1: 500, d: 0.12, v: 0.03, type: 'sawtooth', lp: 1500 }); return 0.4; },
    ambWhale:     function (t) { T({ t: t, f: 180, f1: 320, fd: 1.2, d: 2.2, v: 0.04, a: 0.4, vib: [2, 6], rev: 0.6 }); return 2.4; },
    ambCloud:     function (t) { N({ t: t, d: 1.2, v: 0.03, a: 0.5, type: 'lowpass', f: 900, f1: 500 }); return 1.3; },
    ambTwinkle:   function (t) { var n = [1568, 2093, 2637]; for (var i = 0; i < 3; i++) T({ t: t + i * 0.11, f: n[(rnd() * 3) | 0], d: 0.3, v: 0.02, a: 0.002, rev: 0.4 }); return 0.6; },
    ambPencil:    function (t) { N({ t: t, d: 0.4, v: 0.03, a: 0.05, type: 'bandpass', f: 3000, q: 2 }); return 0.45; },
    ambPage:      function (t) { N({ t: t, d: 0.3, v: 0.04, a: 0.04, type: 'bandpass', f: 1800, f1: 4000, q: 0.8 }); return 0.35; },
    ambFrog:      function (t) { for (var i = 0; i < 2; i++) T({ t: t + i * 0.2, f: 240, f1: 200, d: 0.15, v: 0.03, type: 'square', lp: 800 }); return 0.5; },
    ambCreak:     function (t) { var p = rv(0.15); T({ t: t, f: 92 * p, f1: 74 * p, d: 0.7, v: 0.03, a: 0.12, type: 'sawtooth', lp: 420, vib: [13, 9] }); N({ t: t + 0.1, d: 0.5, v: 0.02, a: 0.15, type: 'bandpass', f: 240, f1: 170, q: 2 }); return 0.9; },   // S-056a: a root settling
    ambWaterfall: function (t) { N({ t: t, d: 2.0, v: 0.04, a: 0.6, type: 'bandpass', f: 1200, q: 0.5 }); return 2.0; }
  };
  for (var mk in MORE) SFX[mk] = MORE[mk];
  // aliases other packages may use (WP-BRIEFS / C1 / C8 names)
  var ALIAS = { lock: 'lockOn', unlock: 'lockOff', uiHover: 'uiMove', uiSelect: 'select', uiBack: 'cancel', itemGet: 'fanfare', landSoft: 'land' };
  for (var ak in ALIAS) if (!SFX[ak]) SFX[ak] = SFX[ALIAS[ak]];

  // [max simultaneous voices, min gap seconds]
  var LIM = {
    coin: [3, 0.04], step: [2, 0.09], talk: [2, 0.035], hit: [4, 0.03], swing: [3, 0.06],
    menu: [2, 0.04], bubble: [4, 0.05], shoot: [4, 0.05], bush: [3, 0.05], pot: [3, 0.06],
    snow: [3, 0.05], enemyDie: [4, 0.05], heart: [2, 0.1], splash: [2, 0.1], error: [2, 0.12],
    rolloCrunch: [2, 0.1], rolloClunk: [1, 0.2],
    select: [2, 0.05], cancel: [2, 0.05], dash: [2, 0.08], stomp: [2, 0.1], hurt: [2, 0.1],
    step_grass: [2, 0.07], step_dirt: [2, 0.07], step_sand: [2, 0.07], step_snow: [2, 0.07], step_wood: [2, 0.07], step_stone: [2, 0.07], step_wade: [2, 0.07],
    swingA: [2, 0.05], swingB: [2, 0.05], swingC: [2, 0.05], clink: [2, 0.05], squish: [3, 0.04], pop: [4, 0.03], tink: [3, 0.05],
    alert: [3, 0.08], announce: [2, 0.12], heartbeat: [1, 0.3], uiMove: [2, 0.03], uiTick: [2, 0.02], uiSlider: [2, 0.03],
    ambBird: [3, 0.2], ambCricket: [4, 0.05], ambGull: [2, 0.5], ambOwl: [1, 1], ambChime: [1, 2], ambTinkle: [2, 0.4], rumble: [3, 0.1], whistle: [3, 0.05],
    cairnHum: [1, 3], wennaHum: [1, 3], reel: [1, 3], candleFwup: [1, 3], wingBuzz: [2, 0.25], bazaarBell: [1, 1], lampNote: [8, 0.05], doorOld: [1, 0.5], plip: [1, 3], thornRustle: [1, 2], moteTinkle: [2, 0.1], fall_whoops: [1, 0.3], splash_paddle: [1, 0.3], door_open: [2, 0.1], block_slide: [2, 0.1], switch_on: [2, 0.1], switch_off: [2, 0.1], bridge_rise: [1, 0.3], oil_run: [2, 0.2], latch_clunk: [1, 0.3], chime_up: [1, 0.3],
    lanternOn: [1, 0.15], lanternOff: [1, 0.15], lantern_pop: [2, 0.1], petalChime: [2, 0.3], sketch: [1, 0.5], bottleClink: [1, 0.5], logChime: [1, 0.5], snore: [2, 0.6]
  };
  var DEF_LIM = [6, 0.02];
  var LOW_PRI = { step: 1, talk: 1, swing: 1, menu: 1, bubble: 1, snow: 1, bush: 1, tink: 1, ambBird: 1, ambCricket: 1, ambGull: 1, ambTinkle: 1, ambChime: 1, ambOwl: 1,
    step_grass: 1, step_dirt: 1, step_sand: 1, step_snow: 1, step_wood: 1, step_stone: 1, step_wade: 1 };
  ['ambMoth', 'ambSaw', 'ambDrip', 'ambBubble', 'ambSteam', 'ambAnvil', 'ambGlassChime', 'ambBuoyBell', 'ambMill', 'ambBaa', 'ambQuack',
    'ambWhale', 'ambCreak', 'ambCloud', 'ambTwinkle', 'ambPencil', 'ambPage', 'ambFrog', 'ambWaterfall'].forEach(function (n) { LIM[n] = [2, 0.4]; LOW_PRI[n] = 1; });

  /** one sound now. o.x/z → positional chain (cut below CFG.minGain); o.ref / o.max: at full loudness within, gone at (m; a bell that carries, S-092); o.vol / o.pan / o.rate / o.dur / o.bus */
  function play(name, o) {
    try {
      if (!ctx || (muted && !offline)) return false;
      var def = SFX[name];
      if (typeof def !== 'function') return false;
      if (!offline && ctx.state !== 'running') { tryResume(); return false; }
      var now = ctx.currentTime, lm = LIM[name] || DEF_LIM, i;
      var arr = live[name] || (live[name] = []);
      for (i = arr.length - 1; i >= 0; i--) if (arr[i] <= now) arr.splice(i, 1);
      for (i = liveAll.length - 1; i >= 0; i--) if (liveAll[i] <= now) liveAll.splice(i, 1);
      if (arr.length >= lm[0]) return false;
      if (now - (lastT[name] == null ? -9 : lastT[name]) < lm[1]) return false;
      if (liveAll.length >= 24 && LOW_PRI[name]) return false;
      if (liveAll.length >= 40) return false;
      o = o && typeof o === 'object' ? o : null;
      var P = null, vol = o && fin(o.vol) ? Math.max(0, o.vol) : 1;
      if (o && fin(o.x) && fin(o.z)) { P = place(o.x, o.y, o.z, o.ref, o.max); if (P.gain * vol < CFG.minGain) return false; }
      var bus = o && o.bus === 'amb' ? ambBus : sfxBus, ch = null;
      if (P) ch = chain(ctx, { pan: P.pan, gain: P.gain * vol, lp: P.lp }, bus);
      else if (vol !== 1 || (o && fin(o.pan)) || bus !== sfxBus) ch = chain(ctx, { pan: o && fin(o.pan) ? o.pan : 0, gain: vol, lp: 20000 }, bus);
      lastT[name] = now;
      var t = o && fin(o.at) && o.at > now + 0.005 && o.at < now + 1 ? +o.at : now + 0.005, len;
      outNode = ch ? ch.input : null; curRate = o && o.rate > 0 ? +o.rate : 1; curRev = ch ? ch.out.gain.value : 1; curOpts = o || EMPTY;
      try { len = def(t, curOpts) || 0.3; } finally { outNode = null; curRate = 1; curRev = 1; curOpts = EMPTY; }
      arr.push(t + len);
      liveAll.push(t + len);
      if (ch && !offline) setTimeout(function () { unchain(ch); }, (t - now + len + 0.8) * 1000);
      return true;
    } catch (e) { return false; }
  }

  /* -------------------------------------------- event claims (js/audio-bus.js) */
  // A gameplay event that drives a sound claims the old direct-call names for that frame: sfx('swing') next to
  // EV.SWING is dropped, so a package that still calls the old name never doubles the event-driven sound. Names some
  // event may claim later in the same task wait for the end of the task (a microtask) before they play.
  var claims = {}, deferSet = {}, pending = [], flushQ = false;
  function stamp() { var c = root.G && root.G.clock; return c && typeof c.frames === 'number' ? c.frames : Math.floor(Date.now() / 16.7); }
  function claim(names) { var s = stamp(); for (var i = 0; i < names.length; i++) claims[names[i]] = s; }
  function claimedAt(n, s) { var c = claims[n]; return c != null && Math.abs(s - c) <= 1; }
  function defer(names) { for (var i = 0; i < names.length; i++) deferSet[names[i]] = 1; }
  var qm = typeof root.queueMicrotask === 'function' ? function (f) { root.queueMicrotask(f); } : function (f) { Promise.resolve().then(f); };
  function flush() {
    flushQ = false;
    var p = pending; pending = [];
    for (var i = 0; i < p.length; i++) if (!claimedAt(p[i][0], p[i][2])) play(p[i][0], p[i][1]);
  }
  function sfx(name, o) {
    try {
      if (!ctx || muted) return false;
      var s = stamp();
      if (claimedAt(name, s)) return false;
      if (deferSet[name]) { pending.push([name, o, s]); if (!flushQ) { flushQ = true; qm(flush); } return true; }
      return play(name, o);
    } catch (e) { return false; }
  }

  /* --------------------------------------------------------------- emitters */
  /** a long / moving positional sound: set(x, y, z) every frame moves it (pan, gain, low-pass eased) */
  function emitter(name, o) {
    var h = { alive: false, set: noop, stop: noop };
    try {
      o = o || {};
      if (!ctx || muted || ctx.state !== 'running' || !lis.set) return h;
      var def = SFX[name];
      if (typeof def !== 'function') return h;
      while (emitters.length >= 6) emitters[0].stop();
      var vol = fin(o.vol) ? o.vol : 1, P = place(fin(o.x) ? o.x : lis.x, o.y, fin(o.z) ? o.z : lis.z);
      var ch = chain(ctx, { pan: P.pan, gain: P.gain * vol, lp: P.lp });
      var len;
      outNode = ch.input; curOpts = o;
      try { len = def(ctx.currentTime + 0.005, o) || 1; } finally { outNode = null; curOpts = EMPTY; }
      h.alive = true;
      h.set = function (x, y, z) {
        if (!h.alive || !fin(x) || !fin(z)) return;
        try { var Q = place(x, y, z), t = ctx.currentTime; ch.out.gain.setTargetAtTime(Q.gain * vol, t, 0.04); if (ch.pan) ch.pan.pan.setTargetAtTime(clamp(Q.pan, -1, 1), t, 0.04); ch.lp.frequency.setTargetAtTime(clamp(Q.lp, 60, 20000), t, 0.05); } catch (e) { /* ignore */ }
      };
      h.stop = function () {
        if (!h.alive) return;
        h.alive = false;
        var i = emitters.indexOf(h); if (i >= 0) emitters.splice(i, 1);
        try { ch.out.gain.setTargetAtTime(0, ctx.currentTime, 0.05); } catch (e) { /* ignore */ }
        setTimeout(function () { unchain(ch); }, 500);
      };
      setTimeout(function () { h.stop(); }, (len + 0.2) * 1000);
      emitters.push(h);
      return h;
    } catch (e) { return h; }
  }

  /* --------------------------------------------------------------- ambience */
  // region beds: a filtered-noise wind (slow gusts), waves on the shore, and soft one-shots scheduled by tick()
  // (birds by day, crickets / an owl at night, chimes, gulls, ice tinkles), all on the ambience bus (ambVol)
  var BEDS = {
    village: { wind: [520, 0.6, 0.05, 0.035], ev: [['ambBird', 0.3, 0], ['ambCricket', 0.6, 1], ['ambChime', 0.04, -1]] },
    woods: { wind: [900, 0.8, 0.065, 0.045], ev: [['ambBird', 0.22, 0], ['ambOwl', 0.06, 1], ['ambCricket', 0.35, 1]] },
    peaks: { wind: [650, 1.2, 0.1, 0.07], ev: [['ambTinkle', 0.12, -1]] },
    shores: { wind: [420, 0.6, 0.03, 0.02], waves: [520, 0.1], ev: [['ambGull', 0.1, 0], ['ambCricket', 0.2, 1]] },
    meadow: { wind: [700, 0.7, 0.045, 0.03], ev: [['ambBird', 0.4, 0], ['ambCricket', 0.7, 1]] },
    // S-054, a home interior: a low room hum under a faint breeze and crickets outside
    nook: { drone: [65, 0.02, 300], wind: [400, 0.5, 0.012, 0.008], ev: [['ambCricket', 0.15, 1]] }
  };
  var SHIPPED_BEDS = Object.keys(BEDS);
  // S-028 (art-audio #ambience 13.1): beds a realm adds (addAmbience) may also carry `drone: [Hz, gain, lowpassHz]`,
  // `tones: { voice, notes: [midi…], every: [minS, maxS], vol, when }` and `dim: { <layer> | ev | <oneShot>: 0..1 }`,
  // the multipliers applied while ambience(id, { dim: true }) says the land is dim. Each layer has its own gain (1 at
  // full), so a shipped bed sounds exactly as before
  var dimOn = false;
  function startBed(id) {
    var B = BEDS[id];
    if (!B) return null;
    var t = ctx.currentTime, out = ctx.createGain(), nodes = [out], lay = {};
    out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(1, t + 2.0);
    out.connect(ambBus);
    function layer(k) { var g = ctx.createGain(); g.gain.value = dimK(B, k); g.connect(out); nodes.push(g); lay[k] = g; return g; }
    function lfo(hz, depth, param, phase) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz; g.gain.value = depth; o.connect(g); g.connect(param); o.start(t + (phase || 0)); nodes.push(o, g);
    }
    function noise(type, f, q, gain, dest) {
      var s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noiseBuf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = gain;
      s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, rnd() * 1.5); nodes.push(s, fl, g);
      return { f: fl, g: g };
    }
    if (B.wind) { var w = noise('bandpass', B.wind[0], B.wind[1], B.wind[2], layer('wind')); lfo(0.07 + rnd() * 0.04, B.wind[3], w.g.gain); lfo(0.043, B.wind[0] * 0.3, w.f.frequency, 1.3); }
    if (B.waves) { var v = noise('lowpass', B.waves[0], 0.5, B.waves[1], layer('waves')); lfo(0.11, B.waves[1] * 0.9, v.g.gain); lfo(0.11, 260, v.f.frequency, 0.4); }
    if (B.drone) {                                     // a sine + a triangle an octave up, lowpassed, a 0.05 Hz swell of ±30 %
      var dl = layer('drone'), fl = ctx.createBiquadFilter(), dg = ctx.createGain(), o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
      fl.type = 'lowpass'; fl.frequency.value = B.drone[2]; fl.Q.value = 0.5;
      dg.gain.value = B.drone[1];
      o1.type = 'sine'; o1.frequency.value = B.drone[0];
      o2.type = 'triangle'; o2.frequency.value = B.drone[0] * 2; g2.gain.value = 0.5;
      o1.connect(fl); o2.connect(g2); g2.connect(fl); fl.connect(dg); dg.connect(dl);
      o1.start(t); o2.start(t); nodes.push(fl, dg, o1, o2, g2);
      lfo(0.05, B.drone[1] * 0.3, dg.gain);
    }
    var tn = null;
    if (B.tones) { tn = { out: layer('tones'), next: t + B.tones.every[0] + rnd() * (B.tones.every[1] - B.tones.every[0]) }; }
    return { id: id, def: B, out: out, nodes: nodes, lay: lay, tones: tn, ev: B.ev || [] };
  }
  /** the dim multiplier of a layer / ev / one-shot key of bed B (1 when the land is not dim or the bed has no row) */
  function dimK(B, k) { return dimOn && B.dim && fin(B.dim[k]) ? B.dim[k] : 1; }
  function evDim(B, name) { return !dimOn || !B.dim ? 1 : fin(B.dim[name]) ? B.dim[name] : fin(B.dim.ev) ? B.dim.ev : 1; }
  function applyDim() {
    if (!bed || !ctx) return;
    try { for (var k in bed.lay) bed.lay[k].gain.setTargetAtTime(dimK(bed.def, k), ctx.currentTime, 0.8); } catch (e) { /* ignore */ }
  }
  function stopBed(b) {
    if (!b) return;
    try { var t = ctx.currentTime; b.out.gain.cancelScheduledValues(t); b.out.gain.setValueAtTime(b.out.gain.value, t); b.out.gain.linearRampToValueAtTime(0.0001, t + 2.0); } catch (e) { /* ignore */ }
    setTimeout(function () { for (var i = 0; i < b.nodes.length; i++) { try { if (b.nodes[i].stop) b.nodes[i].stop(); } catch (e) { /* ignore */ } try { b.nodes[i].disconnect(); } catch (e) { /* ignore */ } } }, 2600);
  }
  /** the bed for region / bed id (null: none). o.night 0..1; o.dim true / false: the land is dim (the beds' dim rows) */
  function ambience(id, o) {
    try {
      if (o && fin(o.night)) night = clamp01(o.night);
      if (o && o.dim != null && !!o.dim !== dimOn) { dimOn = !!o.dim; applyDim(); }
      if (id === undefined) return bedId;
      if (id === bedId) return bedId;
      bedId = id || null;
      if (!ctx) return bedId;
      stopBed(bed); bed = null;
      if (bedId) bed = startBed(bedId);
      return bedId;
    } catch (e) { return null; }
  }
  function whenOk(when) { return !((when === 0 && night > 0.5) || (when === 1 && night <= 0.5)); }
  function tickAmb(dt) {
    if (!bed || muted || ctx.state !== 'running') return;
    for (var i = 0; i < bed.ev.length; i++) {
      var e = bed.ev[i];
      if (!whenOk(e[2])) continue;
      if (rnd() < e[1] * evDim(bed.def, e[0]) * dt) play(e[0], { bus: 'amb', pan: (rnd() * 2 - 1) * 0.8, vol: 0.5 + rnd() * 0.5 });
    }
    var tn = bed.tones, T0 = bed.def.tones, now = ctx.currentTime;
    if (tn && now >= tn.next) {
      tn.next = now + T0.every[0] + rnd() * (T0.every[1] - T0.every[0]);
      if (whenOk(T0.when == null ? -1 : T0.when) && dimK(bed.def, 'tones') > 0) {
        var m = T0.notes[(rnd() * T0.notes.length) | 0];
        try { V[T0.voice](tn.out, now + 0.02, mtof(m), 0.8, (fin(T0.vol) ? T0.vol : 0.3) * (0.85 + rnd() * 0.3)); } catch (e2) { /* ignore */ }
      }
    }
  }
  /** the problems with ambience bed `bed` (empty: fine) */
  function bedProblems(bed) {
    var P = [], k, i;
    if (!bed || typeof bed !== 'object' || Array.isArray(bed)) return ['the bed is not an object'];
    var nums = function (a, n, what) { if (!Array.isArray(a) || a.length !== n || !a.every(fin)) P.push(what + ' must be ' + n + ' numbers'); };
    for (k in bed) if (['wind', 'waves', 'ev', 'drone', 'tones', 'dim'].indexOf(k) < 0) P.push('unknown field ' + k);
    if (bed.wind != null) nums(bed.wind, 4, 'wind');
    if (bed.waves != null) nums(bed.waves, 2, 'waves');
    if (bed.drone != null) nums(bed.drone, 3, 'drone');
    var names = {};
    if (bed.ev != null) {
      if (!Array.isArray(bed.ev)) P.push('ev must be a list');
      else for (i = 0; i < bed.ev.length; i++) {
        var e = bed.ev[i];
        if (!Array.isArray(e) || typeof e[0] !== 'string') { P.push('ev[' + i + '] must be [name, rate, when]'); continue; }
        names[e[0]] = 1;
        if (typeof SFX[e[0]] !== 'function') P.push('ev[' + i + ']: no sound ' + e[0]);
        if (!fin(e[1]) || e[1] < 0) P.push('ev[' + i + ']: rate must be a number ≥ 0');
        if (e[2] !== -1 && e[2] !== 0 && e[2] !== 1) P.push('ev[' + i + ']: when must be -1, 0 or 1');
      }
    }
    if (bed.tones != null) {
      var T0 = bed.tones;
      if (!T0 || typeof T0 !== 'object') P.push('tones must be an object');
      else {
        if (typeof V[T0.voice] !== 'function') P.push('tones: no voice ' + T0.voice);
        if (!Array.isArray(T0.notes) || !T0.notes.length || !T0.notes.every(fin)) P.push('tones: notes must be MIDI numbers');
        if (!Array.isArray(T0.every) || T0.every.length !== 2 || !T0.every.every(fin) || !(T0.every[0] > 0) || T0.every[1] < T0.every[0]) P.push('tones: every must be [minS, maxS], 0 < min ≤ max');
        if (T0.vol != null && !fin(T0.vol)) P.push('tones: vol must be a number');
        if (T0.when != null && T0.when !== -1 && T0.when !== 0 && T0.when !== 1) P.push('tones: when must be -1, 0 or 1');
      }
    }
    if (bed.dim != null) {
      if (!bed.dim || typeof bed.dim !== 'object') P.push('dim must be an object');
      else for (k in bed.dim) {
        if (['wind', 'waves', 'drone', 'tones', 'ev'].indexOf(k) < 0 && !names[k]) P.push('dim.' + k + ': not a layer, ev or one of the bed\'s one-shots');
        if (!fin(bed.dim[k]) || bed.dim[k] < 0 || bed.dim[k] > 1) P.push('dim.' + k + ' must be 0..1');
      }
    }
    return P;
  }
  /** add ambience bed `name` (a realm's, S-028) → true, or false with a console.warn listing the problems. A shipped
   *  bed's name is refused; adding the same name again replaces the bed (it plays from the next ambience change) */
  function addAmbience(name, bed) {
    var P;
    try {
      P = typeof name !== 'string' || !name ? ['the name must be a non-empty string'] : SHIPPED_BEDS.indexOf(name) >= 0 ? ['a shipped bed is named ' + name] : bedProblems(bed);
      if (!P.length) { BEDS[name] = JSON.parse(JSON.stringify(bed)); return true; }
    } catch (e) { P = ['error: ' + (e && e.message)]; }
    warn('addAmbience ' + name + ': ' + P.join('; '));
    return false;
  }
  // The low-health beat runs on the HUD's wall clock (ui.beatPhase(): performance.now() / TUNE.hud.beat), so each
  // "bum-bum" lands on the pulse of the hearts and the red vignette whatever the urgency: beat n starts at
  // (n + hbLead) · hbPer s of performance time (just before the pulse peaks, where ui.js put its own beat), mapped onto
  // the audio clock and scheduled up to LOOKAHEAD ahead. k only sets how loud it is.
  function perfSec() { var p = root.performance; return p && p.now ? p.now() / 1000 : Date.now() / 1000; }
  function tickHeart() {
    if (hbK <= 0 || muted || ctx.state !== 'running') return;
    var now = ctx.currentTime, off = now - perfSec(), n = Math.ceil((now - off) / hbPer - hbLead);
    if (hbN != null && n <= hbN) n = hbN + 1;
    var at = (n + hbLead) * hbPer + off;
    if (at - now > LOOKAHEAD) return;
    hbN = n;
    if (play('heartbeat', { vol: 0.55 + 0.45 * hbK, at: at })) { hbLog.push({ n: n, perf: +(at - off).toFixed(4), at: +at.toFixed(4), ahead: +(at - now).toFixed(4) }); if (hbLog.length > 6) hbLog.shift(); }
  }
  function heartbeat(k, o) {
    k = clamp01(k);
    if (o && typeof o === 'object') { if (fin(o.period) && o.period >= 0.3 && o.period <= 3) hbPer = +o.period; if (fin(o.lead) && o.lead >= 0 && o.lead < 1) hbLead = +o.lead; }
    if (k > 0 && hbK <= 0) { hbN = null; hbLog.length = 0; }
    hbK = k; return hbK;
  }
  function duck(k) {
    duckK = clamp(fin(k) ? k : 1, 0, 1);
    try { if (ctx) { duckG.gain.setTargetAtTime(duckK, ctx.currentTime, 0.25); sendLevels(ctx.currentTime, 0.25); } } catch (e) { /* ignore */ }
    return duckK;
  }
  /** S-059: every sound and the ambience play once more, e[0] s later and e[1] dB quieter (null: no echo) → what is set */
  function echo(e) {
    if (e === undefined) return echoNow;
    echoNow = Array.isArray(e) && fin(e[0]) && fin(e[1]) ? [clamp(e[0], 0.02, 1), Math.min(0, e[1])] : null;
    try {
      if (ctx) {
        if (echoNow) echoD.delayTime.setValueAtTime(echoNow[0], ctx.currentTime);
        echoG.gain.setTargetAtTime(echoNow ? Math.pow(10, echoNow[1] / 20) : 0, ctx.currentTime, 0.06);
      }
    } catch (x) { /* ignore */ }
    return echoNow;
  }
  function listener(x, y, z, yaw) {
    if (!fin(x) || !fin(z)) return;
    lis.x = x; lis.y = fin(y) ? y : lis.y; lis.z = z; if (fin(yaw)) lis.yaw = yaw; lis.set = true;
  }
  function config(o) { if (o) for (var k in CFG) if (fin(o[k])) CFG[k] = o[k]; return CFG; }
  function setVolumes(o) {
    if (!o) return volK;
    if (fin(o.music)) volK.music = clamp01(o.music);
    if (fin(o.sfx)) volK.sfx = clamp01(o.sfx);
    if (fin(o.amb)) volK.amb = clamp01(o.amb);
    try {
      if (ctx) {
        var t = ctx.currentTime;
        musicBus.gain.setTargetAtTime(musicVol * volK.music, t, 0.05);
        sfxBus.gain.setTargetAtTime(sfxVol * volK.sfx, t, 0.05);
        ambBus.gain.setTargetAtTime(AMB_VOL * volK.amb, t, 0.05);
        sendLevels(t, 0.05);
      }
    } catch (e) { /* ignore */ }
    return volK;
  }

  /* --------------------------------------------- offline render (tests: levels) */
  function analyze(buf, win) {
    var L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
    if (win) { L = L.subarray(Math.floor(win[0] * buf.sampleRate), Math.floor(win[1] * buf.sampleRate)); R = R.subarray(Math.floor(win[0] * buf.sampleRate), Math.floor(win[1] * buf.sampleRate)); }
    var peak = 0, sl = 0, sr = 0, hp = 0, prev = 0, eHi = 0, eAll = 0, n = L.length;
    var a = Math.exp(-2 * Math.PI * 3000 / buf.sampleRate);   // one-pole high-pass at 3 kHz
    for (var i = 0; i < n; i++) {
      var l = L[i], r = R[i], m = (l + r) * 0.5;
      var al = l < 0 ? -l : l, ar = r < 0 ? -r : r;
      if (al > peak) peak = al; if (ar > peak) peak = ar;
      sl += l * l; sr += r * r;
      hp = a * (hp + m - prev); prev = m;
      eHi += hp * hp; eAll += m * m;
    }
    var f6 = function (v) { return +v.toFixed(6); };
    return { peak: f6(peak), peakDb: +(20 * Math.log10(Math.max(1e-9, peak))).toFixed(2), rmsL: f6(Math.sqrt(sl / n)), rmsR: f6(Math.sqrt(sr / n)), hf: eAll > 0 ? f6(eHi / eAll) : 0, sec: +(n / buf.sampleRate).toFixed(3) };
  }
  /** render sounds into an OfflineAudioContext through the real bus graph (compressor + limiter): what = name or
   *  [[name, o], …] played together; R = { sec = 1.5, sr = 44100, listener: { x, y, z, yaw }, echo: [s, dB], win: [s, s]
   *  (measure only this part), bed: an ambience bed, track: a music track from its first bar at `layer` (S-085; default: the one it starts at) } */
  function render(what, o, R) {
    R = R || {};
    var OAC = root.OfflineAudioContext || root.webkitOfflineAudioContext;
    if (!OAC) return Promise.resolve(null);
    var saved = graphNow(), sLis = lis, sLive = live, sLast = lastT, sAll = liveAll, sOff = offline, sLevel = level, sSet = levelSet, sCfg = {}, k;
    for (k in CFG) sCfg[k] = CFG[k];
    var oc, ok = 0;
    try {
      oc = new OAC(2, Math.ceil((R.sr || 44100) * (R.sec || 1.5)), R.sr || 44100);
      useGraph(oc, makeGraph(oc, false, R.echo));
      offline = true; live = {}; lastT = {}; liveAll = [];
      if (R.listener) lis = { x: R.listener.x || 0, y: R.listener.y || 0, z: R.listener.z || 0, yaw: R.listener.yaw || 0, set: true };
      if (R.bed) startBed(R.bed);                      // an ambience bed's noise layers (tests: its level)
      if (R.track && TRACKS[R.track]) {
        if (R.layer != null) { level = R.layer; levelSet = true; } else levelSet = false;
        for (var inst = startTrack(R.track); inst.next < (R.sec || 1.5); inst.next += inst.stepDur) {
          playStep(inst, inst.step, inst.next + (inst.step % 2 ? (inst.cfg.swing || 0) * inst.stepDur : 0));
          if (++inst.step >= inst.c.total) { inst.step = 0; inst.pass++; }
        }
        ok++;
      }
      var list = typeof what === 'string' ? [[what, o]] : (what || []);
      for (var i = 0; i < list.length; i++) if (play(list[i][0], list[i][1] || null)) ok++;
    } catch (e) { ok = -1; } finally {
      useGraph(saved.ctx, saved.g); lis = sLis; live = sLive; lastT = sLast; liveAll = sAll; offline = sOff; level = sLevel; levelSet = sSet;
      for (k in sCfg) CFG[k] = sCfg[k];
    }
    if (!oc || ok < 0) return Promise.resolve(null);
    return oc.startRendering().then(function (buf) { var r = analyze(buf, R.win); r.played = ok; return r; }, function () { return null; });
  }

  /* ---------------------------------------------------------- music: voices */
  var V = {
    pluck: function (D, t, f, dur, v) {
      var L = Math.min(0.55, Math.max(0.16, dur * 0.9 + 0.1));
      T({ dest: D, t: t, f: f, type: 'triangle', d: L, v: 0.3 * v, a: 0.004, lp: 3600, lp1: 1100 });
      T({ dest: D, t: t, f: f * 2, d: L * 0.5, v: 0.08 * v, a: 0.003 });
    },
    uke: function (D, t, f, dur, v) {
      T({ dest: D, t: t, f: f, type: 'triangle', d: 0.4, v: 0.3 * v, a: 0.003, lp: 3200, lp1: 800 });
      T({ dest: D, t: t, f: f * 2.003, d: 0.18, v: 0.06 * v, a: 0.002 });
      N({ dest: D, t: t, d: 0.02, v: 0.03 * v, type: 'highpass', f: 3000 });
    },
    flute: function (D, t, f, dur, v) {
      var d = dur + 0.12, h = Math.max(0.08, dur);
      T({ dest: D, t: t, f: f, d: d, h: h, a: 0.06, v: 0.26 * v, vib: [5.3, f * 0.0045] });
      T({ dest: D, t: t, f: f * 2, d: d, h: h, a: 0.08, v: 0.035 * v });
      N({ dest: D, t: t, d: 0.14, v: 0.03 * v, a: 0.03, type: 'bandpass', f: f * 2, q: 4 });
    },
    bell: function (D, t, f, dur, v) {
      bell(t, f, Math.min(2.6, 0.8 + dur * 0.5), v, D, 0);
    },
    glock: function (D, t, f, dur, v) {
      T({ dest: D, t: t, f: f, d: 0.55, v: 0.16 * v, a: 0.003 });
      T({ dest: D, t: t, f: f * 4, d: 0.2, v: 0.05 * v, a: 0.002 });
    },
    harp: function (D, t, f, dur, v) {
      T({ dest: D, t: t, f: f, type: 'triangle', d: 0.75, v: 0.2 * v, a: 0.003, lp: 3000, lp1: 900 });
      T({ dest: D, t: t, f: f * 2, d: 0.3, v: 0.04 * v, a: 0.003 });
    },
    pad: function (D, t, f, dur, v) {
      var d = dur + 0.9, h = dur;
      T({ dest: D, t: t, f: f, type: 'sawtooth', detune: -7, d: d, h: h, a: 0.55, v: 0.04 * v, lp: 650 });
      T({ dest: D, t: t, f: f, type: 'sawtooth', detune: 7, d: d, h: h, a: 0.55, v: 0.04 * v, lp: 650 });
      T({ dest: D, t: t, f: f, type: 'triangle', d: d, h: h, a: 0.5, v: 0.05 * v });
    },
    bassSoft: function (D, t, f, dur, v) {
      var d = Math.max(0.3, dur * 0.95);
      T({ dest: D, t: t, f: f, d: d, v: 0.42 * v, a: 0.008 });
      T({ dest: D, t: t, f: f * 2, type: 'triangle', d: d * 0.5, v: 0.06 * v, lp: 800 });
    },
    bassSaw: function (D, t, f, dur, v) {
      var d = Math.max(0.14, dur * 0.9);
      T({ dest: D, t: t, f: f, type: 'sawtooth', d: d, v: 0.2 * v, a: 0.004, lp: 1400, lp1: 260, q: 3 });
      T({ dest: D, t: t, f: f, d: d, v: 0.32 * v, a: 0.004 });
    },
    square: function (D, t, f, dur, v) {
      var d = dur + 0.05, h = dur * 0.9;
      T({ dest: D, t: t, f: f, type: 'square', d: d, h: h, a: 0.01, v: 0.14 * v, lp: 2600, q: 0.7 });
      T({ dest: D, t: t, f: f, type: 'square', detune: 7, d: d, h: h, a: 0.01, v: 0.1 * v, lp: 2600, q: 0.7 });
    },
    stab: function (D, t, f, dur, v) {
      T({ dest: D, t: t, f: f, type: 'triangle', d: 0.16, v: 0.13 * v, a: 0.003, lp: 2600 });
    },
    strum: function (D, t, f, dur, v) {
      T({ dest: D, t: t, f: f, type: 'triangle', d: 0.38, v: 0.13 * v, a: 0.003, lp: 2800, lp1: 900 });
      T({ dest: D, t: t, f: f * 2, d: 0.15, v: 0.025 * v, a: 0.003 });
    },
    // S-028 (art-audio #voices): the lands' voices, verbatim. A voice costs nothing until a track uses it
    marimba: function (D, t, f, dur, v) {           // Duskwick: warm wooden mallet
      T({ dest: D, t: t, f: f, d: 0.45, v: 0.26 * v, a: 0.002 });
      T({ dest: D, t: t, f: f * 4, d: 0.07, v: 0.06 * v, a: 0.001 });
      T({ dest: D, t: t, f: f * 10, d: 0.02, v: 0.015 * v, a: 0.001 });
    },
    windflute: function (D, t, f, dur, v) {         // Pinewhistle: breathy wooden flute
      var d = dur + 0.18, h = Math.max(0.1, dur);
      T({ dest: D, t: t, f: f, d: d, h: h, a: 0.09, v: 0.22 * v, vib: [4.6, f * 0.006] });
      N({ dest: D, t: t, d: d, v: 0.05 * v, a: 0.08, type: 'bandpass', f: f * 1.5, q: 6 });
    },
    fiddle: function (D, t, f, dur, v) {            // Threemills: bowed, light vibrato
      var d = dur + 0.06, h = dur * 0.85;
      T({ dest: D, t: t, f: f, type: 'sawtooth', d: d, h: h, a: 0.035, v: 0.09 * v, lp: 2400, q: 1.2, vib: [5.8, f * 0.005] });
      T({ dest: D, t: t, f: f, type: 'triangle', d: d, h: h, a: 0.03, v: 0.1 * v });
    },
    accordion: function (D, t, f, dur, v) {         // Threemills, the Night: reedy chord voice
      var d = dur + 0.05, h = dur * 0.95;
      T({ dest: D, t: t, f: f, type: 'square', detune: -6, d: d, h: h, a: 0.03, v: 0.05 * v, lp: 1800 });
      T({ dest: D, t: t, f: f, type: 'square', detune: 6, d: d, h: h, a: 0.03, v: 0.05 * v, lp: 1800 });
    },
    cello: function (D, t, f, dur, v) {             // the Rootdeep: low bowed warmth
      var d = dur + 0.25, h = Math.max(0.15, dur);
      T({ dest: D, t: t, f: f, type: 'sawtooth', d: d, h: h, a: 0.12, v: 0.12 * v, lp: 900, q: 0.9, vib: [5, f * 0.006] });
      T({ dest: D, t: t, f: f, d: d, h: h, a: 0.1, v: 0.14 * v });
    },
    musicbox: function (D, t, f, dur, v) {          // the Starmeadow, the Remembered Isle, Moonmere
      T({ dest: D, t: t, f: f, d: 0.9, v: 0.15 * v, a: 0.002 });
      T({ dest: D, t: t, f: f * 3.01, d: 0.25, v: 0.04 * v, a: 0.001 });
      T({ dest: D, t: t + 0.004, f: f * 2, d: 0.4, v: 0.03 * v, a: 0.002 });
    },
    choir: function (D, t, f, dur, v) {             // pad voice: a soft "ooh"
      var d = dur + 1.0, h = dur;
      T({ dest: D, t: t, f: f, type: 'sawtooth', d: d, h: h, a: 0.7, v: 0.035 * v, lp: 900, q: 4 });
      T({ dest: D, t: t, f: f * 1.002, type: 'triangle', d: d, h: h, a: 0.6, v: 0.05 * v, vib: [4.2, f * 0.004] });
    },
    brass: function (D, t, f, dur, v) {             // Kettle Isle: soft round horn with a "bwah" opening
      var d = dur + 0.08, h = dur * 0.9;
      T({ dest: D, t: t, f: f, type: 'sawtooth', d: d, h: h, a: 0.04, v: 0.11 * v, lp: 700, lp1: 1900, q: 1.4 });
      T({ dest: D, t: t, f: f * 0.5, d: d, h: h, a: 0.05, v: 0.06 * v });
    }
  };

  var PERC = {
    k: function (D, t, v) {
      T({ dest: D, t: t, f: 150, f1: 48, d: 0.17, v: 0.6 * v, a: 0.002 });
      N({ dest: D, t: t, d: 0.03, v: 0.1 * v, type: 'lowpass', f: 300 });
    },
    s: function (D, t, v) {
      N({ dest: D, t: t, d: 0.13, v: 0.3 * v, type: 'bandpass', f: 1900, q: 0.7 });
      T({ dest: D, t: t, f: 200, f1: 130, d: 0.09, v: 0.2 * v, type: 'triangle', a: 0.002 });
    },
    h: function (D, t, v) { N({ dest: D, t: t, d: 0.035, v: 0.13 * v, type: 'highpass', f: 7500 }); },
    x: function (D, t, v) { N({ dest: D, t: t, d: 0.075, v: 0.1 * v, a: 0.015, type: 'bandpass', f: 5500, q: 1.2 }); },
    t: function (D, t, v) {
      T({ dest: D, t: t, f: 1250, f1: 1000, d: 0.045, v: 0.18 * v, a: 0.002 });
      N({ dest: D, t: t, d: 0.015, v: 0.05 * v, type: 'highpass', f: 3000 });
    },
    // S-028 (art-audio #voices), verbatim
    w: function (D, t, v) { T({ dest: D, t: t, f: 1050, f1: 900, d: 0.06, v: 0.22 * v, type: 'triangle', a: 0.001 }); N({ dest: D, t: t, d: 0.02, v: 0.06 * v, type: 'bandpass', f: 2200, q: 3 }); }, // woodblock
    a: function (D, t, v) { T({ dest: D, t: t, f: 2489, d: 0.35, v: 0.07 * v, a: 0.001 }); T({ dest: D, t: t, f: 3720, d: 0.2, v: 0.04 * v, a: 0.001 }); N({ dest: D, t: t, d: 0.015, v: 0.08 * v, type: 'highpass', f: 4000 }); }, // anvil tink
    p: function (D, t, v) { N({ dest: D, t: t, d: 0.35, v: 0.12 * v, a: 0.05, type: 'highpass', f: 2500 }); },   // steam puff
    d: function (D, t, v) { T({ dest: D, t: t, f: 1400, f1: 2600, d: 0.07, v: 0.12 * v, a: 0.002 }); },          // drip
    c: function (D, t, v) { N({ dest: D, t: t, d: 0.012, v: 0.18 * v, type: 'bandpass', f: 3500, q: 4 }); T({ dest: D, t: t, f: 1800, d: 0.02, v: 0.05 * v, type: 'triangle', a: 0.001 }); }, // pencil click
    e: function (D, t, v) { N({ dest: D, t: t, d: 0.18, v: 0.07 * v, a: 0.03, type: 'bandpass', f: 1400, f1: 900, q: 1.2 }); } // eraser scrub
  };

  /* ---------------------------------------------------- music: compositions */
  // Melody: one string per bar, tokens "Note[:steps]" (default 1 step) or "-[:steps]" for a rest.
  // Bass pattern: r root, t third, f fifth, o octave, . rest.
  // Comp pattern: 1..5 chord-tone index (1 root,2 third,3 fifth,4 octave/7th,5 ...), c = whole chord, . rest.
  // Perc pattern: k kick, s snare, h hat, x shaker, t tick, . rest.  Patterns tile across the bar.
  // S-010 extensions (art-audio #music-format): counter { voice, vol, melody } a second melody line (its own bars, cycling);
  // arp2 { pat, voice, vol, oct } a second line in the comp grammar; layers { <part>: minLevel } + startLayer (default 9):
  // a listed part (lead, lead2, sparkle, bass, comp, arp2, counter, pad, perc) plays only while G.audio.layer() ≥ minLevel.
  var TRACKS = {
    title: {
      bpm: 72, bpb: 4, sp: 8, swing: 0, rev: 0.34,
      delay: { beats: 0.75, fb: 0.35, mix: 0.25 },
      chords: 'A F#m D E A C#m D E F#m D A E D E A E',
      melody: [
        'E5:2 A5:2 C#6:3 B5:1', 'A5:2 F#5:2 A5:4', 'F#5:2 A5:2 D6:3 C#6:1', 'B5:4 G#5:2 B5:2',
        'C#6:2 E6:2 A6:3 G#6:1', 'E6:2 C#6:2 E6:4', 'D6:2 F#6:2 E6:2 D6:2', 'B5:4 G#5:2 E5:2',
        'F#5:2 A5:2 C#6:2 A5:2', 'D6:3 C#6:1 A5:4', 'A5:2 C#6:2 E6:2 C#6:2', 'B5:2 G#5:2 B5:2 E6:2',
        'F#6:3 E6:1 D6:4', 'G#6:2 E6:2 B5:4', 'C#6:3 E6:1 A6:4', 'G#6:2 F#6:2 E6:4'
      ],
      lead: 'bell', leadVol: 0.95,
      bass: { pat: 'r . . . f . . .', voice: 'bassSoft', vol: 0.8 },
      comp: { pat: '1 2 3 4 3 2 3 2', voice: 'harp', vol: 0.45, oct: 1 },
      pad: { voice: 'pad', vol: 0.55 },
      sparkle: true
    },
    village: {
      bpm: 112, bpb: 4, sp: 8, swing: 0, rev: 0.18,
      chords: 'C G Am F C G F G Am Em F C F C Dm G',
      melody: [
        'E5:1 G5:1 C6:2 G5:1 E5:1 G5:2', 'D5:1 G5:1 B5:2 G5:1 D5:1 G5:2',
        'C5:1 E5:1 A5:2 E5:1 C5:1 E5:2', 'F5:2 A5:2 G5:1 F5:1 E5:2',
        'E5:1 G5:1 C6:2 E6:2 D6:1 C6:1', 'B5:2 D6:2 G5:2 B5:2',
        'A5:2 C6:2 F6:2 E6:1 D6:1', 'D6:2 B5:2 G5:2 -:2',
        'A5:2 C6:1 E6:1 D6:2 C6:2', 'B5:2 G5:1 B5:1 E6:4',
        'C6:2 A5:1 C6:1 F6:2 E6:1 D6:1', 'E6:2 C6:2 G5:2 E5:2',
        'F5:1 A5:1 C6:2 A5:2 F5:2', 'E5:1 G5:1 C6:2 G5:2 E5:2',
        'D5:1 F5:1 A5:2 D6:2 C6:1 B5:1', 'D6:2 B5:1 A5:1 G5:2 -:2'
      ],
      lead: 'pluck', leadVol: 1,
      bass: { pat: 'r . f . r . f .', voice: 'bassSoft', vol: 0.9 },
      comp: { pat: '. c . c . c . c', voice: 'stab', vol: 0.8, oct: 1 },
      perc: [{ pat: 'k . x . t . x .', vol: 0.5 }],
      sparkle: true,
      // S-010 (art-audio #music-home): one layer per Starseed placed (game.js updateMusic sets the level)
      layers: { comp: 1, arp2: 2, counter: 3, sparkle: 3 },
      arp2: { pat: '1 3 2 4 3 2 1 3', voice: 'harp', vol: 0.32, oct: 1 },
      counter: {
        voice: 'flute', vol: 0.55,
        melody: [
          'G4:6 E4:2', 'D5:4 B4:4', 'C5:6 A4:2', 'A4:4 C5:4',
          'G4:4 C5:4', 'B4:6 D5:2', 'C5:4 A4:4', 'B4:4 D5:2 G4:2',
          'E5:4 C5:4', 'B4:6 G4:2', 'A4:4 C5:2 F5:2', 'E5:4 G4:4',
          'F4:4 A4:4', 'G4:6 E4:2', 'F4:4 A4:2 D5:2', 'D5:4 B4:2 G4:2'
        ]
      }
    },
    meadow: {
      bpm: 88, bpb: 3, sp: 6, swing: 0, rev: 0.36,
      chords: 'G Em C D G Bm C D Em C G Em C Am D D',
      melody: [
        'B5:3 A5:1 G5:2', 'G5:2 E5:2 G5:2', 'E6:3 D6:1 C6:2', 'B5:2 A5:2 F#5:2',
        'G5:2 B5:2 D6:2', 'D6:2 B5:2 F#5:2', 'E6:2 D6:2 C6:2', 'A5:3 F#5:1 A5:2',
        'E6:3 D6:1 B5:2', 'C6:2 E6:2 G6:2', 'G6:3 F#6:1 E6:2', 'D6:2 B5:2 G5:2',
        'C6:3 B5:1 A5:2', 'A5:2 C6:2 E6:2', 'D6:3 C6:1 A5:2', 'A5:2 F#5:2 A5:2'
      ],
      lead: 'flute', leadVol: 1,
      bass: { pat: 'r . . . . .', voice: 'bassSoft', vol: 0.85 },
      comp: { pat: '2 3 4 5 4 3', voice: 'harp', vol: 0.5, oct: 1 },
      pad: { voice: 'pad', vol: 0.6 },
      sparkle: true
    },
    woods: {
      bpm: 76, bpb: 4, sp: 8, swing: 0, rev: 0.42,
      delay: { beats: 0.75, fb: 0.45, mix: 0.4 },
      chords: 'Dm Bb Gm A Dm F Gm A Bb F Gm Dm Bb C A A',
      melody: [
        'D5:3 F5:1 A5:4', 'G5:2 F5:2 D5:4', 'G5:3 Bb5:1 D6:4', 'C#6:2 A5:2 E5:2 -:2',
        'D5:2 F5:2 A5:2 D6:2', 'C6:3 A5:1 F5:4', 'Bb5:2 A5:2 G5:2 F5:2', 'E5:4 C#5:2 -:2',
        'D6:3 C6:1 Bb5:4', 'A5:2 C6:2 F6:4', 'G6:3 F6:1 D6:4', 'A5:2 F5:2 D5:4',
        'F5:2 Bb5:2 D6:2 F6:2', 'E6:3 D6:1 C6:4', 'A5:2 C#6:2 E6:4', 'D6:2 C#6:2 A5:4'
      ],
      lead: 'bell', leadVol: 0.9,
      bass: { pat: 'r . . . . . f .', voice: 'bassSoft', vol: 0.8 },
      comp: { pat: '1 . . 3 . . 2 .', voice: 'harp', vol: 0.35, oct: 1 },
      pad: { voice: 'pad', vol: 1 },
      sparkle: true
    },
    peaks: {
      bpm: 66, bpb: 4, sp: 8, swing: 0, rev: 0.5,
      delay: { beats: 1.5, fb: 0.35, mix: 0.3 },
      chords: 'Dmaj7 Bm7 Gmaj7 A Dmaj7 F#m7 Gmaj7 A Bm7 Gmaj7 Dmaj7 A Gmaj7 A Bm7 A',
      melody: [
        'F#5:2 A5:2 D6:2 C#6:2', 'B5:3 A5:1 F#5:4', 'G5:2 B5:2 D6:2 F#6:2', 'E6:3 C#6:1 A5:4',
        'A5:2 D6:2 F#6:2 A6:2', 'A6:3 F#6:1 C#6:4', 'B5:2 D6:2 G6:2 F#6:2', 'E6:4 C#6:2 -:2',
        'D6:3 B5:1 F#5:4', 'G5:2 A5:2 B5:2 D6:2', 'F#6:3 E6:1 D6:4', 'C#6:2 E6:2 A6:4',
        'B6:3 A6:1 F#6:4', 'E6:2 C#6:2 A5:2 C#6:2', 'D6:2 F#6:2 B6:2 A6:2', 'E6:3 C#6:1 A5:4'
      ],
      lead: 'bell', leadVol: 1,
      bass: { pat: 'r . . . . . . .', voice: 'bassSoft', vol: 0.7 },
      comp: { pat: '1 . 3 . 2 . 4 .', voice: 'glock', vol: 0.4, oct: 1 },
      pad: { voice: 'pad', vol: 0.55 },
      sparkle: false
    },
    shores: {
      bpm: 104, bpb: 4, sp: 8, swing: 0.28, rev: 0.22,
      chords: 'F Dm Bb C F Am Bb C Dm Bb F C Bb C F C',
      melody: [
        'A5:1 C6:1 A5:1 F5:1 G5:2 A5:2', 'A5:1 D6:1 A5:1 F5:1 A5:2 -:2',
        'D6:1 F6:1 D6:1 Bb5:1 C6:2 D6:2', 'E6:1 D6:1 C6:1 G5:1 C6:4',
        'A5:1 C6:1 F6:2 E6:1 C6:1 A5:2', 'E6:1 C6:1 A5:1 C6:1 E6:2 -:2',
        'D6:1 F6:1 Bb6:2 A6:1 F6:1 D6:2', 'G5:1 C6:1 E6:2 D6:2 C6:2',
        'D6:2 F6:1 A6:1 F6:2 D6:2', 'D6:1 Bb5:1 D6:1 F6:1 D6:2 Bb5:2',
        'C6:1 F6:1 A6:2 G6:1 F6:1 C6:2', 'G6:1 E6:1 C6:1 E6:1 G6:4',
        'F6:2 D6:1 Bb5:1 D6:2 F6:2', 'E6:1 G6:1 E6:1 C6:1 D6:2 E6:2',
        'F6:2 A5:1 C6:1 F6:4', 'E6:1 D6:1 C6:1 B5:1 C6:2 -:2'
      ],
      lead: 'uke', leadVol: 1,
      bass: { pat: 'r . . f r . f .', voice: 'bassSoft', vol: 0.85 },
      comp: { pat: 'c . c . . c . c', voice: 'strum', vol: 0.65, oct: 1, strum: 0.014 },
      perc: [{ pat: 'k . . . k . . .', vol: 0.45 }, { pat: 'x x x x x x x x', vol: 0.4 }],
      sparkle: true
    },
    boss: {
      bpm: 150, bpb: 4, sp: 16, swing: 0, rev: 0.14,
      chords: 'Am Am F G Am Am F E Dm Dm Am E F G Am E',
      melody: [
        'A5:2 -:1 A5:1 C6:2 -:1 E6:1 D6:2 C6:2 B5:2 A5:2',
        'A5:2 -:1 A5:1 C6:2 E6:2 A6:4 G6:2 E6:2',
        'F6:2 -:1 F6:1 E6:2 C6:2 A5:4 C6:2 A5:2',
        'G5:2 B5:2 D6:2 G6:2 F6:2 D6:2 B5:4',
        'A5:2 -:1 A5:1 C6:2 -:1 E6:1 D6:2 C6:2 B5:2 A5:2',
        'E6:2 -:1 E6:1 A6:2 -:1 A6:1 G6:2 E6:2 D6:2 C6:2',
        'F6:2 A6:2 G6:2 F6:2 E6:2 C6:2 A5:4',
        'G#5:2 B5:2 E6:2 G#6:2 E6:2 B5:2 G#5:2 -:2',
        'D6:2 -:1 D6:1 F6:2 A6:2 F6:2 D6:2 A5:4',
        'D6:2 F6:2 A6:4 G6:2 F6:2 E6:2 D6:2',
        'C6:2 E6:2 A6:2 E6:2 C6:2 E6:2 A5:4',
        'B5:2 G#5:2 B5:2 E6:2 D6:2 B5:2 G#5:4',
        'A5:2 C6:2 F6:2 C6:2 A5:2 C6:2 F5:4',
        'B5:2 D6:2 G6:2 D6:2 B5:2 D6:2 G5:4',
        'A5:2 C6:2 E6:2 A6:2 G6:2 E6:2 C6:2 E6:2',
        'E6:2 D6:2 B5:2 G#5:2 B5:4 G#5:4'
      ],
      lead: 'square', leadVol: 0.85,
      bass: { pat: 'r . r r . r . r r . r . f . o .', voice: 'bassSaw', vol: 1 },
      comp: { pat: '. . c . . . c . . . c . . . c .', voice: 'stab', vol: 0.75, oct: 1 },
      perc: [{ pat: 'k . . . s . . k . . k . s . . .', vol: 0.85 }, { pat: 'h . h . h . h . h . h . h . h h', vol: 0.7 }],
      sparkle: false
    },
    nook: {   // S-054: Pip's Nook, the cottages, every interior (art-audio.md #track-data)
      bpm: 80, bpb: 4, sp: 8, swing: 0.1, rev: 0.3,
      chords: 'G Em C D G Bm C D',
      melody: ['D5:2 G5:2 B5:4', 'G5:2 E5:2 B4:4', 'C5:2 E5:2 G5:2 E5:2', 'F#5:4 A5:2 D5:2',
        'B5:2 D6:2 G6:4', 'F#6:2 D6:2 B5:4', 'E6:2 C6:2 G5:2 E5:2', 'D5:4 F#5:2 A5:2'],
      lead: 'harp', leadVol: 1,
      bass: { pat: 'r . . . f . . .', voice: 'bassSoft', vol: 0.7 },
      comp: { pat: '. 3 . 2 . 3 . 4', voice: 'glock', vol: 0.25, oct: 1 },
      pad: { voice: 'pad', vol: 0.45 }, sparkle: true
    },
    under_roots: {   // S-059: the first dungeon (art-audio.md #track-data)
      bpm: 70, bpb: 4, sp: 8, swing: 0, rev: 0.5, delay: { beats: 1.5, fb: 0.4, mix: 0.3 },
      chords: 'Em C Am B Em G Am B',
      melody: [
        'E5:3 G5:1 B5:4', 'C6:2 B5:2 G5:4', 'A5:3 C6:1 E6:4', 'D#6:4 B5:2 -:2',
        'G5:2 B5:2 E6:4', 'D6:3 B5:1 G5:4', 'C6:2 A5:2 E5:4', 'F#5:4 D#5:2 -:2'
      ],
      lead: 'bell', leadVol: 0.8,
      bass: { pat: 'r . . . . . . .', voice: 'bassSoft', vol: 0.75 },
      comp: { pat: '1 . . 3 . . 2 .', voice: 'harp', vol: 0.3, oct: 1 },
      pad: { voice: 'pad', vol: 0.8 },
      perc: [{ pat: 'd . . . . . d .', vol: 0.3 }], sparkle: false
    },
    hollow: {   // S-073: every Hollow (art-audio.md #track-data)
      bpm: 90, bpb: 4, sp: 8, swing: 0, rev: 0.45, delay: { beats: 0.75, fb: 0.35, mix: 0.25 },
      chords: 'Am F G Em Am F G E',
      melody: ['E5:2 A5:2 C6:4', 'C6:2 A5:2 F5:4', 'D5:2 G5:2 B5:4', 'B5:2 G5:2 E5:4',
        'A5:2 C6:2 E6:4', 'F6:2 C6:2 A5:4', 'G5:2 B5:2 D6:4', 'G#5:4 B5:2 -:2'],
      lead: 'harp', leadVol: 1,
      bass: { pat: 'r . . . r . . .', voice: 'bassSoft', vol: 0.6 },
      comp: { pat: '1 . . . 3 . . .', voice: 'glock', vol: 0.3, oct: 1 },
      pad: { voice: 'pad', vol: 0.45 }, sparkle: false
    },
    wenna: {   // S-065: Wenna's theme, a rising 5-1-3 (art-audio.md #track-data)
      bpm: 66, bpb: 3, sp: 6, swing: 0, rev: 0.42, delay: { beats: 1, fb: 0.3, mix: 0.22 },
      chords: 'F C Dm Bb F Am Bb C',
      melody: [
        'C5:2 F5:2 A5:2', 'G5:4 E5:2', 'F5:2 A5:2 D6:2', 'C6:3 Bb5:1 F5:2',
        'A5:2 C6:2 F6:2', 'E6:4 C6:2', 'D6:2 C6:2 Bb5:2', 'G5:2 E5:2 C5:2'
      ],
      lead: 'bell', leadVol: 0.85,
      bass: { pat: 'r . . . . .', voice: 'bassSoft', vol: 0.6 },
      comp: { pat: '1 2 3 4 3 2', voice: 'harp', vol: 0.35, oct: 1 },
      pad: { voice: 'pad', vol: 0.6 }, sparkle: true
    },
    sailing: {   // S-081: crossing the Wide Blue on the Dandelion (art-audio.md #track-data)
      bpm: 100, bpb: 3, sp: 6, swing: 0, rev: 0.25,
      chords: 'D G A D Bm G A D',
      melody: ['A5:2 F#5:1 A5:1 D6:2', 'B5:2 G5:1 B5:1 D6:2', 'C#6:2 E6:2 A5:2', 'D6:4 -:2',
        'F#5:2 B5:2 D6:2', 'D6:2 B5:2 G5:2', 'E5:2 A5:2 C#6:2', 'D6:4 A5:2'],
      lead: 'uke', leadVol: 1,
      bass: { pat: 'r . . f . .', voice: 'bassSoft', vol: 0.8 },
      comp: { pat: '. c . c . c', voice: 'strum', vol: 0.55, oct: 1, strum: 0.014 },
      perc: [{ pat: 'x . x x . x', vol: 0.3 }], sparkle: true
    },
    ending: {
      bpm: 92, bpb: 4, sp: 8, swing: 0, rev: 0.4,
      delay: { beats: 0.75, fb: 0.3, mix: 0.22 },
      chords: 'Eb Bb Cm Ab Eb Bb Ab Bb Cm Ab Eb Bb Ab Bb Eb Eb',
      melody: [
        'Bb5:2 Eb6:2 G6:3 F6:1', 'D6:2 F6:2 Bb6:4', 'G6:2 Eb6:2 C6:2 Eb6:2', 'Eb6:3 C6:1 Ab5:4',
        'G5:2 Bb5:2 Eb6:2 G6:2', 'F6:3 D6:1 Bb5:4', 'C6:2 Eb6:2 Ab6:2 G6:2', 'F6:4 D6:2 F6:2',
        'Eb6:2 G6:2 Bb6:2 G6:2', 'Ab6:3 G6:1 Eb6:4', 'Bb6:2 G6:2 Eb6:4', 'D6:2 F6:2 Bb6:4',
        'C6:2 Eb6:2 Ab6:4', 'F6:2 D6:2 Bb5:2 D6:2', 'Eb6:2 G6:2 Bb6:3 G6:1', 'Eb6:6 -:2'
      ],
      lead: 'flute', leadVol: 0.95, lead2: 'bell', lead2Vol: 0.5,
      bass: { pat: 'r . f . r . f .', voice: 'bassSoft', vol: 0.85 },
      comp: { pat: '1 2 3 4 5 4 3 2', voice: 'harp', vol: 0.42, oct: 1 },
      pad: { voice: 'pad', vol: 0.85 },
      perc: [{ pat: 'k . . . k . . .', vol: 0.35 }, { pat: '. . x . . . x .', vol: 0.3 }],
      sparkle: true
    }
  };

  /* ---------------------------------------------------- music: compilation */
  var CHORD_Q = {
    '': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10],
    'dim': [0, 3, 6], 'sus': [0, 5, 7]
  };
  var PCS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  function parseNote(tok) {
    var m = /^([A-G])([#b]?)(-?\d)$/.exec(tok);
    if (!m) return null;
    return (parseInt(m[3], 10) + 1) * 12 + PCS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }
  function parseChord(s) {
    var m = /^([A-G][#b]?)(.*)$/.exec(s);
    var n = m && parseNote(m[1] + '4');
    if (n == null) return { pc: 0, iv: CHORD_Q[''] };
    return { pc: n % 12, iv: CHORD_Q[m[2]] || CHORD_Q[''] };
  }
  function chordTone(ch, i, rootMidi) {          // i is 1-based
    var n = ch.iv.length, k = i - 1;
    return rootMidi + ch.iv[k % n] + 12 * Math.floor(k / n);
  }
  function splitDur(tok) {
    var i = tok.indexOf(':');
    return i < 0 ? [tok, 1] : [tok.slice(0, i), parseInt(tok.slice(i + 1), 10) || 1];
  }
  function tiled(pat, sp) {
    var a = pat.split(/\s+/), out = [];
    for (var i = 0; i < sp; i++) out.push(a[i % a.length]);
    return out;
  }
  function runLen(a, i) {                         // steps until the next onset
    var j = i + 1;
    while (j < a.length && a[j] === '.') j++;
    return j - i;
  }

  // every event carries p, its part (the `layers` key that gates it)
  function line(bar, s0, end, fn) {          // a melody bar's tokens → fn(step, midi, steps) per note
    var toks = bar.split(/\s+/), s = s0;
    for (var i = 0; i < toks.length && s < end; i++) {
      var sd = splitDur(toks[i]), d = Math.min(sd[1], end - s);
      if (sd[0] !== '-') {
        var m = parseNote(sd[0]);
        if (m != null) fn(s, m, d);
      }
      s += sd[1];
    }
  }
  function accomp(ev, o, part, ch, s0, sp, tr) { // comp grammar (arp notes or block chords) for part 'comp' / 'arp2'
    var cp = tiled(o.pat, sp), croot = 48 + ch.pc + 12 * (o.oct || 0) + tr;
    for (var i = 0; i < sp; i++) {
      var ct = cp[i];
      if (ct === '.') continue;
      var cd = o.dur || runLen(cp, i);
      if (ct === 'c') {
        var ms = [];
        for (var q = 0; q < ch.iv.length; q++) ms.push(croot + ch.iv[q]);
        ev[s0 + i].push({ k: 'C', p: part, ms: ms, d: cd });
      } else {
        var idx = parseInt(ct, 10);
        if (idx > 0) ev[s0 + i].push({ k: 'A', p: part, m: chordTone(ch, idx, croot), d: cd });
      }
    }
  }

  // S-028: cfg.transpose (semitones) moves every pitch at compile: melody (and its doubling and sparkle), counter, bass,
  // comp, arp2 and pad; a bass note under MIDI 36 (C2) is raised an octave
  function compile(cfg) {
    var sp = cfg.sp, bars = cfg.melody.length, total = sp * bars, ev = [], i, b, tr = fin(cfg.transpose) ? Math.round(cfg.transpose) : 0;
    for (i = 0; i < total; i++) ev.push([]);
    var chords = cfg.chords.split(/\s+/).map(parseChord);
    for (b = 0; b < bars; b++) {
      var ch = chords[b % chords.length], s0 = b * sp, end = s0 + sp;
      // melody
      line(cfg.melody[b], s0, end, function (s, m, d) {
        m += tr;
        ev[s].push({ k: 'L', p: 'lead', m: m, d: d });
        if (cfg.lead2) ev[s].push({ k: 'L2', p: 'lead2', m: m, d: d });
        if (cfg.sparkle !== false && m + 12 < 104) ev[s].push({ k: 'S', p: 'sparkle', m: m + 12, d: d });
      });
      // countermelody (its own bars, cycling)
      if (cfg.counter && cfg.counter.melody && cfg.counter.melody.length) {
        line(cfg.counter.melody[b % cfg.counter.melody.length], s0, end, function (s, m, d) {
          ev[s].push({ k: 'K', p: 'counter', m: m + tr, d: d });
        });
      }
      // bass
      if (cfg.bass) {
        var bp = tiled(cfg.bass.pat, sp), broot = 40 + ((ch.pc + 8) % 12);
        for (i = 0; i < sp; i++) {
          var bt = bp[i];
          if (bt === '.') continue;
          var off = bt === 'r' ? 0 : bt === 't' ? ch.iv[1] : bt === 'f' ? (ch.iv[2] == null ? 7 : ch.iv[2]) : bt === 'o' ? 12 : 0;
          var bm = broot + off + tr;
          while (bm < 36) bm += 12;
          ev[s0 + i].push({ k: 'B', p: 'bass', m: bm, d: runLen(bp, i) });
        }
      }
      // accompaniment lines
      if (cfg.comp) accomp(ev, cfg.comp, 'comp', ch, s0, sp, tr);
      if (cfg.arp2) accomp(ev, cfg.arp2, 'arp2', ch, s0, sp, tr);
      // pad (one sustained chord per bar)
      if (cfg.pad) {
        var proot = 48 + ch.pc + tr, pms = [];
        for (var r = 0; r < ch.iv.length; r++) pms.push(proot + ch.iv[r]);
        ev[s0].push({ k: 'P', p: 'pad', ms: pms, d: sp });
      }
      // percussion layers
      if (cfg.perc) {
        for (var li = 0; li < cfg.perc.length; li++) {
          var pp = tiled(cfg.perc[li].pat, sp);
          for (i = 0; i < sp; i++) if (pp[i] !== '.' && PERC[pp[i]]) ev[s0 + i].push({ k: 'D', p: 'perc', n: pp[i], v: cfg.perc[li].vol });
        }
      }
    }
    return { ev: ev, total: total };
  }

  /* ------------------------------------- music: realm tracks (S-028, addTrack) */
  // art-audio #music-format: a land registers its tracks at load (G.audio.addTrack), so this file does not grow by a
  // land's music. A definition is a full track or a variant: `from` copies a stored track, then drop [parts], add
  // { pad, perc, comp, arp2 } (full objects), voices { part: voice } and the top-level overrides apply, in that order
  var SHIPPED_TRACKS = Object.keys(TRACKS);
  var PARTS = ['lead', 'lead2', 'sparkle', 'bass', 'comp', 'arp2', 'counter', 'pad', 'perc'];
  var OVERRIDES = ['bpm', 'swing', 'rev', 'delay', 'sparkle', 'leadVol', 'lead2', 'lead2Vol', 'layers', 'startLayer', 'transpose'];
  // (word lists, not quoted names: tools/build-pages.mjs scans for `from` + a quote as an import)
  var TRACK_FIELDS = ('from bpm bpb sp swing rev delay chords melody lead leadVol lead2 lead2Vol bass comp pad perc sparkle counter arp2 ' +
    'layers startLayer transpose').split(' ');
  var VARIANT_ONLY = 'from drop add voices'.split(' ');
  function copy(o) { return JSON.parse(JSON.stringify(o, function (k, v) { return k === '_c' ? undefined : v; })); }

  /** a definition → the full track it stands for (a variant resolved against its source; P collects problems) */
  function resolve(def, P) {
    var cfg, k, i;
    if (def.from == null) { cfg = copy(def); if (cfg.swing == null) cfg.swing = 0; }   // the scheduler reads swing every step
    else if (typeof def.from !== 'string' || !Object.prototype.hasOwnProperty.call(TRACKS, def.from)) { P.push('from: no track ' + def.from); return null; }
    else {
      cfg = copy(TRACKS[def.from]);
      cfg.from = def.from;
      if (def.drop != null) {
        if (!Array.isArray(def.drop)) P.push('drop must be a list of parts');
        else for (i = 0; i < def.drop.length; i++) {
          k = def.drop[i];
          if (k === 'lead' || PARTS.indexOf(k) < 0) P.push('drop: cannot drop ' + k);
          else if (k === 'sparkle') cfg.sparkle = false;
          else delete cfg[k];
        }
      }
      if (def.add != null) {
        if (typeof def.add !== 'object') P.push('add must be an object');
        else for (k in def.add) {
          if (['pad', 'perc', 'comp', 'arp2'].indexOf(k) < 0) P.push('add: cannot add ' + k);
          else cfg[k] = copy(def.add[k]);
        }
      }
      if (def.voices != null) {
        if (typeof def.voices !== 'object') P.push('voices must be an object');
        else for (k in def.voices) {
          if (k === 'lead' || k === 'lead2') { if (k === 'lead2' && !cfg.lead2) P.push('voices.lead2: the track has no lead2'); else cfg[k] = def.voices[k]; }
          else if (['bass', 'comp', 'arp2', 'pad', 'counter'].indexOf(k) < 0) P.push('voices: no part ' + k);
          else if (!cfg[k]) P.push('voices.' + k + ': the track has no ' + k);
          else cfg[k].voice = def.voices[k];
        }
      }
      for (k in def) {
        if (OVERRIDES.indexOf(k) >= 0) cfg[k] = copy(def[k]);
        else if (VARIANT_ONLY.indexOf(k) < 0) P.push(k + ': not a variant field');
      }
    }
    return cfg;
  }

  /** the problems with full track cfg (empty: it plays as written) */
  function trackProblems(cfg) {
    var P = [], k, i;
    if (!cfg || typeof cfg !== 'object') return ['the track is not an object'];
    for (k in cfg) if (k !== '_c' && TRACK_FIELDS.indexOf(k) < 0) P.push('unknown field ' + k);
    if (!(fin(cfg.bpm) && cfg.bpm > 0)) P.push('bpm must be a number > 0');
    if (!(fin(cfg.bpb) && cfg.bpb > 0)) P.push('bpb must be a number > 0');
    if (!(fin(cfg.swing) && cfg.swing >= 0 && cfg.swing < 1)) P.push('swing must be 0..1');
    ['rev', 'leadVol', 'lead2Vol'].forEach(function (f) { if (cfg[f] != null && !(fin(cfg[f]) && cfg[f] >= 0)) P.push(f + ' must be a number ≥ 0'); });
    if (cfg.delay != null && !(cfg.delay && fin(cfg.delay.beats) && cfg.delay.beats > 0 && fin(cfg.delay.fb) && fin(cfg.delay.mix))) P.push('delay must be { beats > 0, fb, mix }');
    var sp = cfg.sp;
    if (!(fin(sp) && sp > 0 && sp % 1 === 0)) P.push('sp must be a whole number > 0');
    function bars(list, what) {
      if (!Array.isArray(list) || !list.length) { P.push(what + ' must be a non-empty list of bars'); return; }
      for (var b = 0; b < list.length; b++) {
        if (typeof list[b] !== 'string') { P.push(what + ' bar ' + (b + 1) + ' is not a string'); continue; }
        var toks = list[b].split(/\s+/), n = 0;
        for (var j = 0; j < toks.length; j++) {
          var sd = toks[j].split(':'), d = sd.length > 1 ? +sd[1] : 1;
          if (sd.length > 2 || !(d >= 1 && d % 1 === 0)) { P.push(what + ' bar ' + (b + 1) + ': bad length in ' + toks[j]); continue; }
          if (sd[0] !== '-' && parseNote(sd[0]) == null) P.push(what + ' bar ' + (b + 1) + ': bad note ' + toks[j]);
          n += d;
        }
        if (n !== sp) P.push(what + ' bar ' + (b + 1) + ' has ' + n + ' steps, not ' + sp);
      }
    }
    bars(cfg.melody, 'melody');
    if (typeof cfg.chords !== 'string' || !cfg.chords.trim()) P.push('chords must be a string');
    else {
      var cs = cfg.chords.split(/\s+/);
      for (i = 0; i < cs.length; i++) {
        var m = /^([A-G][#b]?)(.*)$/.exec(cs[i]);
        if (!m) P.push('chord ' + cs[i] + ': no root');
        else if (!Object.prototype.hasOwnProperty.call(CHORD_Q, m[2])) P.push('chord ' + cs[i] + ': quality ' + m[2] + ' is not one of \'\', m, 7, maj7, m7, dim, sus');
      }
    }
    function voice(v, what) { if (typeof v !== 'string' || !Object.prototype.hasOwnProperty.call(V, v)) P.push(what + ': no voice ' + v); }
    function pat(o, what, ok) {
      if (!o || typeof o.pat !== 'string' || !o.pat.trim()) { P.push(what + '.pat must be a string'); return; }
      var a = o.pat.split(/\s+/);
      for (var j = 0; j < a.length; j++) if (!ok(a[j])) P.push(what + '.pat: bad step ' + a[j]);
    }
    voice(cfg.lead, 'lead');
    if (cfg.lead2 != null) voice(cfg.lead2, 'lead2');
    if (cfg.bass) { voice(cfg.bass.voice, 'bass'); pat(cfg.bass, 'bass', function (x) { return /^[rtfo.]$/.test(x); }); }
    ['comp', 'arp2'].forEach(function (p) { if (cfg[p]) { voice(cfg[p].voice, p); pat(cfg[p], p, function (x) { return /^([1-9]|c|\.)$/.test(x); }); } });
    if (cfg.pad) voice(cfg.pad.voice, 'pad');
    if (cfg.counter) { voice(cfg.counter.voice, 'counter'); bars(cfg.counter.melody, 'counter'); }
    if (cfg.perc != null) {
      if (!Array.isArray(cfg.perc)) P.push('perc must be a list of { pat, vol }');
      else for (i = 0; i < cfg.perc.length; i++) pat(cfg.perc[i], 'perc[' + i + ']', function (x) { return x === '.' || Object.prototype.hasOwnProperty.call(PERC, x); });
    }
    if (cfg.layers != null) {
      if (typeof cfg.layers !== 'object') P.push('layers must be an object');
      else for (k in cfg.layers) {
        if (PARTS.indexOf(k) < 0) P.push('layers: no part ' + k);
        if (!(fin(cfg.layers[k]) && cfg.layers[k] >= 0 && cfg.layers[k] <= 9)) P.push('layers.' + k + ' must be 0..9');
      }
    }
    if (cfg.startLayer != null && !(fin(cfg.startLayer) && cfg.startLayer >= 0 && cfg.startLayer <= 9)) P.push('startLayer must be 0..9');
    if (cfg.transpose != null && !(fin(cfg.transpose) && cfg.transpose % 1 === 0)) P.push('transpose must be a whole number of semitones');
    if (cfg.from != null && !Object.prototype.hasOwnProperty.call(TRACKS, cfg.from)) P.push('from: no track ' + cfg.from);
    return P;
  }

  /** add track `name` → true (validated, compiled, stored: music(name) plays it), or false with a console.warn listing
   *  the problems; never throws. A shipped track's name is refused; adding the same name again replaces the track */
  function addTrack(name, def) {
    var P = [];
    try {
      if (typeof name !== 'string' || !name) P.push('the name must be a non-empty string');
      else if (SHIPPED_TRACKS.indexOf(name) >= 0) P.push('a shipped track is named ' + name);
      else if (!def || typeof def !== 'object' || Array.isArray(def)) P.push('the definition is not an object');
      if (!P.length) {
        var cfg = resolve(def, P);
        if (cfg) P = P.concat(trackProblems(cfg));
        if (!P.length) {
          cfg._c = compile(cfg);
          TRACKS[name] = cfg;
          return true;
        }
      }
    } catch (e) { P.push('error: ' + (e && e.message)); }
    warn('addTrack ' + name + ': ' + P.join('; '));
    return false;
  }
  /** the validator on stored track `name` → its problems (empty: fine) */
  function check(name) {
    try {
      if (!Object.prototype.hasOwnProperty.call(TRACKS, name)) return ['no track ' + name];
      return trackProblems(TRACKS[name]);
    } catch (e) { return ['error: ' + (e && e.message)]; }
  }

  /* ------------------------------------------------------ music: scheduling */
  function playStep(inst, s, t) {
    var cfg = inst.cfg, list = inst.c.ev[s], sd = inst.stepDur, D = inst.tg, Ly = cfg.layers;
    var accent = (s % 2 === 0) ? 1 : 0.86;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (Ly && Ly[e.p] > inst.level) continue;       // a layer above the current level stays silent
      var vel = accent * (0.94 + rnd() * 0.12), o;
      switch (e.k) {
        case 'L': V[cfg.lead](inst.lead, t, mtof(e.m), e.d * sd, vel * (cfg.leadVol || 1)); break;
        case 'L2': V[cfg.lead2](inst.lead, t, mtof(e.m), e.d * sd, vel * (cfg.lead2Vol || 0.5)); break;
        case 'S': if (inst.pass % 2 === 1) V.glock(inst.lead, t, mtof(e.m), e.d * sd, 0.3 * vel); break;
        case 'B': V[cfg.bass.voice](D, t, mtof(e.m), e.d * sd, vel * (cfg.bass.vol || 1)); break;
        case 'K': V[cfg.counter.voice](inst.lead, t, mtof(e.m), e.d * sd, vel * (cfg.counter.vol || 1)); break;
        case 'A': o = cfg[e.p]; V[o.voice](D, t, mtof(e.m), e.d * sd, vel * (o.vol || 1)); break;
        case 'C':
          o = cfg[e.p];
          for (var j = 0; j < e.ms.length; j++)
            V[o.voice](D, t + j * (o.strum || 0), mtof(e.ms[j]), e.d * sd, vel * (o.vol || 1));
          break;
        case 'P':
          for (var k = 0; k < e.ms.length; k++)
            V[cfg.pad.voice](D, t, mtof(e.ms[k]), e.d * sd, cfg.pad.vol || 1);
          break;
        case 'D': PERC[e.n](D, t, e.v * (0.92 + rnd() * 0.16)); break;
      }
    }
  }

  function tickMusic(far) {
    try {
      if (!ctx || !cur) return;
      var inst = cur, now = ctx.currentTime;
      if (inst.next < now - 0.4) inst.next = now + 0.05;   // recover after a stall
      var guard = 0;
      while (inst.next < now + (far || LOOKAHEAD) && guard++ < 64) {
        var t = inst.next + ((inst.step % 2) ? (inst.cfg.swing || 0) * inst.stepDur : 0);
        if (inst.step % inst.cfg.sp === 0) inst.level = level;   // a new layer level joins at the bar line
        if (!muted) playStep(inst, inst.step, t);
        inst.next += inst.stepDur;
        if (++inst.step >= inst.c.total) { inst.step = 0; inst.pass++; }
      }
    } catch (e) { /* never throw out of the timer */ }
  }

  function startTrack(name) {
    var cfg = TRACKS[name];
    if (!cfg) return null;
    if (!cfg._c) cfg._c = compile(cfg);
    if (!levelSet) level = cfg.startLayer == null ? 9 : cfg.startLayer;
    levelSet = false;
    var now = ctx.currentTime;
    var tg = ctx.createGain();
    tg.gain.setValueAtTime(0, now);
    tg.gain.linearRampToValueAtTime(1, now + FADE);
    tg.connect(musicBus);
    var send = ctx.createGain();
    send.gain.value = cfg.rev == null ? 0.2 : cfg.rev;
    tg.connect(send); send.connect(mRevIn);
    var lead = ctx.createGain();
    lead.connect(tg);
    var nodes = [tg, send, lead];
    if (cfg.delay) {
      var dl = ctx.createDelay(3), fb = ctx.createGain(), wet = ctx.createGain(), lp = ctx.createBiquadFilter();
      dl.delayTime.value = cfg.delay.beats * 60 / cfg.bpm;
      fb.gain.value = cfg.delay.fb;
      wet.gain.value = cfg.delay.mix;
      lp.type = 'lowpass'; lp.frequency.value = 2400;
      lead.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl);
      lp.connect(wet); wet.connect(tg);
      nodes.push(dl, fb, wet, lp);
    }
    return {
      name: name, cfg: cfg, c: cfg._c, tg: tg, lead: lead, nodes: nodes,
      step: 0, pass: 0, next: now + 0.08, level: level,
      stepDur: 60 / cfg.bpm * cfg.bpb / cfg.sp
    };
  }

  function retire(inst) {
    if (!inst) return;
    try {
      var now = ctx.currentTime, g = inst.tg.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0, now + FADE);
    } catch (e) { /* ignore */ }
    setTimeout(function () {
      for (var i = 0; i < inst.nodes.length; i++) { try { inst.nodes[i].disconnect(); } catch (e) { /* ignore */ } }
    }, (FADE + 4.5) * 1000);
  }

  function switchTo(track) {
    var old = cur;
    cur = null;
    retire(old);
    if (track) cur = startTrack(track);
  }

  // the music layer level: layer(n) sets it (an integer 0-9; the running track takes it at its next bar), layer() reads it
  function layer(n) {
    try {
      if (n === undefined) return level;
      n = Math.round(+n);
      if (n !== n) return level;
      level = clamp(n, 0, 9);
      levelSet = true;
    } catch (e) { /* never throw */ }
    return level;
  }

  function music(track) {
    try {
      if (track === undefined) track = null;
      if (track !== null && !TRACKS[track]) return;
      if (track === wanted) return;
      wanted = track;
      if (!ctx) return;                // will start on init()
      switchTo(track);
    } catch (e) { /* never throw */ }
  }


  /** S-081: schedule the running track s seconds on, now (tickMusic catches up with the clock by itself afterwards) */
  function ahead(s) { if (s > 0) tickMusic(Math.min(+s, 6)); }

  /* -------------------------------------------------------- lifecycle / API */
  var lastTick = 0;
  function tickAll() {
    try {
      tickMusic();
      if (!ctx) return;
      var now = ctx.currentTime, dt = lastTick ? Math.min(0.2, Math.max(0, now - lastTick)) : 0;
      lastTick = now;
      tickAmb(dt);
      tickHeart();
    } catch (e) { /* never throw out of the timer */ }
  }

  /** the 40 Hz scheduler: runs while the context may make sound (paused while muted) */
  function startTimer() { if (!timer) timer = setInterval(tickAll, TICK_MS); }
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function tryResume() {
    try {
      if (ctx && !muted && ctx.state !== 'running' && !(typeof document !== 'undefined' && document.hidden)) {
        var p = ctx.resume();
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) { /* ignore */ }
  }

  function onVisibility() {
    try {
      if (!ctx) return;
      if (document.hidden) {
        if (ctx.state === 'running') { var p = ctx.suspend(); if (p && p.catch) p.catch(function () {}); }
      } else {
        tryResume();
      }
    } catch (e) { /* ignore */ }
  }

  var GESTURES = ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'click'];
  function onGesture() {
    init();
    if (ctx && ctx.state === 'running') unhookGestures();
  }
  function hookGestures() {
    if (gestureHooked || typeof root.addEventListener !== 'function') return;
    gestureHooked = true;
    for (var i = 0; i < GESTURES.length; i++) { try { root.addEventListener(GESTURES[i], onGesture, true); } catch (e) { /* ignore */ } }
  }
  function unhookGestures() {
    if (!gestureHooked) return;
    gestureHooked = false;
    for (var i = 0; i < GESTURES.length; i++) { try { root.removeEventListener(GESTURES[i], onGesture, true); } catch (e) { /* ignore */ } }
  }

  function init() {
    try {
      if (!ctx) {
        if (!build()) { ctx = null; return false; }
        if (!muted) startTimer();
        if (!visHooked && typeof document !== 'undefined' && document.addEventListener) {
          visHooked = true;
          document.addEventListener('visibilitychange', onVisibility);
        }
        if (wanted && !cur) switchTo(wanted);
        if (bedId && !bed) bed = startBed(bedId);
      }
      if (ctx.state !== 'running' && !muted) {      // muted: the context stays suspended until setMuted(false)
        var p = ctx.resume();
        if (p && p.catch) p.catch(function () {});
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  // muted: the master fades out (30 ms), then the context is suspended and the scheduler paused (no audio-thread or
  // timer work at all); unmuted: resumed (never while the page is hidden) and the master fades back in
  var muteT = null;
  function setMuted(m) {
    muted = !!m;
    try { if (root.localStorage) root.localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* ignore */ }
    try { if (ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.03); } catch (e) { /* ignore */ }
    try {
      if (muteT) { clearTimeout(muteT); muteT = null; }
      if (ctx && !offline) {
        if (muted) {
          muteT = setTimeout(function () {
            muteT = null;
            try {
              if (!muted || !ctx) return;
              stopTimer();
              if (ctx.state === 'running') { var p = ctx.suspend(); if (p && p.catch) p.catch(function () {}); }
            } catch (e) { /* ignore */ }
          }, 200);
        } else {
          startTimer();
          tryResume();
        }
      }
    } catch (e) { /* ignore */ }
    return muted;
  }
  function setMusicVolume(v) {
    musicVol = clamp01(v);
    try { if (ctx) { musicBus.gain.setTargetAtTime(musicVol * volK.music, ctx.currentTime, 0.05); sendLevels(ctx.currentTime, 0.05); } } catch (e) { /* ignore */ }
  }
  function setSfxVolume(v) {
    sfxVol = clamp01(v);
    try { if (ctx) { sfxBus.gain.setTargetAtTime(sfxVol * volK.sfx, ctx.currentTime, 0.05); sendLevels(ctx.currentTime, 0.05); } } catch (e) { /* ignore */ }
  }
  function info() {
    var lv = 0;
    try { if (ctx) { var now = ctx.currentTime; for (var i = 0; i < liveAll.length; i++) if (liveAll[i] > now) lv++; } } catch (e) { /* ignore */ }
    return {
      state: ctx ? ctx.state : 'none', now: ctx ? ctx.currentTime : null, listener: { x: +lis.x.toFixed(3), y: +lis.y.toFixed(3), z: +lis.z.toFixed(3), yaw: +lis.yaw.toFixed(4), set: lis.set },
      voices: lv, emitters: emitters.length, bed: bedId, night: night, dim: dimOn, echo: echoNow, duck: duckK, duckGain: duckG ? +duckG.gain.value.toFixed(3) : null,
      heart: hbK, heartBeat: { period: hbPer, lead: hbLead, last: hbLog.slice() }, layer: level, playingLayer: cur ? cur.level : null, volumes: { music: volK.music, sfx: volK.sfx, amb: volK.amb }, muted: muted, music: cur ? cur.name : (wanted || null), cfg: CFG
    };
  }

  var api = {
    init: init,
    sfx: sfx,
    play: play,
    music: music,
    layer: layer,
    listener: listener,
    place: function (x, y, z, ref, max) { try { return place(x, y, z, ref, max); } catch (e) { return null; } },
    emitter: emitter,
    ambience: ambience,
    heartbeat: heartbeat,
    duck: duck,
    ahead: ahead,
    echo: function (e) { try { return echo(e); } catch (x) { return null; } },
    claim: function (n) { try { claim([].concat(n)); } catch (e) { /* ignore */ } },
    defer: function (n) { try { defer([].concat(n)); } catch (e) { /* ignore */ } },
    config: config,
    setVolumes: setVolumes,
    setMuted: setMuted,
    toggleMute: function () { return setMuted(!muted); },
    setMusicVolume: setMusicVolume,
    setSfxVolume: setSfxVolume,
    render: function (w, o, R) { try { return render(w, o, R); } catch (e) { return Promise.resolve(null); } },
    info: info,
    addTrack: addTrack,
    addAmbience: addAmbience,
    check: check,
    track: function () { return cur ? cur.name : (wanted || null); },
    get tracks() { return Object.keys(TRACKS); },
    get beds() { return Object.keys(BEDS); },
    sfxNames: Object.keys(SFX),
    get current() { return cur ? cur.name : (wanted || null); },
    get ready() { return !!ctx && ctx.state === 'running'; },
    _tracks: TRACKS,
    _compile: compile
  };
  Object.defineProperty(api, 'muted', {
    get: function () { return muted; },
    set: function (v) { setMuted(v); },
    enumerable: true
  });
  root.G.audio = api;

  // Be helpful: unlock automatically on the first user gesture even if the engine forgets to call init().
  hookGestures();
})();
