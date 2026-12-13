import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { ProgressBar } from './progress-bar';
import { SPACING } from './theme';

type Props = {
  left: string;
  right?: string;
  value: number;
  accessibilityLabel: string;
};

export function StepHeader({ left, right, value, accessibilityLabel }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.labels}>
        <AppText variant="caption" tone="primary">
          {left}
        </AppText>
        {right ? (
          <AppText variant="caption" tone="muted">
            {right}
          </AppText>
        ) : null}
      </View>
      <ProgressBar value={value} accessibilityLabel={accessibilityLabel} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: SPACING.sm },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
});
