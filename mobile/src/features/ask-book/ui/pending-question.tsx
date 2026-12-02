import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, SPACING, useTheme } from '@/shared/ui';

type Props = {
  question: string;
};

export function PendingQuestion({ question }: Props) {
  const { colors, radii } = useTheme();

  return (
    <View style={styles.card}>
      <View style={[styles.question, { backgroundColor: colors.surface, borderRadius: radii.md }]}>
        <AppText>{question}</AppText>
      </View>
      <View accessibilityRole="progressbar" accessibilityLabel="Ищем ответ" style={styles.waiting}>
        <ActivityIndicator color={colors.primary} />
        <AppText tone="muted">Ищем ответ в прочитанной части…</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACING.sm },
  question: { alignSelf: 'flex-end', maxWidth: '85%', padding: SPACING.md },
  waiting: { alignItems: 'center', flexDirection: 'row', gap: SPACING.sm },
});
