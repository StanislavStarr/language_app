import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useActiveStudySession } from '@/entities/study-session';
import { AppText, BORDER_WIDTH, Button, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

import { useAbandonStudySession } from '../api/use-abandon-study-session';
import { confirmAbandonStudy } from './confirm-abandon-study';

export function UnfinishedStudyBanner() {
  const router = useRouter();
  const { colors, radii } = useTheme();
  const { data: active } = useActiveStudySession();
  const [expanded, setExpanded] = useState(true);
  const abandon = useAbandonStudySession();

  if (active === undefined || active === null) {
    return null;
  }
  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Есть незаконченный урок"
        accessibilityState={{ expanded }}
        onPress={() => {
          setExpanded((value) => !value);
        }}
        style={styles.header}
      >
        <AppText>Есть незаконченный урок</AppText>
        <AppText tone="muted">{expanded ? 'Свернуть' : 'Развернуть'}</AppText>
      </Pressable>
      {expanded ? (
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button
              label="Продолжить"
              onPress={() => {
                router.push(`/study/${active.id}`);
              }}
            />
          </View>
          <View style={styles.action}>
            <Button
              label="Прекратить"
              variant="secondary"
              loading={abandon.isPending}
              onPress={() => {
                confirmAbandonStudy(() => {
                  abandon.mutate(active.id);
                });
              }}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1 },
  actions: { flexDirection: 'row', gap: SPACING.sm },
  banner: { borderWidth: BORDER_WIDTH, gap: SPACING.sm, padding: SPACING.md },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: MIN_TOUCH_TARGET,
  },
});
