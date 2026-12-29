import { Linking } from 'react-native';

import { useNoticeStore } from './notice-store';
import { LINK_OPEN_FAILED_NOTICE, openExternalLink } from './open-external-link';

describe('openExternalLink', () => {
  beforeEach(() => {
    useNoticeStore.setState({ notice: null, queue: [] });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('opens the link', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();

    await openExternalLink('https://t.me/riletta');

    expect(open).toHaveBeenCalledWith('https://t.me/riletta');
    expect(useNoticeStore.getState().notice).toBeNull();
  });

  it('tells the user when the system cannot open the link', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no app'));

    await openExternalLink('https://t.me/riletta');

    expect(useNoticeStore.getState().notice?.message).toBe(LINK_OPEN_FAILED_NOTICE);
  });
});
