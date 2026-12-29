import { speak, stop } from 'expo-speech';
import { Platform } from 'react-native';

import { reportUnexpectedError } from '@/shared/api';

import { speakWord } from './speak-word';

const ignorePlayingChange = jest.fn();

function endSpeech() {
  jest.mocked(speak).mock.calls.at(-1)?.[1]?.onDone?.();
}

describe('speakWord', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    endSpeech();
    jest.restoreAllMocks();
  });

  it('clears the speech engine before reading, so a stuck reading cannot block the next one', async () => {
    await speakWord('bank', ignorePlayingChange);

    expect(stop).toHaveBeenCalledTimes(1);
    expect(jest.mocked(stop).mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(speak).mock.invocationCallOrder[0] ?? 0,
    );
  });

  it('reads the word in English', async () => {
    await speakWord('bank', ignorePlayingChange);

    expect(speak).toHaveBeenCalledWith('bank', expect.objectContaining({ language: 'en-US' }));
  });

  it('asks Android for plain English, not for a language with a region', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');

    await speakWord('bank', ignorePlayingChange);

    expect(speak).toHaveBeenCalledWith('bank', expect.objectContaining({ language: 'en' }));
  });

  it('uses its own audio session, so a recording ending nearby cannot interrupt it', async () => {
    await speakWord('bank', ignorePlayingChange);

    expect(speak).toHaveBeenCalledWith(
      'bank',
      expect.objectContaining({ useApplicationAudioSession: false }),
    );
  });

  it('tells when the reading starts and ends', async () => {
    const onPlayingChange = jest.fn();

    await speakWord('bank', onPlayingChange);
    endSpeech();

    expect(onPlayingChange.mock.calls).toEqual([[true], [false]]);
  });

  it('does not report playing for a reading that was not started', async () => {
    await speakWord('bank', ignorePlayingChange);
    const onPlayingChange = jest.fn();

    await speakWord('river', onPlayingChange);

    expect(onPlayingChange).not.toHaveBeenCalled();
  });

  it('does not start a second reading until the first one is done', async () => {
    await speakWord('bank', ignorePlayingChange);
    await speakWord('river', ignorePlayingChange);
    endSpeech();
    await speakWord('river', ignorePlayingChange);

    expect(jest.mocked(speak).mock.calls.map(([text]) => text)).toEqual(['bank', 'river']);
  });

  it('frees the playback when the reading is stopped', async () => {
    await speakWord('bank', ignorePlayingChange);
    jest.mocked(speak).mock.calls.at(-1)?.[1]?.onStopped?.();
    await speakWord('river', ignorePlayingChange);

    expect(speak).toHaveBeenCalledTimes(2);
  });

  it('reports an error from the speech engine and frees the playback', async () => {
    await speakWord('bank', ignorePlayingChange);
    const failure = new Error('no voice');

    jest.mocked(speak).mock.calls.at(-1)?.[1]?.onError?.(failure);
    await speakWord('river', ignorePlayingChange);

    expect(reportUnexpectedError).toHaveBeenCalledWith('speech synthesis failed', failure);
    expect(speak).toHaveBeenCalledTimes(2);
  });

  it('does not read when the engine cannot be cleared, and frees the playback', async () => {
    const failure = new Error('cannot stop');
    jest.mocked(stop).mockRejectedValueOnce(failure);

    await speakWord('bank', ignorePlayingChange);
    await speakWord('river', ignorePlayingChange);

    expect(reportUnexpectedError).toHaveBeenCalledWith('speech synthesis failed', failure);
    expect(jest.mocked(speak).mock.calls.map(([text]) => text)).toEqual(['river']);
  });

  it('reports a failure to start instead of throwing and frees the playback', async () => {
    const failure = new Error('no engine');
    jest.mocked(speak).mockImplementationOnce(() => {
      throw failure;
    });

    await expect(speakWord('bank', ignorePlayingChange)).resolves.toBeUndefined();
    await speakWord('river', ignorePlayingChange);

    expect(reportUnexpectedError).toHaveBeenCalledWith('speech synthesis failed', failure);
    expect(speak).toHaveBeenCalledTimes(2);
  });
});
