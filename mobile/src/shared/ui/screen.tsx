import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';

import { closeOpenSwipeRow } from '@/shared/lib';

import { SPACING, useTheme } from './theme';
import type { Scroller } from './use-scroller';

type Props = {
  children: ReactNode;
  scrollable?: boolean;
  footer?: ReactNode;
  insideTabs?: boolean;
  scroller?: Scroller;
};

const TAB_SCREEN_EDGES: readonly Edge[] = ['top', 'left', 'right'];
const SCROLL_EVENT_THROTTLE = 16;
const ALL_EDGES: readonly Edge[] = ['top', 'left', 'right', 'bottom'];

export function Screen({
  children,
  scrollable = false,
  footer,
  insideTabs = false,
  scroller,
}: Props) {
  const { colors, spacing } = useTheme();

  return (
    <SafeAreaView
      edges={insideTabs ? TAB_SCREEN_EDGES : ALL_EDGES}
      style={[
        styles.screen,
        { backgroundColor: colors.background, paddingHorizontal: spacing.s20 },
      ]}
    >
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scrollable ? (
          <ScrollView
            ref={scroller?.ref}
            style={styles.screen}
            scrollEnabled={scroller?.enabled ?? true}
            scrollEventThrottle={SCROLL_EVENT_THROTTLE}
            onScroll={scroller?.onScroll}
            onLayout={scroller?.onLayout}
            onContentSizeChange={scroller?.onContentSizeChange}
            contentContainerStyle={[styles.scrollContent, footer ? styles.withFooter : null]}
            keyboardShouldPersistTaps="handled"
            onScrollBeginDrag={closeOpenSwipeRow}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.screen, styles.content]}>{children}</View>
        )}
        {footer ? (
          <View style={[styles.footer, { paddingBottom: spacing.md }]}>{footer}</View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingVertical: SPACING.md },
  scrollContent: { gap: SPACING.md, paddingTop: SPACING.md, paddingBottom: SPACING.xl },
  withFooter: { paddingBottom: 0 },
  footer: { paddingTop: SPACING.sm },
});
