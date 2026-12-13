import { SELECTION_CLEARED_WINDOW_MS, tapAction } from './tap-action';

describe('tapAction', () => {
  it('toggles the panels when nothing is selected', () => {
    expect(tapAction({ selectionActive: false, msSinceSelectionCleared: null })).toBe(
      'toggle-panels',
    );
  });

  it('only removes the selection while there is one', () => {
    expect(tapAction({ selectionActive: true, msSinceSelectionCleared: null })).toBe(
      'clear-selection',
    );
  });

  it('treats a tap right after the selection collapsed as the tap that removed it', () => {
    expect(
      tapAction({ selectionActive: false, msSinceSelectionCleared: SELECTION_CLEARED_WINDOW_MS }),
    ).toBe('clear-selection');
  });

  it('toggles the panels again once the selection was gone for a while', () => {
    expect(
      tapAction({
        selectionActive: false,
        msSinceSelectionCleared: SELECTION_CLEARED_WINDOW_MS + 1,
      }),
    ).toBe('toggle-panels');
  });
});
