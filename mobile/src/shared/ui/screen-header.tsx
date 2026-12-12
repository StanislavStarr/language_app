import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { SPACING } from './theme';

type Props = {
  title: string;
  right?: ReactNode;
};

export function ScreenHeader({ title, right }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.title}>
        <AppText variant="heading">{title}</AppText>
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  title: { flex: 1 },
});
