import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { type AudioStatus, useAudioPlayer } from 'expo-audio';
import { speak } from 'expo-speech';

import { reportUnexpectedError } from '@/shared/api';

import { speechTimeoutMs } from '../lib/speech-timeout';
import { AudioButton } from './audio-button';

const RECORDING = 'https://example.org/bank.mp3';
const LONGER_THAN_ANY_WAIT_MS = 600_000;

function audioStatus(overrides: Partial<AudioStatus>): AudioStatus {
  return {
    id: 'player',
    currentTime: 0,
    playbackState: 'ready',
    timeControlStatus: 'paused',
    reasonForWaitingToPlay: '',
    mute: false,
    duration: 1,
    playing: false,
    loop: false,
    didJustFinish: false,
    isBuffering: false,
    isLoaded: true,
    playbackRate: 1,
    shouldCorrectPitch: true,
    isLive: false,
    currentOffsetFromLive: null,
    error: null,
    ...overrides,
  };
}

function latestPlayer() {
  return jest.mocked(useAudioPlayer).mock.results.at(-1)?.value;
}

function reportRecordingStatus(overrides: Partial<AudioStatus>) {
  const listener = latestPlayer()?.addListener.mock.calls.at(-1)?.[1];
  listener?.(audioStatus(overrides));
}

function finishRecording() {
  reportRecordingStatus({ didJustFinish: true });
}

function finishSpeech() {
  jest.mocked(speak).mock.calls.at(-1)?.[1]?.onDone?.();
}

async function press(name: string) {
  await fireEvent.press(screen.getByRole('button', { name }));
}

describe('AudioButton', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers({ advanceTimers: true });
  });

  afterEach(() => {
    finishSpeech();
    jest.advanceTimersByTime(LONGER_THAN_ANY_WAIT_MS);
    Object.assign(latestPlayer() ?? {}, { duration: 0 });
    jest.useRealTimers();
  });

  it('speaks the word with the system voice when there is no recording', async () => {
    await render(<AudioButton url={null} text="overmorrow" label="Произношение overmorrow" />);

    await press('Произношение overmorrow');

    expect(useAudioPlayer).not.toHaveBeenCalled();
    expect(speak).toHaveBeenCalledWith(
      'overmorrow',
      expect.objectContaining({ language: 'en-US' }),
    );
  });

  it('speaks from the compact icon button as well', async () => {
    await render(<AudioButton url={null} text="bank" label="Произношение bank" compact />);

    await press('Произношение bank');

    expect(speak).toHaveBeenCalledWith('bank', expect.objectContaining({ language: 'en-US' }));
  });

  it('does not speak when the recording exists', async () => {
    await render(<AudioButton url={RECORDING} text="bank" label="Произношение bank" />);

    await press('Произношение bank');

    expect(speak).not.toHaveBeenCalled();
  });

  it('plays the recording at once, without waiting for a rewind that is not needed', async () => {
    await render(<AudioButton url={RECORDING} text="bank" label="Произношение bank" />);
    const player = latestPlayer();

    await press('Произношение bank');

    expect(player?.play).toHaveBeenCalledTimes(1);
    expect(player?.seekTo).not.toHaveBeenCalled();
    expect(useAudioPlayer).toHaveBeenCalledWith({
      uri: RECORDING,
      headers: { 'User-Agent': expect.stringContaining('EnglishReader') },
    });
  });

  it('rewinds a recording that was already played and starts it only after the rewind', async () => {
    await render(<AudioButton url={RECORDING} text="bank" label="Произношение bank" />);
    const player = latestPlayer();
    Object.assign(player ?? {}, { currentTime: 1.5 });
    let finishRewind: () => void = () => undefined;
    player?.seekTo.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishRewind = resolve;
        }),
    );

    await press('Произношение bank');

    expect(player?.seekTo).toHaveBeenCalledWith(0);
    expect(player?.play).not.toHaveBeenCalled();
    await act(() => {
      finishRewind();
    });
    expect(player?.play).toHaveBeenCalledTimes(1);
    Object.assign(player ?? {}, { currentTime: 0 });
  });

  it('does not start a recording whose button was removed during the rewind', async () => {
    const { unmount } = await render(
      <AudioButton url={RECORDING} text="bank" label="Произношение bank" />,
    );
    const player = latestPlayer();
    Object.assign(player ?? {}, { currentTime: 1.5 });
    let finishRewind: () => void = () => undefined;
    player?.seekTo.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishRewind = resolve;
        }),
    );
    await press('Произношение bank');

    await unmount();
    await act(() => {
      finishRewind();
    });

    expect(player?.play).not.toHaveBeenCalled();
    Object.assign(player ?? {}, { currentTime: 0 });
  });

  it('reports a failed rewind and lets the next press try again', async () => {
    await render(<AudioButton url={RECORDING} text="bank" label="Произношение bank" />);
    const player = latestPlayer();
    Object.assign(player ?? {}, { currentTime: 1.5 });
    const failure = new Error('cannot seek');
    player?.seekTo.mockRejectedValueOnce(failure);

    await press('Произношение bank');
    await press('Произношение bank');

    expect(reportUnexpectedError).toHaveBeenCalledWith('audio playback failed', failure);
    expect(player?.play).toHaveBeenCalledTimes(1);
    Object.assign(player ?? {}, { currentTime: 0 });
  });

  it('reports a playback failure instead of throwing and frees the playback', async () => {
    await render(<AudioButton url={RECORDING} text="bank" label="Произношение bank" />);
    const player = latestPlayer();
    const failure = new Error('cannot play');
    player?.play.mockImplementationOnce(() => {
      throw failure;
    });

    await press('Произношение bank');
    await press('Произношение bank');

    expect(reportUnexpectedError).toHaveBeenCalledWith('audio playback failed', failure);
    expect(player?.play).toHaveBeenCalledTimes(2);
  });

  describe('playing indicator', () => {
    it('replaces the label with the speaker while the word is spoken', async () => {
      await render(<AudioButton url={null} text="bank" label="Произношение bank" />);
      expect(screen.getByText('Слушать произношение')).toBeOnTheScreen();

      await press('Произношение bank');
      expect(screen.queryByText('Слушать произношение')).not.toBeOnTheScreen();

      await act(() => {
        finishSpeech();
      });
      expect(screen.getByText('Слушать произношение')).toBeOnTheScreen();
    });

    it('replaces the label with the speaker while the recording plays', async () => {
      await render(<AudioButton url={RECORDING} text="bank" label="Произношение bank" />);

      await press('Произношение bank');
      expect(screen.queryByText('Слушать произношение')).not.toBeOnTheScreen();

      await act(() => {
        finishRecording();
      });
      expect(screen.getByText('Слушать произношение')).toBeOnTheScreen();
    });

    it('marks the compact button as busy while it plays', async () => {
      await render(<AudioButton url={null} text="bank" label="Произношение bank" compact />);
      expect(screen.getByRole('button', { name: 'Произношение bank' })).not.toBeBusy();

      await press('Произношение bank');
      expect(screen.getByRole('button', { name: 'Произношение bank' })).toBeBusy();

      await act(() => {
        finishSpeech();
      });
      expect(screen.getByRole('button', { name: 'Произношение bank' })).not.toBeBusy();
    });

    it('does not mark a button that was ignored as playing', async () => {
      await render(
        <>
          <AudioButton url={null} text="go" label="Произношение go" compact />
          <AudioButton url={null} text="went" label="Произношение went" compact />
        </>,
      );

      await press('Произношение go');

      expect(screen.getByRole('button', { name: 'Произношение went' })).not.toBeBusy();
    });
  });

  describe('one sound at a time', () => {
    it('ignores a second press while the recording is playing', async () => {
      await render(<AudioButton url={RECORDING} text="bank" label="Произношение bank" />);
      const player = latestPlayer();

      await press('Произношение bank');
      await press('Произношение bank');
      await press('Произношение bank');

      expect(player?.play).toHaveBeenCalledTimes(1);
    });

    it('plays again after the recording has finished', async () => {
      await render(<AudioButton url={RECORDING} text="bank" label="Произношение bank" />);
      const player = latestPlayer();
      await press('Произношение bank');

      await act(() => {
        finishRecording();
      });
      await press('Произношение bank');

      expect(player?.play).toHaveBeenCalledTimes(2);
    });

    it('ignores a second press while the word is being spoken', async () => {
      await render(<AudioButton url={null} text="bank" label="Произношение bank" />);

      await press('Произношение bank');
      await press('Произношение bank');

      expect(speak).toHaveBeenCalledTimes(1);
    });

    it('speaks again after the speech has finished', async () => {
      await render(<AudioButton url={null} text="bank" label="Произношение bank" />);
      await press('Произношение bank');

      finishSpeech();
      await press('Произношение bank');

      expect(speak).toHaveBeenCalledTimes(2);
    });

    it('does not start another button while one of them is playing', async () => {
      await render(
        <>
          <AudioButton url={null} text="go" label="Произношение go" />
          <AudioButton url={null} text="went" label="Произношение went" />
        </>,
      );

      await press('Произношение go');
      await press('Произношение went');

      expect(speak).toHaveBeenCalledTimes(1);
      expect(speak).toHaveBeenCalledWith('go', expect.anything());
    });

    it('blocks a spoken word while a recording of another button is playing', async () => {
      await render(
        <>
          <AudioButton url={RECORDING} text="go" label="Произношение go" />
          <AudioButton url={null} text="went" label="Произношение went" />
        </>,
      );

      await press('Произношение go');
      await press('Произношение went');

      expect(speak).not.toHaveBeenCalled();
    });

    it('frees the playback when the button is removed while playing', async () => {
      const { unmount } = await render(
        <AudioButton url={RECORDING} text="go" label="Произношение go" />,
      );
      await press('Произношение go');
      await unmount();
      await render(<AudioButton url={null} text="went" label="Произношение went" />);

      await press('Произношение went');

      expect(speak).toHaveBeenCalledTimes(1);
    });

    it('frees the playback when the speech engine reports an error', async () => {
      await render(<AudioButton url={null} text="bank" label="Произношение bank" />);
      await press('Произношение bank');
      const failure = new Error('no voice');

      jest.mocked(speak).mock.calls.at(-1)?.[1]?.onError?.(failure);
      await press('Произношение bank');

      expect(reportUnexpectedError).toHaveBeenCalledWith('speech synthesis failed', failure);
      expect(speak).toHaveBeenCalledTimes(2);
    });

    it('lets the next press through after the estimated time when the speech never reports its end', async () => {
      await render(<AudioButton url={null} text="bank" label="Произношение bank" />);
      await press('Произношение bank');

      jest.advanceTimersByTime(speechTimeoutMs('bank') - 100);
      await press('Произношение bank');
      expect(speak).toHaveBeenCalledTimes(1);

      jest.advanceTimersByTime(200);
      await press('Произношение bank');
      expect(speak).toHaveBeenCalledTimes(2);
    });

    it('lets the next press through after the recording length when its end is never reported', async () => {
      await render(<AudioButton url={RECORDING} text="bank" label="Произношение bank" />);
      const player = latestPlayer();
      Object.assign(player ?? {}, { duration: 2 });
      await press('Произношение bank');

      jest.advanceTimersByTime(2_900);
      await press('Произношение bank');
      expect(player?.play).toHaveBeenCalledTimes(1);

      jest.advanceTimersByTime(200);
      await press('Произношение bank');
      expect(player?.play).toHaveBeenCalledTimes(2);
    });

    it('waits a fixed time for a recording whose length is unknown', async () => {
      await render(<AudioButton url={RECORDING} text="bank" label="Произношение bank" />);
      const player = latestPlayer();
      await press('Произношение bank');

      jest.advanceTimersByTime(4_900);
      await press('Произношение bank');
      expect(player?.play).toHaveBeenCalledTimes(1);

      jest.advanceTimersByTime(200);
      await press('Произношение bank');
      expect(player?.play).toHaveBeenCalledTimes(2);
    });

    it('frees the playback at once when the player reports an error', async () => {
      await render(<AudioButton url={RECORDING} text="bank" label="Произношение bank" />);
      const player = latestPlayer();
      await press('Произношение bank');

      await act(() => {
        reportRecordingStatus({ error: 'cannot load' });
      });
      await press('Произношение bank');

      expect(player?.play).toHaveBeenCalledTimes(2);
    });
  });
});
