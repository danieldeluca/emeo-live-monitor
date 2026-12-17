import { exportFilename } from './exportSession';

describe('exportFilename', () => {
  it('stamps the session with a sortable local timestamp', () => {
    // Built and formatted in local time, so the assertion is timezone-proof.
    expect(exportFilename(new Date(2026, 8, 2, 14, 5, 9))).toBe('emeo-2026-09-02-140509.mid');
  });

  it('zero-pads every field so filenames sort chronologically', () => {
    expect(exportFilename(new Date(2026, 0, 7, 3, 4, 5))).toBe('emeo-2026-01-07-030405.mid');
  });
});
