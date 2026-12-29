import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { LINK_OPEN_FAILED_NOTICE, useNoticeStore } from '@/shared/lib';

import { CommunityLinks } from './community-links';

const mockEnv: { supportUrl?: string; channelUrl?: string } = {};

jest.mock('@/shared/config', () => ({
  get env() {
    return mockEnv;
  },
}));

describe('CommunityLinks', () => {
  beforeEach(() => {
    mockEnv.supportUrl = 'https://t.me/riletta_support';
    mockEnv.channelUrl = 'https://t.me/riletta';
    useNoticeStore.setState({ notice: null, queue: [] });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('opens the support chat and the channel', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await render(<CommunityLinks />);

    await fireEvent.press(screen.getByRole('button', { name: 'Поддержка' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Канал' }));

    expect(open).toHaveBeenNthCalledWith(1, 'https://t.me/riletta_support');
    expect(open).toHaveBeenNthCalledWith(2, 'https://t.me/riletta');
  });

  it('shows only the buttons whose links are set', async () => {
    mockEnv.channelUrl = undefined;
    await render(<CommunityLinks />);

    expect(screen.getByRole('button', { name: 'Поддержка' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Канал' })).not.toBeOnTheScreen();
  });

  it('renders nothing when no link is set', async () => {
    mockEnv.supportUrl = undefined;
    mockEnv.channelUrl = undefined;
    await render(<CommunityLinks />);

    expect(screen.queryByText('Связь')).not.toBeOnTheScreen();
  });

  it('tells the user when the link cannot be opened', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no app'));
    await render(<CommunityLinks />);

    await fireEvent.press(screen.getByRole('button', { name: 'Поддержка' }));

    await waitFor(() => {
      expect(useNoticeStore.getState().notice?.message).toBe(LINK_OPEN_FAILED_NOTICE);
    });
  });
});
