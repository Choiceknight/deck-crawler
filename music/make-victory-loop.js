'use strict';

/* Two-minute looping epic piano victory theme for Quest for Glory. */

const fs = require('fs');
const path = require('path');
const P = require('./piano-synth');

const mix = P.createMix();
const BPM = 84;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;

const D2 = 38, A2 = 45, B2 = 47, D3 = 50, E3 = 52, Fs3 = 54, G3 = 55, A3 = 57, B3 = 59;
const Cs4 = 61, D4 = 62, E4 = 64, Fs4 = 66, G4 = 67, A4 = 69, B4 = 71;
const Cs5 = 73, D5 = 74, E5 = 76, Fs5 = 78, G5 = 79, A5 = 81, D6 = 86;

const chords = [
  // Fanfare
  [D3, Fs3, A3], [A2, Cs4, E3], [B2, D3, Fs3], [G3, B3, D4],
  [D3, Fs3, A3], [G3, B3, D4], [A2, Cs4, E3], [D3, Fs3, A3],
  // Rising march
  [D3, Fs3, A3], [B2, D3, Fs3], [G3, B3, D4], [A2, Cs4, E3],
  [D3, Fs3, A3], [E3, G3, B3], [G3, B3, D4], [A2, Cs4, E3],
  // Broad anthem
  [G3, B3, D4], [D3, Fs3, A3], [E3, G3, B3], [A2, Cs4, E3],
  [B2, D3, Fs3], [G3, B3, D4], [A2, Cs4, E3], [D3, Fs3, A3],
  // Climax
  [D3, Fs3, A3], [G3, B3, D4], [B2, D3, Fs3], [A2, Cs4, E3],
  [G3, B3, D4], [D3, Fs3, A3], [A2, Cs4, E3], [D3, Fs3, A3],
  // Return and resolve for the loop
  [D3, Fs3, A3], [A2, Cs4, E3], [B2, D3, Fs3], [G3, B3, D4],
  [D3, Fs3, A3], [G3, B3, D4], [A2, Cs4, E3], [D3, Fs3, A3],
  [D3, Fs3, A3], [G3, B3, D4],
];

P.addPad(mix, P.midi(D2), 0, P.GEN, 0.04, 0);
P.addPad(mix, P.midi(A2), 0, P.GEN, 0.02, -0.12);

for (let bar = 0; bar < 42; bar++) {
  const t0 = bar * BAR;
  const chord = chords[bar];
  const section = bar < 8 ? 'fanfare' : bar < 16 ? 'march' : bar < 24 ? 'anthem' : bar < 32 ? 'climax' : 'return';
  const lift = section === 'climax' ? 1.12 : section === 'fanfare' ? 1.04 : 1;

  P.addBass(mix, P.midi(chord[0] - 12), t0, BAR * 0.48, 0.62 * lift);
  P.addBass(mix, P.midi(chord[0] - 12), t0 + BEAT * 2, BAR * 0.46, 0.5 * lift);
  P.addPiano(mix, P.midi(chord[0]), t0, BAR * 0.9, 0.42 * lift, -0.28);
  P.addPiano(mix, P.midi(chord[1]), t0, BAR * 0.9, 0.38 * lift, 0);
  P.addPiano(mix, P.midi(chord[2]), t0, BAR * 0.9, 0.4 * lift, 0.28);
  chord.forEach((n, i) => {
    P.addPad(mix, P.midi(n), t0, BAR + 0.1, 0.022, i === 0 ? -0.25 : i === 2 ? 0.25 : 0);
  });

  const pattern = section === 'climax'
    ? [0, 1, 2, 1, 0, 1, 2, 1]
    : [0, 2, 1, 2, 0, 2, 1, 2];
  for (let step = 0; step < 8; step++) {
    const n = chord[pattern[step]] + (step >= 4 ? 12 : 0);
    P.addPiano(mix, P.midi(n), t0 + step * (BEAT / 2), 0.95, (section === 'fanfare' ? 0.4 : 0.48) * lift * (step % 2 === 0 ? 1 : 0.84), step % 2 === 0 ? -0.18 : 0.2);
  }

  if (bar % 2 === 0) {
    P.addPiano(mix, P.midi(chord[0] + 12), t0, 1.5, 0.36 * lift, -0.1);
    P.addPiano(mix, P.midi(chord[2] + 24), t0 + 0.03, 1.7, 0.26 * lift, 0.22);
  }
}

function phrase(notes) {
  notes.forEach(([bar, beat, n, beats, amp]) => {
    P.addPiano(mix, P.midi(n), bar * BAR + beat * BEAT, beats * BEAT + 0.1, amp, 0.05);
    if (amp >= 0.78) P.addPiano(mix, P.midi(n - 12), bar * BAR + beat * BEAT, beats * BEAT + 0.08, amp * 0.38, -0.08);
  });
}

phrase([
  [0, 0, D4, 0.5, 0.78], [0, 0.5, Fs4, 0.5, 0.8], [0, 1, A4, 0.5, 0.82], [0, 1.5, D5, 1.5, 0.88], [0, 3, A4, 1, 0.8],
  [1, 0, A4, 0.5, 0.8], [1, 0.5, Cs5, 0.5, 0.82], [1, 1, E5, 1, 0.86], [1, 2, D5, 2, 0.84],
  [2, 0, B4, 1, 0.8], [2, 1, D5, 1, 0.84], [2, 2, Fs5, 2, 0.88],
  [3, 0, G5, 1, 0.86], [3, 1, Fs5, 1, 0.82], [3, 2, D5, 2, 0.84],
  [4, 0, D5, 0.5, 0.84], [4, 0.5, E5, 0.5, 0.82], [4, 1, Fs5, 1, 0.88], [4, 2, A5, 2, 0.92],
  [5, 0, G5, 1, 0.86], [5, 1, Fs5, 1, 0.82], [5, 2, D5, 2, 0.84],
  [6, 0, E5, 1, 0.84], [6, 1, Cs5, 1, 0.82], [6, 2, A4, 2, 0.8],
  [7, 0, D5, 1, 0.86], [7, 1, A4, 1, 0.8], [7, 2, D5, 2, 0.9],
]);

phrase([
  [8, 0, Fs5, 1, 0.86], [8, 1, A5, 1, 0.9], [8, 2, D5, 2, 0.84],
  [9, 0, B4, 1, 0.8], [9, 1, D5, 1, 0.84], [9, 2, Fs5, 2, 0.88],
  [10, 0, G5, 1, 0.86], [10, 1, D5, 1, 0.82], [10, 2, B4, 2, 0.8],
  [11, 0, A4, 1, 0.8], [11, 1, Cs5, 1, 0.84], [11, 2, E5, 2, 0.86],
  [12, 0, D5, 0.5, 0.84], [12, 0.5, Fs5, 0.5, 0.86], [12, 1, A5, 1, 0.9], [12, 2, Fs5, 2, 0.86],
  [13, 0, E5, 1, 0.84], [13, 1, G5, 1, 0.86], [13, 2, B4, 2, 0.8],
  [14, 0, D5, 1, 0.84], [14, 1, B4, 1, 0.8], [14, 2, G4, 2, 0.78],
  [15, 0, A4, 1, 0.8], [15, 1, Cs5, 1, 0.84], [15, 2, D5, 2, 0.9],
]);

phrase([
  [16, 0, B4, 1, 0.8], [16, 1, D5, 1, 0.84], [16, 2, G5, 2, 0.88],
  [17, 0, Fs5, 1, 0.86], [17, 1, A5, 1, 0.9], [17, 2, D5, 2, 0.84],
  [18, 0, E5, 1, 0.84], [18, 1, G5, 1, 0.86], [18, 2, B4, 2, 0.8],
  [19, 0, Cs5, 1, 0.84], [19, 1, E5, 1, 0.86], [19, 2, A5, 2, 0.9],
  [20, 0, Fs5, 1, 0.86], [20, 1, D5, 1, 0.82], [20, 2, B4, 2, 0.8],
  [21, 0, D5, 1, 0.84], [21, 1, G5, 1, 0.88], [21, 2, B4, 2, 0.8],
  [22, 0, E5, 1, 0.84], [22, 1, Cs5, 1, 0.82], [22, 2, A4, 2, 0.8],
  [23, 0, D5, 1, 0.86], [23, 1, Fs5, 1, 0.88], [23, 2, D6, 2, 0.92],
]);

phrase([
  [24, 0, D5, 0.5, 0.86], [24, 0.5, Fs5, 0.5, 0.88], [24, 1, A5, 1, 0.92], [24, 2, D6, 2, 0.96],
  [25, 0, G5, 1, 0.88], [25, 1, A5, 1, 0.9], [25, 2, D6, 2, 0.94],
  [26, 0, B4, 1, 0.82], [26, 1, D5, 1, 0.86], [26, 2, Fs5, 2, 0.9],
  [27, 0, E5, 1, 0.86], [27, 1, Cs5, 1, 0.84], [27, 2, A5, 2, 0.92],
  [28, 0, G5, 1, 0.88], [28, 1, B4 + 12, 1, 0.86], [28, 2, D6, 2, 0.94],
  [29, 0, A5, 1, 0.9], [29, 1, Fs5, 1, 0.86], [29, 2, D5, 2, 0.84],
  [30, 0, E5, 1, 0.86], [30, 1, Cs5, 1, 0.84], [30, 2, A4, 2, 0.8],
  [31, 0, D5, 1, 0.88], [31, 1, A5, 1, 0.92], [31, 2, D6, 2, 0.96],
]);

phrase([
  [32, 0, D5, 0.5, 0.84], [32, 0.5, Fs5, 0.5, 0.86], [32, 1, A5, 1, 0.9], [32, 2, D5, 2, 0.86],
  [33, 0, A4, 1, 0.8], [33, 1, Cs5, 1, 0.84], [33, 2, E5, 2, 0.86],
  [34, 0, B4, 1, 0.8], [34, 1, D5, 1, 0.84], [34, 2, Fs5, 2, 0.88],
  [35, 0, G5, 1, 0.86], [35, 1, Fs5, 1, 0.82], [35, 2, D5, 2, 0.84],
  [36, 0, D5, 1, 0.86], [36, 1, A5, 1, 0.9], [36, 2, Fs5, 2, 0.86],
  [37, 0, G5, 1, 0.86], [37, 1, D5, 1, 0.82], [37, 2, B4, 2, 0.8],
  [38, 0, E5, 1, 0.84], [38, 1, Cs5, 1, 0.82], [38, 2, A4, 2, 0.8],
  [39, 0, D5, 1, 0.88], [39, 1, Fs5, 1, 0.86], [39, 2, D5, 2, 0.9],
  [40, 0, A4, 1, 0.8], [40, 1, D5, 1, 0.84], [40, 2, Fs5, 2, 0.86],
  [41, 0, E5, 1, 0.82], [41, 1, Cs5, 1, 0.8], [41, 2, D5, 2, 0.9],
]);

const finished = P.finishLoop(mix);
const out = path.join(__dirname, 'victory-loop.wav');
console.log(JSON.stringify(P.writeWav(fs, out, finished.outL, finished.outR)));
