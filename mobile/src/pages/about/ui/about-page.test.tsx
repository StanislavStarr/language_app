import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AboutPage } from './about-page';

const metrics = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

describe('AboutPage', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('credits Wiktionary under CC BY-SA, the demo books and explains privacy', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <AboutPage />
      </SafeAreaProvider>,
    );

    expect(screen.getByRole('image', { name: 'Riletta' })).toBeTruthy();
    expect(screen.getByText(/Основаны на Wiktionary. Лицензия CC BY-SA 4.0/)).toBeTruthy();
    expect(screen.getByText(/общественном достоянии/)).toBeTruthy();
    expect(screen.getByText(/видны только вам/)).toBeTruthy();
    expect(screen.getByText(/обрабатывается сервисом OpenAI/)).toBeTruthy();
  });

  it('opens the license page', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <AboutPage />
      </SafeAreaProvider>,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Лицензия CC BY-SA 4.0' }));

    expect(open).toHaveBeenCalledWith('https://creativecommons.org/licenses/by-sa/4.0/');
  });
});
