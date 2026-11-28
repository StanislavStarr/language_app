import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { createQueryClient } from '@/shared/api';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

export async function renderScreen(screen: ReactElement) {
  const queryClient = createQueryClient();
  const result = await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <QueryClientProvider client={queryClient}>{screen}</QueryClientProvider>
    </SafeAreaProvider>,
  );
  return {
    ...result,
    queryClient,
    cleanup: () => {
      result.unmount();
      queryClient.clear();
    },
  };
}
