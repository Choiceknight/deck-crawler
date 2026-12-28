'use strict';

/* Procedural sound effects. No audio files: Web Audio oscillators and noise.
   Each cue uses its own pitch, texture, and length so actions stay easy to tell apart. */
var SFX = (function () {
  var ctx = null, master = null, muted = false, sfxVolume = 1, musicVolume = 1;
  try { muted = localStorage.getItem('qfg-mute') === '1'; } catch (e) {}
  function clampVol(v, fallback) {
    var n = parseFloat(v);
    return isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
  }
  var legacyVol = 1;
  try { legacyVol = clampVol(localStorage.getItem('qfg-volume'), 1); } catch (e) {}
  try { sfxVolume = clampVol(localStorage.getItem('qfg-sfx-volume'), legacyVol); } catch (e) { sfxVolume = legacyVol; }
  try { musicVolume = clampVol(localStorage.getItem('qfg-music-volume'), legacyVol); } catch (e) { musicVolume = legacyVol; }

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = outputGain();
    master.connect(ctx.destination);
    return ctx;
  }

  function unlock() {
    var c = ensure();
    if (!c) return;
    if (c.state === 'suspended') c.resume();
  }

  function env(t0, dur, peak, attack) {
    var g = ctx.createGain();
    var a = attack == null ? 0.008 : attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    g.connect(master);
    return g;
  }

  function tone(freq, dur, type, peak, slide, delay, attack) {
    if (!ensure() || muted || sfxVolume <= 0) return;
    var t0 = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
    o.connect(env(t0, dur, peak || 0.4, attack));
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  }

  function noise(dur, peak, filterType, freq, delay, q, sweepTo) {
    if (!ensure() || muted || sfxVolume <= 0) return;
    var t0 = ctx.currentTime + (delay || 0);
    var n = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, n, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = filterType || 'bandpass';
    f.frequency.setValueAtTime(freq || 1800, t0);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t0 + dur);
    f.Q.value = q || 0.8;
    src.connect(f);
    f.connect(env(t0, dur, peak || 0.3, 0.004));
    src.start(t0);
  }

  function metal(freqs, dur, peak, delay) {
    freqs.forEach(function (f, i) {
      tone(f, dur * (1 - i * 0.08), 'sine', peak * (1 - i * 0.18), f * 0.92, delay || 0, 0.003);
    });
  }

  var last = {};
  function play(name) {
    if (muted || sfxVolume <= 0) return;
    unlock();
    var nowMs = Date.now();
    if (last[name] && nowMs - last[name] < 40) return;
    last[name] = nowMs;
    switch (name) {
      case 'draw':
        noise(0.11, 0.42, 'bandpass', 4200, 0, 1.4, 1400);
        noise(0.05, 0.22, 'highpass', 2800, 0.03, 0.7);
        break;
      case 'play':
        tone(92, 0.14, 'sine', 0.55, 48, 0, 0.004);
        noise(0.05, 0.28, 'lowpass', 900, 0, 0.6);
        tone(240, 0.04, 'triangle', 0.16, 160, 0.01);
        break;
      case 'equip':
        noise(0.04, 0.22, 'highpass', 2200, 0, 0.7);
        metal([980, 1470, 2210], 0.28, 0.22, 0.01);
        break;
      case 'attack':
        noise(0.16, 0.4, 'bandpass', 700, 0, 1.1, 2400);
        noise(0.08, 0.22, 'highpass', 1800, 0.08, 0.8);
        break;
      case 'block':
        noise(0.05, 0.3, 'bandpass', 500, 0, 1.2);
        metal([310, 465, 740, 1180], 0.34, 0.26, 0.01);
        break;
      case 'hit':
        tone(78, 0.18, 'sine', 0.7, 42, 0, 0.003);
        noise(0.09, 0.45, 'lowpass', 420, 0, 0.5);
        tone(160, 0.07, 'triangle', 0.22, 90, 0.01);
        break;
      case 'heal':
        tone(523, 0.22, 'sine', 0.28, 0, 0, 0.03);
        tone(659, 0.24, 'sine', 0.24, 0, 0.08, 0.03);
        tone(784, 0.3, 'sine', 0.22, 0, 0.16, 0.04);
        break;
      case 'destroy':
        noise(0.2, 0.5, 'bandpass', 1800, 0, 0.6, 180);
        tone(210, 0.22, 'sawtooth', 0.18, 55, 0.02);
        noise(0.08, 0.28, 'highpass', 2400, 0.04, 0.7);
        break;
      case 'evolve':
        tone(392, 0.16, 'triangle', 0.28, 0, 0, 0.02);
        tone(523, 0.18, 'triangle', 0.26, 0, 0.1, 0.02);
        tone(659, 0.2, 'triangle', 0.24, 0, 0.2, 0.02);
        tone(784, 0.34, 'sine', 0.28, 1046, 0.3, 0.03);
        noise(0.28, 0.12, 'highpass', 3000, 0.28, 0.6);
        break;
      case 'pass':
        tone(180, 0.07, 'triangle', 0.28, 140, 0, 0.003);
        noise(0.04, 0.16, 'lowpass', 700, 0, 0.5);
        break;
      case 'memory':
        tone(1320, 0.09, 'sine', 0.22, 1760, 0, 0.004);
        tone(1760, 0.12, 'sine', 0.16, 0, 0.05, 0.004);
        break;
      case 'shuffle':
        for (var i = 0; i < 7; i++) noise(0.035, 0.28, 'bandpass', 1600 + i * 180, i * 0.028, 1.3);
        break;
      case 'click':
        tone(1180, 0.028, 'square', 0.08, 900, 0, 0.002);
        break;
      case 'reward':
        metal([880, 1320], 0.16, 0.22, 0);
        metal([1174, 1760], 0.22, 0.2, 0.09);
        break;
      case 'upgrade':
        noise(0.05, 0.32, 'bandpass', 900, 0, 1.4);
        metal([220, 440, 880], 0.3, 0.24, 0.01);
        tone(660, 0.18, 'triangle', 0.16, 990, 0.12);
        break;
      case 'win':
        tone(523, 0.16, 'triangle', 0.28, 0, 0, 0.02);
        tone(659, 0.16, 'triangle', 0.26, 0, 0.14, 0.02);
        tone(784, 0.18, 'triangle', 0.26, 0, 0.28, 0.02);
        tone(1046, 0.4, 'sine', 0.3, 0, 0.44, 0.03);
        break;
      case 'lose':
        tone(330, 0.22, 'triangle', 0.26, 294, 0, 0.02);
        tone(247, 0.26, 'triangle', 0.24, 220, 0.18, 0.02);
        tone(165, 0.42, 'sine', 0.28, 98, 0.38, 0.03);
        break;
      case 'react':
        noise(0.18, 0.22, 'bandpass', 900, 0, 1.6, 3200);
        tone(740, 0.16, 'sine', 0.2, 1180, 0.02, 0.02);
        tone(1180, 0.2, 'sine', 0.14, 1560, 0.08, 0.02);
        break;
      default:
        tone(400, 0.06, 'sine', 0.12);
    }
  }

  function outputGain() {
    return muted || sfxVolume <= 0 ? 0 : 0.28 * sfxVolume;
  }

  function setMuted(v) {
    muted = !!v;
    try { localStorage.setItem('qfg-mute', muted ? '1' : '0'); } catch (e) {}
    if (master) master.gain.value = outputGain();
  }

  function setSfxVolume(v) {
    sfxVolume = Math.max(0, Math.min(1, Number(v) || 0));
    try { localStorage.setItem('qfg-sfx-volume', String(sfxVolume)); } catch (e) {}
    if (sfxVolume > 0 && muted) setMuted(false);
    else if (master) master.gain.value = outputGain();
  }

  function setMusicVolume(v) {
    musicVolume = Math.max(0, Math.min(1, Number(v) || 0));
    try { localStorage.setItem('qfg-music-volume', String(musicVolume)); } catch (e) {}
    if (musicVolume > 0 && muted) setMuted(false);
  }

  function setVolume(v) {
    setSfxVolume(v);
    setMusicVolume(v);
  }

  document.addEventListener('pointerdown', unlock, { once: false });
  document.addEventListener('keydown', unlock, { once: false });

  return {
    play: play,
    unlock: unlock,
    muted: function () { return muted; },
    volume: function () { return sfxVolume; },
    sfxVolume: function () { return sfxVolume; },
    musicVolume: function () { return musicVolume; },
    setVolume: setVolume,
    setSfxVolume: setSfxVolume,
    setMusicVolume: setMusicVolume,
    setMuted: setMuted,
    toggle: function () { setMuted(!muted); return muted; },
  };
})();
