import { StyleSheet, View } from 'react-native';

import { AppText, Button, SPACING } from '@/shared/ui';

type Props = {
  prompt: string;
  actionLabel: string;
  onPress: () => void;
};

export function AuthSwitch({ prompt, actionLabel, onPress }: Props) {
  return (
    <View style={styles.row}>
      <AppText variant="caption" tone="muted">
        {prompt}
      </AppText>
      <Button label={actionLabel} variant="link" onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.xs },
});
