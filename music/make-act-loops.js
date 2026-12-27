'use strict';

/* Two-minute looping piano act themes for Quest for Glory. */

const fs = require('fs');
const path = require('path');
const P = require('./piano-synth');

function renderTrack(spec) {
  const mix = P.createMix();
  const BEAT = 60 / spec.bpm;
  const BAR = BEAT * 4;
  const bars = Math.round(P.DUR / BAR);

  P.addPad(mix, P.midi(spec.drone), 0, P.GEN, spec.droneAmp, 0);
  P.addPad(mix, P.midi(spec.drone + 7), 0, P.GEN, spec.droneAmp * 0.45, -0.12);

  for (let bar = 0; bar < bars; bar++) {
    const t0 = bar * BAR;
    const chord = spec.chords[bar % spec.chords.length];
    const section = Math.floor(bar / Math.max(1, Math.floor(bars / 4)));

    P.addBass(mix, P.midi(chord[0] - 12), t0, BAR * 0.95, spec.bassAmp);
    chord.forEach((n, i) => {
      P.addPiano(mix, P.midi(n), t0, BAR * 0.92, spec.chordAmp, i === 0 ? -0.28 : i === 2 ? 0.28 : 0);
      P.addPad(mix, P.midi(n), t0, BAR + 0.1, spec.padAmp, i === 0 ? -0.3 : i === 2 ? 0.3 : 0);
    });

    const pattern = spec.pattern;
    for (let step = 0; step < pattern.length; step++) {
      const n = chord[pattern[step] % chord.length] + (pattern[step] >= 3 ? 12 : 0);
      P.addPiano(mix, P.midi(n), t0 + step * (BAR / pattern.length), spec.arpDur, spec.arpAmp * (step % 2 === 0 ? 1 : 0.84), step % 2 === 0 ? -0.2 : 0.22);
    }

    if (bar % spec.accentEvery === 0) {
      P.addPiano(mix, P.midi(chord[0]), t0, 1.4, spec.accentAmp, -0.08);
      P.addPiano(mix, P.midi(chord[2] + 12), t0 + 0.02, 1.6, spec.accentAmp * 0.7, 0.18);
    }

    const motif = spec.motifs[section % spec.motifs.length];
    motif.forEach(([beat, n, beats, amp]) => {
      P.addPiano(mix, P.midi(n), t0 + beat * BEAT, beats * BEAT + 0.1, amp, 0.05);
    });
  }

  const finished = P.finishLoop(mix);
  return P.writeWav(fs, path.join(__dirname, spec.file), finished.outL, finished.outR);
}

const tracks = [
  {
    file: 'act1-loop.wav',
    bpm: 84,
    drone: 40,
    droneAmp: 0.05,
    padAmp: 0.024,
    bassAmp: 0.62,
    chordAmp: 0.34,
    pattern: [0, 2, 1, 2],
    arpDur: 0.95,
    arpAmp: 0.4,
    accentEvery: 2,
    accentAmp: 0.42,
    chords: [
      [40, 43, 47], [36, 40, 43], [43, 47, 50], [38, 42, 45],
      [40, 43, 47], [45, 48, 52], [36, 40, 43], [47, 50, 54],
    ],
    motifs: [
      [[0, 64, 1, 0.7], [1, 67, 1, 0.66], [2, 71, 2, 0.74]],
      [[0, 67, 1, 0.68], [1, 71, 1, 0.7], [2, 72, 2, 0.72]],
      [[0, 71, 0.5, 0.68], [0.5, 67, 0.5, 0.62], [1, 64, 1, 0.68], [2, 62, 2, 0.72]],
      [[0, 64, 1, 0.68], [1, 62, 1, 0.64], [2, 59, 2, 0.74]],
    ],
  },
  {
    file: 'act2-loop.wav',
    bpm: 80,
    drone: 45,
    droneAmp: 0.038,
    padAmp: 0.022,
    bassAmp: 0.48,
    chordAmp: 0.28,
    pattern: [0, 1, 2, 4, 2, 1, 0, 2],
    arpDur: 1.25,
    arpAmp: 0.46,
    accentEvery: 4,
    accentAmp: 0.3,
    chords: [
      [45, 48, 52], [41, 45, 48], [48, 52, 55], [43, 47, 50],
      [45, 48, 52], [50, 53, 57], [41, 45, 48], [47, 50, 54],
    ],
    motifs: [
      [[0, 69, 1, 0.62], [1.5, 72, 0.5, 0.58], [2, 76, 2, 0.66]],
      [[0, 74, 1, 0.62], [1, 72, 1, 0.58], [2, 69, 2, 0.64]],
      [[0, 72, 0.5, 0.58], [0.5, 74, 0.5, 0.6], [1, 76, 1, 0.64], [2, 72, 2, 0.62]],
      [[0, 69, 1, 0.6], [1, 67, 1, 0.56], [2, 64, 2, 0.64]],
    ],
  },
  {
    file: 'act3-loop.wav',
    bpm: 60,
    drone: 36,
    droneAmp: 0.055,
    padAmp: 0.03,
    bassAmp: 0.66,
    chordAmp: 0.36,
    pattern: [0, 2, 1, 2],
    arpDur: 1.6,
    arpAmp: 0.34,
    accentEvery: 2,
    accentAmp: 0.4,
    chords: [
      [36, 39, 43], [32, 36, 39], [39, 43, 46], [34, 38, 41],
      [36, 39, 43], [41, 44, 48], [32, 36, 39], [43, 46, 50],
    ],
    motifs: [
      [[0, 60, 2, 0.62], [2, 63, 2, 0.66]],
      [[0, 67, 2, 0.64], [2, 63, 2, 0.62]],
      [[0, 65, 1, 0.6], [1, 63, 1, 0.58], [2, 60, 2, 0.66]],
      [[0, 58, 2, 0.6], [2, 60, 2, 0.68]],
    ],
  },
  {
    file: 'act4-loop.wav',
    bpm: 90,
    drone: 38,
    droneAmp: 0.048,
    padAmp: 0.024,
    bassAmp: 0.64,
    chordAmp: 0.36,
    pattern: [0, 2, 1, 2, 0, 2, 1, 2],
    arpDur: 0.85,
    arpAmp: 0.42,
    accentEvery: 1,
    accentAmp: 0.4,
    chords: [
      [38, 41, 45], [34, 38, 41], [41, 45, 48], [36, 40, 43],
      [38, 41, 45], [43, 46, 50], [34, 38, 41], [45, 49, 52],
    ],
    motifs: [
      [[0, 62, 0.5, 0.68], [0.5, 65, 0.5, 0.66], [1, 69, 1, 0.74], [2, 74, 2, 0.78]],
      [[0, 72, 1, 0.72], [1, 69, 1, 0.68], [2, 65, 2, 0.72]],
      [[0, 69, 0.5, 0.68], [0.5, 72, 0.5, 0.7], [1, 74, 1, 0.76], [2, 77, 2, 0.8]],
      [[0, 74, 1, 0.74], [1, 69, 1, 0.68], [2, 62, 2, 0.76]],
    ],
  },
];

tracks.forEach((spec) => {
  console.log(JSON.stringify(renderTrack(spec)));
});
