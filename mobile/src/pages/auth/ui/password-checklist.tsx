import { StyleSheet, View } from 'react-native';

import type { PasswordHint } from '@/entities/session';
import { AppText, Icon, SPACING } from '@/shared/ui';

type Props = {
  hints: readonly PasswordHint[];
  highlightUnmet: boolean;
};

function unmetTone(highlight: boolean): 'danger' | 'textMuted' {
  return highlight ? 'danger' : 'textMuted';
}

function textTone(highlight: boolean): 'danger' | 'muted' {
  return highlight ? 'danger' : 'muted';
}

export function PasswordChecklist({ hints, highlightUnmet }: Props) {
  return (
    <View style={styles.list} accessibilityLabel="Требования к паролю">
      {hints.map((hint) => (
        <View
          key={hint.requirement}
          style={styles.row}
          accessible
          accessibilityLabel={`${hint.label}: ${hint.met ? 'выполнено' : 'не выполнено'}`}
        >
          <Icon
            name={hint.met ? 'checkmark-circle' : 'ellipse-outline'}
            size={18}
            tone={hint.met ? 'green' : unmetTone(highlightUnmet)}
          />
          <AppText variant="caption" tone={hint.met ? 'green' : textTone(highlightUnmet)}>
            {hint.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACING.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
});
