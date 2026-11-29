import { createRestoreGuard } from './create-restore-guard';

describe('createRestoreGuard', () => {
  it('accepts every position when there is nothing to restore', () => {
    const guard = createRestoreGuard(null);

    expect(guard.accepts(0)).toBe(true);
    expect(guard.accepts(5)).toBe(true);
  });

  it('ignores the top of the chapter reported before the list has scrolled to the saved place', () => {
    const guard = createRestoreGuard(40);

    expect(guard.accepts(30)).toBe(false);
    expect(guard.accepts(31)).toBe(false);
  });

  it('accepts everything once the saved place has been reached, even scrolling back up', () => {
    const guard = createRestoreGuard(40);

    expect(guard.accepts(40)).toBe(true);
    expect(guard.accepts(12)).toBe(true);
  });
});
