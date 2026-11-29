import { renderHook } from '@testing-library/react-native';
import * as ReactNative from 'react-native';

import { COLORS } from './colors';
import { SchemeOverrideProvider, useTheme } from './use-theme';

describe('useTheme', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns the dark palette for the dark color scheme', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('dark');

    const { result } = await renderHook(() => useTheme());

    expect(result.current.colors).toEqual(COLORS.dark);
  });

  it('falls back to the light palette when the scheme is unknown', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(null);

    const { result } = await renderHook(() => useTheme());

    expect(result.current.colors).toEqual(COLORS.light);
  });

  it('lets a subtree use its own scheme regardless of the system one', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('light');

    const { result } = await renderHook(() => useTheme(), {
      wrapper: ({ children }) => (
        <SchemeOverrideProvider value="dark">{children}</SchemeOverrideProvider>
      ),
    });

    expect(result.current.colors).toEqual(COLORS.dark);
  });
});
