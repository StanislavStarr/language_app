import { StyleSheet } from 'react-native';

import { SPACING } from '@/shared/ui';

export const styles = StyleSheet.create({
  footer: { gap: SPACING.xs },
  stat: { flex: 1 },
  stats: { flexDirection: 'row', gap: SPACING.s12 },
});
