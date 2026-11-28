import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useAudioPlayer } from 'expo-audio';

import { reportUnexpectedError } from '@/shared/api';

import { AudioButton } from './audio-button';

describe('AudioButton', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders nothing without an audio url', async () => {
    await render(<AudioButton url={null} label="Произношение bank" />);

    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
    expect(useAudioPlayer).not.toHaveBeenCalled();
  });

  it('plays the recording from the start when pressed', async () => {
    await render(<AudioButton url="https://example.org/bank.mp3" label="Произношение bank" />);
    const player = jest.mocked(useAudioPlayer).mock.results[0]?.value;

    await fireEvent.press(screen.getByRole('button', { name: 'Произношение bank' }));

    await waitFor(() => {
      expect(player?.seekTo).toHaveBeenCalledWith(0);
      expect(player?.play).toHaveBeenCalledTimes(1);
    });
    expect(useAudioPlayer).toHaveBeenCalledWith('https://example.org/bank.mp3');
  });

  it('reports a playback failure instead of throwing', async () => {
    await render(<AudioButton url="https://example.org/bank.mp3" label="Произношение bank" />);
    const player = jest.mocked(useAudioPlayer).mock.results[0]?.value;
    const failure = new Error('cannot play');
    player?.seekTo.mockRejectedValueOnce(failure);

    await fireEvent.press(screen.getByRole('button', { name: 'Произношение bank' }));

    await waitFor(() => {
      expect(reportUnexpectedError).toHaveBeenCalledWith('audio playback failed', failure);
    });
  });
});
