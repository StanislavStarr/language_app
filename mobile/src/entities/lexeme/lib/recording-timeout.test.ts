import { recordingTimeoutMs } from './recording-timeout';

describe('recordingTimeoutMs', () => {
  it('waits for the length of the recording plus a margin for the end event', () => {
    expect(recordingTimeoutMs(1.2)).toBe(2_200);
    expect(recordingTimeoutMs(3)).toBe(4_000);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'falls back to a fixed wait when the length is unknown (%s)',
    (duration) => {
      expect(recordingTimeoutMs(duration)).toBe(5_000);
    },
  );
});
