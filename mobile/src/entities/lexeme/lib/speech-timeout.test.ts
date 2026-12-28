import { speechTimeoutMs } from './speech-timeout';

describe('speechTimeoutMs', () => {
  it('gives a short word a few seconds', () => {
    expect(speechTimeoutMs('awoke')).toBe(3_750);
  });

  it('grows with the length of the text', () => {
    expect(speechTimeoutMs('give up on someone')).toBeGreaterThan(speechTimeoutMs('give up'));
  });
});
