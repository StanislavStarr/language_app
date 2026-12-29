import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { SupportLink } from './support-link';

const mockEnv: { supportUrl?: string } = {};

jest.mock('@/shared/config', () => ({
  get env() {
    return mockEnv;
  },
}));

describe('SupportLink', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('opens the support chat', async () => {
    mockEnv.supportUrl = 'https://t.me/riletta_support';
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await render(<SupportLink label="Написать в поддержку" />);

    await fireEvent.press(screen.getByRole('button', { name: 'Написать в поддержку' }));

    expect(open).toHaveBeenCalledWith('https://t.me/riletta_support');
  });

  it('renders nothing without a support link', async () => {
    mockEnv.supportUrl = undefined;
    await render(<SupportLink label="Написать в поддержку" />);

    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });
});
