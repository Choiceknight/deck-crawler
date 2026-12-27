'use strict';

/* Shared piano-forward synthesis for the menu and act loops.
   Notes are additive piano tones: harmonic partials, soft hammer attack, no noise excitation. */

const SR = 44100;
const DUR = 120;
const FADE = 1.6;
const GEN = DUR + FADE;
const NGEN = Math.round(SR * GEN);
const NOUT = Math.round(SR * DUR);

function midi(n) {
  return 440 * Math.pow(2, (n - 69) / 12);
}

function createMix() {
  return {
    L: new Float64Array(NGEN),
    R: new Float64Array(NGEN),
  };
}

function panGains(pan) {
  const p = Math.max(-1, Math.min(1, pan));
  return [Math.cos((p + 1) * Math.PI / 4), Math.sin((p + 1) * Math.PI / 4)];
}

function addSample(mix, i, v, pan) {
  if (i < 0 || i >= NGEN) return;
  const g = panGains(pan);
  mix.L[i] += v * g[0];
  mix.R[i] += v * g[1];
}

function addPiano(mix, freq, startSec, durSec, amp, pan) {
  const start = Math.floor(startSec * SR);
  const len = Math.floor(Math.max(0.18, durSec) * SR);
  const twoPi = Math.PI * 2;
  const attack = 0.012;
  const release = Math.min(0.28, durSec * 0.35);
  const brightness = Math.max(0.35, Math.min(1, 420 / freq));
  const partials = freq < 180 ? 7 : freq < 500 ? 6 : 5;
  const stretch = 0.00035;
  for (let i = 0; i < len; i++) {
    const idx = start + i;
    if (idx < 0 || idx >= NGEN) continue;
    const t = i / SR;
    let env;
    if (t < attack) env = t / attack;
    else env = Math.exp(-(t - attack) * (1.15 + freq / 900));
    if (t > durSec - release) env *= Math.max(0, (durSec - t) / release);
    let s = 0;
    for (let n = 1; n <= partials; n++) {
      const fn = freq * n * (1 + stretch * n * n);
      const pAmp = (1 / Math.pow(n, 1.35)) * Math.pow(brightness, n - 1);
      const pEnv = Math.exp(-(t - Math.min(t, attack)) * (0.55 * n));
      s += pAmp * pEnv * Math.sin(twoPi * fn * (startSec + t));
      s += 0.42 * pAmp * pEnv * Math.sin(twoPi * fn * 1.0018 * (startSec + t) + 0.4);
    }
    addSample(mix, idx, s * env * amp * 0.22, pan);
  }
}

function addPad(mix, freq, startSec, durSec, amp, pan) {
  const start = Math.floor(startSec * SR);
  const len = Math.floor(durSec * SR);
  const twoPi = Math.PI * 2;
  const attack = 0.35;
  const release = 0.45;
  for (let i = 0; i < len; i++) {
    const idx = start + i;
    if (idx < 0 || idx >= NGEN) continue;
    const t = i / SR;
    let env = 1;
    if (t < attack) env = t / attack;
    else if (t > durSec - release) env = Math.max(0, (durSec - t) / release);
    const tt = startSec + t;
    const s = 0.62 * Math.sin(twoPi * freq * tt)
      + 0.24 * Math.sin(twoPi * freq * 1.003 * tt)
      + 0.14 * Math.sin(twoPi * freq * 2 * tt);
    addSample(mix, idx, s * env * amp, pan);
  }
}

function addBass(mix, freq, startSec, durSec, amp) {
  addPiano(mix, freq, startSec, durSec, amp, 0);
}

function finishLoop(mix) {
  let zL = 0, zR = 0;
  for (let i = 0; i < NGEN; i++) {
    zL += 0.18 * (mix.L[i] - zL);
    zR += 0.18 * (mix.R[i] - zR);
    mix.L[i] = zL;
    mix.R[i] = zR;
  }

  const fadeN = Math.round(FADE * SR);
  const outL = new Float64Array(NOUT);
  const outR = new Float64Array(NOUT);
  for (let i = 0; i < NOUT; i++) {
    if (i < fadeN) {
      const w = i / fadeN;
      const a = Math.sin(w * Math.PI / 2);
      const b = Math.cos(w * Math.PI / 2);
      outL[i] = mix.L[i] * a + mix.L[NOUT + i] * b;
      outR[i] = mix.R[i] * a + mix.R[NOUT + i] * b;
    } else {
      outL[i] = mix.L[i];
      outR[i] = mix.R[i];
    }
  }
  return { outL, outR };
}

function writeWav(fs, file, outL, outR) {
  let peak = 0.0001;
  let sumSq = 0;
  for (let i = 0; i < NOUT; i++) {
    peak = Math.max(peak, Math.abs(outL[i]), Math.abs(outR[i]));
    sumSq += outL[i] * outL[i] + outR[i] * outR[i];
  }
  const gain = 0.72 / peak;
  const rms = Math.sqrt(sumSq / (NOUT * 2)) * gain;
  const loopJump = Math.max(Math.abs(outL[0] - outL[NOUT - 1]), Math.abs(outR[0] - outR[NOUT - 1])) * gain;
  const dataSize = NOUT * 4;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < NOUT; i++) {
    const sl = Math.max(-1, Math.min(1, outL[i] * gain));
    const sr = Math.max(-1, Math.min(1, outR[i] * gain));
    buf.writeInt16LE(sl < 0 ? sl * 0x8000 : sl * 0x7fff, 44 + i * 4);
    buf.writeInt16LE(sr < 0 ? sr * 0x8000 : sr * 0x7fff, 46 + i * 4);
  }
  fs.writeFileSync(file, buf);
  return { file, bytes: buf.length, seconds: DUR, peak: +peak.toFixed(3), rms: +rms.toFixed(3), loopJump: +loopJump.toFixed(5) };
}

module.exports = {
  SR, DUR, FADE, GEN, NGEN, NOUT,
  midi, createMix, addPiano, addPad, addBass, finishLoop, writeWav,
};
