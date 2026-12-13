import { fireEvent, render, screen } from '@testing-library/react-native';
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

  it('plays the recording at once, without waiting for a rewind that is not needed', async () => {
    await render(<AudioButton url="https://example.org/bank.mp3" label="Произношение bank" />);
    const player = jest.mocked(useAudioPlayer).mock.results[0]?.value;

    await fireEvent.press(screen.getByRole('button', { name: 'Произношение bank' }));

    expect(player?.play).toHaveBeenCalledTimes(1);
    expect(player?.seekTo).not.toHaveBeenCalled();
    expect(useAudioPlayer).toHaveBeenCalledWith({
      uri: 'https://example.org/bank.mp3',
      headers: { 'User-Agent': expect.stringContaining('EnglishReader') },
    });
  });

  it('plays again from the start when the recording was already played', async () => {
    await render(<AudioButton url="https://example.org/bank.mp3" label="Произношение bank" />);
    const player = jest.mocked(useAudioPlayer).mock.results[0]?.value;
    Object.assign(player ?? {}, { currentTime: 1.5 });

    await fireEvent.press(screen.getByRole('button', { name: 'Произношение bank' }));

    expect(player?.seekTo).toHaveBeenCalledWith(0);
    expect(player?.play).toHaveBeenCalledTimes(1);
    Object.assign(player ?? {}, { currentTime: 0 });
  });

  it('reports a playback failure instead of throwing', async () => {
    await render(<AudioButton url="https://example.org/bank.mp3" label="Произношение bank" />);
    const player = jest.mocked(useAudioPlayer).mock.results[0]?.value;
    const failure = new Error('cannot play');
    player?.play.mockImplementationOnce(() => {
      throw failure;
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Произношение bank' }));

    expect(reportUnexpectedError).toHaveBeenCalledWith('audio playback failed', failure);
  });
});
