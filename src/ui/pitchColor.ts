/**
 * Note colour by pitch class (design §16). Every C is one colour whatever the
 * octave, every F♯ another — so a repeated pitch is recognisable on sight and
 * a phrase has a stable colour signature.
 *
 * Hue is assigned around the **circle of fifths**, not chromatically. Twelve
 * hues stepped 30° apart in chromatic order put semitone neighbours side by
 * side on the colour wheel, where they are indistinguishable (measured: ΔE 5.5,
 * far below the 15 floor). Walking by fifths instead puts chromatic neighbours
 * ~210° apart while keeping notes a fifth apart adjacent — so a diatonic scale
 * occupies a coherent arc of the wheel and accidentals stand out against it.
 *
 * Lightness alternates by pitch-class parity, giving adjacent semitones a
 * second, hue-independent difference that survives red-green colour blindness.
 * Values are validated (dataviz validate_palette.js, dark surface #0e1117):
 * lightness band, chroma floor, normal-vision ΔE 25.7 and contrast all PASS;
 * CVD ΔE 7.1 and three sub-3:1 slots are WARNs, both discharged by the
 * secondary encodings this app already carries — pitch maps to x-position on
 * the note lane, and the history column names every note in text.
 */
export const PITCH_CLASS_COLOR_VARS = [
  '--color-pc-0', // C
  '--color-pc-1', // C♯
  '--color-pc-2', // D
  '--color-pc-3', // D♯
  '--color-pc-4', // E
  '--color-pc-5', // F
  '--color-pc-6', // F♯
  '--color-pc-7', // G
  '--color-pc-8', // G♯
  '--color-pc-9', // A
  '--color-pc-10', // A♯
  '--color-pc-11', // B
] as const;

export const PITCH_CLASS_COUNT = PITCH_CLASS_COLOR_VARS.length;

/**
 * The pitch class (0 = C … 11 = B) of a MIDI note. Folds every octave onto one
 * class; the double modulo keeps a negative input in range rather than
 * producing a negative index.
 */
export function pitchClass(note: number): number {
  return ((Math.trunc(note) % PITCH_CLASS_COUNT) + PITCH_CLASS_COUNT) % PITCH_CLASS_COUNT;
}

/** The CSS custom property holding a note's colour. */
export function pitchColorVar(note: number): string {
  return PITCH_CLASS_COLOR_VARS[pitchClass(note)];
}
