import { useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { reportUnexpectedError } from '@/shared/api';
import { BORDER_WIDTH, Button, Icon, MIN_TOUCH_TARGET, useTheme } from '@/shared/ui';

import { recordingTimeoutMs } from '../lib/recording-timeout';
import { startPlayback } from '../model/playback-lock';
import { speakWord } from '../model/speak-word';

type Props = {
  url: string | null;
  text: string;
  label: string;
  compact?: boolean;
  title?: string;
};

type ButtonProps = {
  label: string;
  compact: boolean;
  title: string;
  playing: boolean;
  onPress: () => void;
};

type SourceButtonProps = Omit<ButtonProps, 'playing' | 'onPress'>;

const AUDIO_REQUEST_HEADERS = { 'User-Agent': 'EnglishReader/1.0 (Expo; Android; iOS)' };

function PronunciationButton({ label, compact, title, playing, onPress }: ButtonProps) {
  const { colors, radii } = useTheme();

  if (compact) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ busy: playing }}
        onPress={onPress}
        style={[styles.compact, { borderColor: colors.border, borderRadius: radii.md }]}
      >
        <Icon
          name={playing ? 'volume-high' : 'volume-high-outline'}
          tone={playing ? 'primary' : 'textMuted'}
        />
      </Pressable>
    );
  }
  return (
    <Button
      label={title}
      accessibilityLabel={label}
      variant="secondary"
      statusIcon={playing ? 'volume-high' : undefined}
      onPress={onPress}
    />
  );
}

function RecordedButton({ url, label, compact, title }: SourceButtonProps & { url: string }) {
  const player = useAudioPlayer({ uri: url, headers: AUDIO_REQUEST_HEADERS });
  const [playing, setPlaying] = useState(false);
  const finishPlayback = useRef<(() => void) | null>(null);

  const release = useCallback(() => {
    finishPlayback.current?.();
    finishPlayback.current = null;
  }, []);

  useEffect(() => {
    const subscription = player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish || status.error !== null) {
        release();
      }
    });
    return () => {
      subscription.remove();
      release();
    };
  }, [player, release]);

  const play = async () => {
    const finish = startPlayback(setPlaying, recordingTimeoutMs(player.duration));
    if (finish === null) {
      return;
    }
    finishPlayback.current = finish;
    try {
      if (player.currentTime > 0) {
        await player.seekTo(0);
      }
      if (finishPlayback.current === finish) {
        player.play();
      }
    } catch (error: unknown) {
      reportUnexpectedError('audio playback failed', error);
      release();
    }
  };

  return (
    <PronunciationButton
      label={label}
      compact={compact}
      title={title}
      playing={playing}
      onPress={() => {
        void play();
      }}
    />
  );
}

function SpokenButton({ text, label, compact, title }: SourceButtonProps & { text: string }) {
  const [playing, setPlaying] = useState(false);

  const speakText = () => {
    void speakWord(text, setPlaying);
  };

  return (
    <PronunciationButton
      label={label}
      compact={compact}
      title={title}
      playing={playing}
      onPress={speakText}
    />
  );
}

export function AudioButton({
  url,
  text,
  label,
  compact = false,
  title = 'Слушать произношение',
}: Props) {
  if (url === null) {
    return <SpokenButton text={text} label={label} compact={compact} title={title} />;
  }
  return <RecordedButton url={url} label={label} compact={compact} title={title} />;
}

const styles = StyleSheet.create({
  compact: {
    alignItems: 'center',
    borderWidth: BORDER_WIDTH,
    height: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    width: MIN_TOUCH_TARGET,
  },
});
