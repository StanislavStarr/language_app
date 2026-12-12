import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { Button } from './button';
import { BORDER_WIDTH, useTheme } from './theme';

export type FeedbackKind = 'empty' | 'error' | 'loading';

type Props = {
  kind: FeedbackKind;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function Feedback({ kind, title, message, actionLabel, onAction }: Props) {
  const { colors, radii, spacing } = useTheme();
  const loading = kind === 'loading';
  const card = [
    styles.card,
    {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.r24,
      padding: spacing.s20,
      gap: spacing.s12,
    },
    loading && styles.centered,
  ];
  const body = (
    <>
      {loading ? <ActivityIndicator color={colors.primary} /> : null}
      <View
        accessible={kind === 'error'}
        accessibilityRole={kind === 'error' ? 'alert' : undefined}
      >
        <AppText variant="title" tone={kind === 'error' ? 'danger' : 'default'}>
          {title}
        </AppText>
      </View>
      {message ? <AppText tone="muted">{message}</AppText> : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} variant="secondary" onPress={onAction} />
      ) : null}
    </>
  );

  if (loading) {
    return (
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={message ? `${title}. ${message}` : title}
        style={card}
      >
        {body}
      </View>
    );
  }

  return <View style={card}>{body}</View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: BORDER_WIDTH, alignSelf: 'stretch' },
  centered: { alignItems: 'center' },
});
