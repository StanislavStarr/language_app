import { useAudioPlayer } from 'expo-audio';
import { Pressable, StyleSheet } from 'react-native';

import { reportUnexpectedError } from '@/shared/api';
import { BORDER_WIDTH, Button, Icon, MIN_TOUCH_TARGET, useTheme } from '@/shared/ui';

type Props = {
  url: string | null;
  label: string;
  compact?: boolean;
  title?: string;
};

const AUDIO_REQUEST_HEADERS = { 'User-Agent': 'EnglishReader/1.0 (Expo; Android; iOS)' };

function PlayableAudioButton({
  url,
  label,
  compact,
  title,
}: {
  url: string;
  label: string;
  compact: boolean;
  title: string;
}) {
  const { colors, radii } = useTheme();
  const player = useAudioPlayer({ uri: url, headers: AUDIO_REQUEST_HEADERS });

  const play = () => {
    try {
      if (player.currentTime > 0) {
        void player.seekTo(0).catch((error: unknown) => {
          reportUnexpectedError('audio rewind failed', error);
        });
      }
      player.play();
    } catch (error: unknown) {
      reportUnexpectedError('audio playback failed', error);
    }
  };

  if (compact) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={play}
        style={[styles.compact, { borderColor: colors.border, borderRadius: radii.md }]}
      >
        <Icon name="volume-high-outline" tone="textMuted" />
      </Pressable>
    );
  }
  return <Button label={title} accessibilityLabel={label} variant="secondary" onPress={play} />;
}

export function AudioButton({
  url,
  label,
  compact = false,
  title = 'Слушать произношение',
}: Props) {
  if (url === null) {
    return null;
  }
  return <PlayableAudioButton url={url} label={label} compact={compact} title={title} />;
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
