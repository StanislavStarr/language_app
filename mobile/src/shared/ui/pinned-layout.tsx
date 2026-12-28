import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { SPACING, useTheme } from './theme';

type Props = {
  pinned?: boolean;
  content: ReactNode;
  actions: ReactNode;
};

export function PinnedLayout({ pinned = true, content, actions }: Props) {
  const { spacing } = useTheme();

  if (!pinned) {
    return (
      <>
        {content}
        {actions}
      </>
    );
  }
  return (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {content}
      </ScrollView>
      <View style={[styles.actions, { paddingBottom: spacing.md }]}>{actions}</View>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { gap: SPACING.md, paddingVertical: SPACING.md },
  actions: { gap: SPACING.sm, paddingTop: SPACING.sm },
});
