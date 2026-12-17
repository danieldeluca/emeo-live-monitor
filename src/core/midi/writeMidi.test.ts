import { parseMidi } from './decode';
import { MIDI_DIVISION, writeMidiFile, type ExportBreath, type ExportNote } from './writeMidi';

/** Reads back a Type 0 file as (tick, bytes) pairs. Keeps the assertions honest:
 *  the writer's output is decoded with the app's own parser, not re-implemented. */
function readEvents(file: Uint8Array) {
  let p = 14; // MThd is always 14 bytes
  p += 8; // MTrk id + length
  const out: { tick: number; msg: ReturnType<typeof parseMidi> }[] = [];
  let tick = 0;
  while (p < file.length) {
    let delta = 0;
    for (;;) {
      const b = file[p++];
      delta = (delta << 7) | (b & 0x7f);
      if ((b & 0x80) === 0) break;
    }
    tick += delta;
    if (file[p] === 0xff) {
      const type = file[p + 1];
      const len = file[p + 2];
      p += 3 + len;
      if (type === 0x2f) break; // end of track
      continue;
    }
    const status = file[p];
    const size = (status & 0xf0) === 0xd0 ? 2 : 3;
    out.push({ tick, msg: parseMidi(file.subarray(p, p + size), tick) });
    p += size;
  }
  return out;
}

const header = (f: Uint8Array) => new TextDecoder().decode(f.subarray(0, 4));

describe('writeMidiFile', () => {
  it('writes a valid Type 0 header with millisecond division', () => {
    const f = writeMidiFile([], [], 0);
    const dv = new DataView(f.buffer, f.byteOffset, f.byteLength);
    expect(header(f)).toBe('MThd');
    expect(dv.getUint32(4)).toBe(6);        // header length
    expect(dv.getUint16(8)).toBe(0);        // format 0
    expect(dv.getUint16(10)).toBe(1);       // one track
    expect(dv.getUint16(12)).toBe(MIDI_DIVISION);
    expect(new TextDecoder().decode(f.subarray(14, 18))).toBe('MTrk');
  });

  it('places a note at its millisecond offset from the first event', () => {
    const notes: ExportNote[] = [{ note: 60, start: 5000, end: 5250 }];
    const events = readEvents(writeMidiFile(notes, [], 6000));
    expect(events.map((e) => [e.tick, e.msg.type])).toEqual([
      [0, 'note-on'],
      [250, 'note-off'],
    ]);
  });

  it('encodes delta times longer than 127 ticks as multi-byte quantities', () => {
    // 127 fits one byte, 128 does not — the classic VLQ boundary. A writer
    // that emitted a raw byte would silently truncate this note's length.
    const events = readEvents(writeMidiFile([{ note: 64, start: 0, end: 100_000 }], [], 100_000));
    expect(events[1].tick).toBe(100_000);
  });

  it('exports breath as CC2', () => {
    const breath: ExportBreath[] = [{ t: 0, value: 40 }, { t: 80, value: 90 }];
    const events = readEvents(writeMidiFile([], breath, 200));
    expect(events.map((e) => e.msg)).toMatchObject([
      { type: 'cc', controller: 2, value: 40 },
      { type: 'cc', controller: 2, value: 90 },
    ]);
    expect(events.map((e) => e.tick)).toEqual([0, 80]);
  });

  it('interleaves notes and breath in time order', () => {
    const notes: ExportNote[] = [{ note: 60, start: 100, end: 300 }];
    const breath: ExportBreath[] = [{ t: 0, value: 10 }, { t: 200, value: 60 }];
    const kinds = readEvents(writeMidiFile(notes, breath, 400)).map((e) => e.msg.type);
    expect(kinds).toEqual(['cc', 'note-on', 'cc', 'note-off']);
  });

  it('closes a note still sounding at export time', () => {
    // FR-17 shape: the player is mid-note when they hit Export. An unclosed
    // note-on would make the file unplayable (a stuck note).
    const events = readEvents(writeMidiFile([{ note: 67, start: 1000, end: null }], [], 2500));
    expect(events.map((e) => [e.tick, e.msg.type])).toEqual([
      [0, 'note-on'],
      [1500, 'note-off'],
    ]);
  });

  it('produces a structurally valid file with nothing recorded', () => {
    const f = writeMidiFile([], [], 0);
    expect(header(f)).toBe('MThd');
    expect(readEvents(f)).toEqual([]);
  });
});
