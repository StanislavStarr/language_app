import { speak, stop } from 'expo-speech';
import { Platform } from 'react-native';

import { reportUnexpectedError } from '@/shared/api';

import { speechLanguage } from '../lib/speech-language';
import { speechTimeoutMs } from '../lib/speech-timeout';
import { startPlayback } from './playback-lock';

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
      language: speechLanguage(Platform.OS),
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
