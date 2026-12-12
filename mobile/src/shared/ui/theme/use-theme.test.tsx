import { renderHook } from '@testing-library/react-native';
import * as ReactNative from 'react-native';

import { COLORS } from './colors';
import { SchemeOverrideProvider, useTheme } from './use-theme';

describe('useTheme', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('stays light when the phone uses the dark color scheme', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('dark');

    const { result } = await renderHook(() => useTheme());

    expect(result.current.colors).toEqual(COLORS.light);
  });

  it('lets a subtree use the dark scheme', async () => {
    const { result } = await renderHook(() => useTheme(), {
      wrapper: ({ children }) => (
        <SchemeOverrideProvider value="dark">{children}</SchemeOverrideProvider>
      ),
    });

    expect(result.current.colors).toEqual(COLORS.dark);
  });
});
