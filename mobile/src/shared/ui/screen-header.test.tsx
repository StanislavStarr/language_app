import { render, screen } from '@testing-library/react-native';

import { AppText } from './app-text';
import { ScreenHeader } from './screen-header';

describe('ScreenHeader', () => {
  it('shows the title as a header and the right slot', async () => {
    await render(<ScreenHeader title="Словарь" right={<AppText>EN · A2</AppText>} />);

    expect(screen.getByRole('header', { name: 'Словарь' })).toBeOnTheScreen();
    expect(screen.getByText('EN · A2')).toBeOnTheScreen();
  });
});
