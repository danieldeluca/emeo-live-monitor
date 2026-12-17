/**
 * Standard MIDI File (Type 0) writer. Pure — no DOM, no browser API — so it
 * stays inside the core boundary and is testable without a canvas or a file
 * system. Handing the bytes to the user is the UI's job.
 *
 * ### Why ticks are milliseconds
 *
 * An SMF needs a tempo, but a practice session has none — it is free time.
 * Assuming 120bpm would bake a grid into the file that the player never
 * played to. Instead the division is 1000 ticks per quarter note and the
 * tempo is 1,000,000µs per quarter note (60bpm), so one quarter note is
 * exactly one second and **one tick is exactly one millisecond**. Wall-clock
 * timing survives with no rounding beyond the nearest millisecond, and the
 * result is still an ordinary SMF that any DAW or model will read.
 */

/** Ticks per quarter note. With TEMPO_US below this makes 1 tick = 1ms. */
export const MIDI_DIVISION = 1000;
/** Microseconds per quarter note — 60bpm, so a quarter note is one second. */
const TEMPO_US = 1_000_000;
/**
 * Breath is exported on CC2 alone. §12 confirmed the EMEO sends CC2/CC11/CC7
 * with identical values every frame, so writing all three would triple the
 * file for no extra information.
 */
const BREATH_CC = 2;
/**
 * NoteBlock carries no velocity — the app discards it, because on a wind
 * controller loudness comes from breath, not key strike. A fixed value keeps
 * the file valid; the dynamics live in the CC2 stream.
 */
const NOTE_VELOCITY = 100;

export interface ExportNote {
  note: number;
  start: number;
  /** null while still sounding — closed at `endTime` on export. */
  end: number | null;
}

export interface ExportBreath {
  t: number;
  value: number;
}

/** note-off before cc before note-on at the same instant, so a legato
 *  monophonic line never overlaps itself by a tick. */
const ORDER = { off: 0, cc: 1, on: 2 } as const;

interface Event {
  t: number;
  order: number;
  bytes: number[];
}

const clamp7 = (v: number) => Math.max(0, Math.min(127, Math.round(v)));

/** MIDI variable-length quantity: 7 bits per byte, high bit set on all but the last. */
function writeVarLen(out: number[], value: number): void {
  const v = Math.max(0, Math.round(value));
  const chunks = [v & 0x7f];
  let rest = Math.floor(v / 128);
  while (rest > 0) {
    chunks.push((rest & 0x7f) | 0x80);
    rest = Math.floor(rest / 128);
  }
  for (let i = chunks.length - 1; i >= 0; i--) out.push(chunks[i]);
}

function pushU32(out: number[], v: number): void {
  out.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
}

const ASCII = (s: string) => Array.from(s, (c) => c.charCodeAt(0));

/**
 * Serialise a performance to a Type 0 SMF.
 *
 * @param endTime timestamp to close still-sounding notes at — normally the
 *                moment Export was pressed.
 */
export function writeMidiFile(
  notes: readonly ExportNote[],
  breath: readonly ExportBreath[],
  endTime: number,
  // Uint8Array<ArrayBuffer>, not the default Uint8Array<ArrayBufferLike>: a
  // SharedArrayBuffer is not a valid BlobPart, so the narrower type is what
  // lets the caller hand these bytes straight to a Blob.
): Uint8Array<ArrayBuffer> {
  const events: Event[] = [];
  for (const n of notes) {
    const end = n.end ?? endTime;
    events.push({ t: n.start, order: ORDER.on, bytes: [0x90, clamp7(n.note), NOTE_VELOCITY] });
    events.push({ t: end, order: ORDER.off, bytes: [0x80, clamp7(n.note), 0] });
  }
  for (const b of breath) {
    events.push({ t: b.t, order: ORDER.cc, bytes: [0xb0, BREATH_CC, clamp7(b.value)] });
  }
  events.sort((a, b) => a.t - b.t || a.order - b.order);

  // Times are performance.now() values in the thousands; rebase on the first
  // event so the file starts at tick 0 rather than hours in.
  const origin = events.length > 0 ? events[0].t : 0;

  const track: number[] = [];
  // Tempo first, at tick 0, so the millisecond mapping holds from the start.
  writeVarLen(track, 0);
  track.push(0xff, 0x51, 0x03, (TEMPO_US >> 16) & 0xff, (TEMPO_US >> 8) & 0xff, TEMPO_US & 0xff);

  let lastTick = 0;
  for (const e of events) {
    const tick = Math.round(e.t - origin);
    writeVarLen(track, tick - lastTick);
    lastTick = tick;
    track.push(...e.bytes);
  }
  writeVarLen(track, 0);
  track.push(0xff, 0x2f, 0x00); // end of track

  const out: number[] = [];
  out.push(...ASCII('MThd'));
  pushU32(out, 6);
  out.push(0x00, 0x00); // format 0
  out.push(0x00, 0x01); // one track
  out.push((MIDI_DIVISION >> 8) & 0xff, MIDI_DIVISION & 0xff);
  out.push(...ASCII('MTrk'));
  pushU32(out, track.length);
  out.push(...track);
  return Uint8Array.from(out);
}
