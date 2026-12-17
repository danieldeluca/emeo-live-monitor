import { describe, expect, it } from 'vitest';
import { PITCH_CLASS_COLOR_VARS, pitchClass, pitchColorVar } from './pitchColor';

describe('pitchClass', () => {
  it('folds every octave onto the same pitch class', () => {
    // C1 through C9. If the implementation indexed by MIDI note instead of
    // `note % 12`, these would spread across nine different classes.
    expect([24, 36, 48, 60, 72, 84, 96, 108, 120].map(pitchClass)).toEqual(
      [0, 0, 0, 0, 0, 0, 0, 0, 0],
    );
  });

  it('numbers the chromatic scale from C upward', () => {
    const scale = [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71];
    expect(scale.map(pitchClass)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });
});

describe('pitchColorVar', () => {
  it('gives the same octave-independent token to every C', () => {
    // The whole point of colouring by pitch class: C4 and C5 must match.
    expect(pitchColorVar(72)).toBe(pitchColorVar(60));
  });

  it('gives different tokens to adjacent semitones', () => {
    expect(pitchColorVar(61)).not.toBe(pitchColorVar(60));
  });

  it('assigns a distinct token to each of the twelve pitch classes', () => {
    const vars = new Set(Array.from({ length: 12 }, (_, i) => pitchColorVar(60 + i)));
    expect(vars.size).toBe(12);
  });

  it('resolves every MIDI note in range to a palette token', () => {
    // Guards the indexing: anything outside the 12 documented vars means the
    // modulo or the palette length is wrong.
    for (let note = 0; note <= 127; note++) {
      expect(PITCH_CLASS_COLOR_VARS).toContain(pitchColorVar(note));
    }
  });
});
