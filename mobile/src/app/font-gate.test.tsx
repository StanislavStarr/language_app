import { render, screen } from '@testing-library/react-native';
import { useFonts } from 'expo-font';
import { Text } from 'react-native';

import { FontGate } from './font-gate';

jest.mock('expo-font', () => ({ useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
  hideAsync: jest.fn(() => Promise.resolve()),
}));

const useFontsMock = jest.mocked(useFonts);

describe('FontGate', () => {
  it('shows nothing while the fonts are loading', async () => {
    useFontsMock.mockReturnValue([false, null]);

    await render(
      <FontGate>
        <Text>content</Text>
      </FontGate>,
    );

    expect(screen.queryByText('content')).toBeNull();
  });

  it('shows the content once the fonts are loaded', async () => {
    useFontsMock.mockReturnValue([true, null]);

    await render(
      <FontGate>
        <Text>content</Text>
      </FontGate>,
    );

    expect(screen.getByText('content')).toBeTruthy();
  });

  it('shows the content with system fonts when loading failed', async () => {
    useFontsMock.mockReturnValue([false, new Error('font')]);

    await render(
      <FontGate>
        <Text>content</Text>
      </FontGate>,
    );

    expect(screen.getByText('content')).toBeTruthy();
  });
});
