export const SELECTION_CLEARED_WINDOW_MS = 400;

export type TapAction = 'clear-selection' | 'toggle-panels';

type TapState = {
  selectionActive: boolean;
  msSinceSelectionCleared: number | null;
};

export function tapAction({ selectionActive, msSinceSelectionCleared }: TapState): TapAction {
  const justCleared =
    msSinceSelectionCleared !== null && msSinceSelectionCleared <= SELECTION_CLEARED_WINDOW_MS;
  return selectionActive || justCleared ? 'clear-selection' : 'toggle-panels';
}
