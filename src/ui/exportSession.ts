import { writeMidiFile, type ExportBreath, type ExportNote } from '../core/midi/writeMidi';

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/**
 * `emeo-2026-09-02-140509.mid` — local time, zero-padded so a directory of
 * exports sorts chronologically by name.
 */
export function exportFilename(now: Date): string {
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `emeo-${date}-${time}.mid`;
}

/**
 * The browser seam — Blob, object URL and a synthetic click. Kept in its own
 * function for the same reason `browserEnvironment()` is: everything around it
 * stays pure and testable, and jsdom cannot exercise this part.
 */
export function downloadMidi(
  notes: readonly ExportNote[],
  breath: readonly ExportBreath[],
  endTime: number,
  now = new Date(),
): void {
  const bytes = writeMidiFile(notes, breath, endTime);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/midi' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = exportFilename(now);
  link.click();
  // Revoked on the next tick: revoking synchronously can cancel the download
  // in some browsers before it has read the blob.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
