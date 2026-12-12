import { shouldDismissSheet } from './sheet-dismiss';

describe('shouldDismissSheet', () => {
  it('closes after a long pull down', () => {
    expect(shouldDismissSheet(160, 0)).toBe(true);
  });

  it('closes on a quick flick down even for a short pull', () => {
    expect(shouldDismissSheet(30, 1.2)).toBe(true);
  });

  it('stays open after a short slow pull', () => {
    expect(shouldDismissSheet(40, 0.1)).toBe(false);
  });

  it('never closes when pulled up', () => {
    expect(shouldDismissSheet(-80, 1.5)).toBe(false);
  });
});
