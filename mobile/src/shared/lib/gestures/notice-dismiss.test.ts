import { shouldDismissNotice } from './notice-dismiss';

describe('shouldDismissNotice', () => {
  it('dismisses after a long horizontal swipe either way', () => {
    expect(shouldDismissNotice({ dx: 80, dy: 0, vx: 0 })).toBe(true);
    expect(shouldDismissNotice({ dx: -80, dy: 0, vx: 0 })).toBe(true);
  });

  it('dismisses after a short fast flick', () => {
    expect(shouldDismissNotice({ dx: -30, dy: 0, vx: -0.8 })).toBe(true);
  });

  it('dismisses after a downward swipe but not an upward one', () => {
    expect(shouldDismissNotice({ dx: 0, dy: 40, vx: 0 })).toBe(true);
    expect(shouldDismissNotice({ dx: 0, dy: -60, vx: 0 })).toBe(false);
  });

  it('keeps the notice after a short slow movement', () => {
    expect(shouldDismissNotice({ dx: 20, dy: 10, vx: 0.1 })).toBe(false);
  });
});
