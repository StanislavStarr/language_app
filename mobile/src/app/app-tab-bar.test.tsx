import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppTabBar } from './app-tab-bar';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const ROUTES = [
  { key: 'index-1', name: 'index' },
  { key: 'vocabulary-1', name: 'vocabulary' },
  { key: 'profile-1', name: 'profile' },
];

const TITLES: Record<string, string> = {
  'index-1': 'Библиотека',
  'vocabulary-1': 'Словарь',
  'profile-1': 'Профиль',
};

function renderBar(navigateToTab: jest.Mock, emit: jest.Mock) {
  const descriptors = Object.fromEntries(
    ROUTES.map((route) => [route.key, { options: { title: TITLES[route.key] } }]),
  );
  const props = {
    state: { index: 0, routes: ROUTES },
    descriptors,
    emitter: { emit },
    navigateToTab,
  };
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      {/* @ts-expect-error minimal fake of the tab bar props */}
      <AppTabBar {...props} />
    </SafeAreaProvider>,
  );
}

describe('AppTabBar', () => {
  it('shows three tabs and marks the current one as selected', async () => {
    await renderBar(
      jest.fn(),
      jest.fn(() => ({ defaultPrevented: false })),
    );

    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('tab', { name: 'Библиотека' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Словарь' })).not.toBeSelected();
  });

  it('navigates to the pressed tab', async () => {
    const navigate = jest.fn();
    await renderBar(
      navigate,
      jest.fn(() => ({ defaultPrevented: false })),
    );

    await fireEvent.press(screen.getByRole('tab', { name: 'Профиль' }));

    expect(navigate).toHaveBeenCalledWith('profile-1');
  });

  it('does not navigate when the press is prevented', async () => {
    const navigate = jest.fn();
    await renderBar(
      navigate,
      jest.fn(() => ({ defaultPrevented: true })),
    );

    await fireEvent.press(screen.getByRole('tab', { name: 'Словарь' }));

    expect(navigate).not.toHaveBeenCalled();
  });
});
