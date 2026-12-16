import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useSheetBottomPadding } from './use-sheet-bottom-padding';

const METRICS = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 24, left: 0, right: 0, bottom: 48 },
};

function withInsets({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={METRICS}>{children}</SafeAreaProvider>;
}

describe('useSheetBottomPadding', () => {
  it('adds the system bar at the bottom to the base padding', async () => {
    const view = await renderHook(() => useSheetBottomPadding(16), { wrapper: withInsets });

    expect(view.result.current).toBe(64);
  });

  it('keeps the base padding when there is no safe area provider', async () => {
    const view = await renderHook(() => useSheetBottomPadding(16));

    expect(view.result.current).toBe(16);
  });
});
