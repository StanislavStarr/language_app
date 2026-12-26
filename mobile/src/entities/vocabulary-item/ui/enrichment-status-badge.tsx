import { StyleSheet, View } from 'react-native';

import { AppText, BORDER_WIDTH, useTheme } from '@/shared/ui';

import { ENRICHMENT_STATUS_LABEL } from '../lib/enrichment-status';
import type { EnrichmentStatus } from '../model/types';

type Props = {
  status: EnrichmentStatus;
};

export function EnrichmentStatusBadge({ status }: Props) {
  const { colors, radii, spacing } = useTheme();
  if (status === 'pending') {
    return null;
  }
  const borderColor =
    status === 'ready' ? colors.primary : status === 'failed' ? colors.danger : colors.border;

  return (
    <View
      accessible
      accessibilityLabel={`Карточка: ${ENRICHMENT_STATUS_LABEL[status]}`}
      style={[styles.badge, { borderColor, borderRadius: radii.md, paddingHorizontal: spacing.sm }]}
    >
      <AppText variant="caption" tone={status === 'failed' ? 'danger' : 'muted'}>
        {ENRICHMENT_STATUS_LABEL[status]}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderWidth: BORDER_WIDTH },
});
