import { render, screen } from '@testing-library/react-native';

import { TabBarItem } from './tab-bar-item';

describe('TabBarItem', () => {
  it.each([true, false])('shows the label (focused=%s)', async (focused) => {
    await render(<TabBarItem icon="book-outline" label="Словарь" focused={focused} />);

    expect(screen.getByText('Словарь')).toBeOnTheScreen();
  });
});
