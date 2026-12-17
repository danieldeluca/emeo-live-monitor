import { drawStage } from './draw';
import { pitchClass } from '../pitchColor';
import { DEFAULT_GEOMETRY } from './timeToY';
import type { NoteBlock, StageTokens } from './geometry';

/** Records every filled rectangle with the colour in force at the time. */
function recordingContext() {
  const fills: { color: string; x: number; w: number }[] = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    globalAlpha: 1,
    save() {},
    restore() {},
    translate() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    fill() {},
    stroke() {},
    fillRect(x: number, _y: number, w: number) {
      fills.push({ color: String(ctx.fillStyle), x, w });
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, fills };
}

// Sentinels, so a note fill is unmistakable in the recording.
const tokens: StageTokens = {
  note: 'FALLBACK',
  pitchClasses: Array.from({ length: 12 }, (_, i) => `PC${i}`),
  breath: 'BREATH', expression: 'EXPR', volume: 'VOL',
  now: 'NOW', surface: 'SURFACE', track: 'TRACK',
};
const geometry = { height: 600, ...DEFAULT_GEOMETRY };
const layout = { width: 600, pitchMin: 48, pitchMax: 84 };
const NOW = 10_000;

/** Note blocks are the only 10px-wide fills the stage draws. */
const noteFills = (fills: { color: string; w: number }[]) => fills.filter((f) => f.w === 10);

function draw(notes: NoteBlock[]) {
  const { ctx, fills } = recordingContext();
  drawStage(ctx, NOW, [], false, notes, geometry, layout, tokens);
  return noteFills(fills);
}

describe('drawStage — note colour', () => {
  it('fills each note with its pitch class colour', () => {
    const notes = [
      { note: 60, start: NOW - 500, end: NOW - 100 }, // C  -> PC0
      { note: 64, start: NOW - 500, end: NOW - 100 }, // E  -> PC4
      { note: 67, start: NOW - 500, end: NOW - 100 }, // G  -> PC7
    ];
    expect(draw(notes).map((f) => f.color)).toEqual(['PC0', 'PC4', 'PC7']);
  });

  it('gives the same colour to one pitch class across octaves', () => {
    const notes = [
      { note: 60, start: NOW - 500, end: NOW - 100 },
      { note: 72, start: NOW - 500, end: NOW - 100 },
    ];
    const [low, high] = draw(notes);
    expect(low.color).toBe(high.color);
    expect(low.color).toBe(`PC${pitchClass(60)}`);
  });

  it('still draws a note that is currently sounding', () => {
    expect(draw([{ note: 61, start: NOW - 500, end: null }]).map((f) => f.color)).toEqual(['PC1']);
  });
});
