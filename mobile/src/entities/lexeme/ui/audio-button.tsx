import { useAudioPlayer } from 'expo-audio';
import { Pressable, StyleSheet } from 'react-native';

import { reportUnexpectedError } from '@/shared/api';
import { AppText, BORDER_WIDTH, MIN_TOUCH_TARGET, useTheme } from '@/shared/ui';

type Props = {
  url: string | null;
  label: string;
};

function PlayableAudioButton({ url, label }: { url: string; label: string }) {
  const { colors, radii } = useTheme();
  const player = useAudioPlayer(url);

  const play = () => {
    player
      .seekTo(0)
      .then(() => {
        player.play();
      })
      .catch((error: unknown) => {
        reportUnexpectedError('audio playback failed', error);
      });
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={play}
      style={[styles.button, { borderColor: colors.border, borderRadius: radii.md }]}
    >
      <AppText tone="muted">🔊</AppText>
    </Pressable>
  );
}

export function AudioButton({ url, label }: Props) {
  if (url === null) {
    return null;
  }
  return <PlayableAudioButton url={url} label={label} />;
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderWidth: BORDER_WIDTH,
    height: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    width: MIN_TOUCH_TARGET,
  },
});
