import { speak, stop } from 'expo-speech';

import { reportUnexpectedError } from '@/shared/api';

import { speechTimeoutMs } from '../lib/speech-timeout';
import { startPlayback } from './playback-lock';

const ENGLISH_LANGUAGE = 'en-US';

export async function speakWord(
  text: string,
  onPlayingChange: (playing: boolean) => void,
): Promise<void> {
  const finish = startPlayback(onPlayingChange, speechTimeoutMs(text));
  if (finish === null) {
    return;
  }
  try {
    await stop();
    speak(text, {
      language: ENGLISH_LANGUAGE,
      useApplicationAudioSession: false,
      onDone: finish,
      onStopped: finish,
      onError: (error) => {
        reportUnexpectedError('speech synthesis failed', error);
        finish();
      },
    });
  } catch (error: unknown) {
    reportUnexpectedError('speech synthesis failed', error);
    finish();
  }
}
