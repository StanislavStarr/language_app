import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { shouldDismissNotice } from '@/shared/lib';

import { AppText } from './app-text';
import { MIN_TOUCH_TARGET, SPACING, useTheme } from './theme';

export const NOTICE_ENTER_MS = 180;
export const NOTICE_EXIT_MS = 160;

const ACTION_WIDTH = 112;
const RAIL_HEIGHT = 4;
const SLIDE_DISTANCE = 8;
const START_DISTANCE = 8;
const SETTLE_MS = 120;
const FULL_RAIL = 1;
const MS_PER_SECOND = 1000;

type Props = {
  message: string;
  durationMs: number;
  leaving: boolean;
  reduceMotion: boolean;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
};

export function BottomNotice({
  message,
  durationMs,
  leaving,
  reduceMotion,
  actionLabel,
  onAction,
  onDismiss,
}: Props) {
  const { colors, radii, spacing } = useTheme();
  const [appear] = useState(() => new Animated.Value(0));
  const [rail] = useState(() => new Animated.Value(FULL_RAIL));

  useEffect(() => {
    const animation = Animated.timing(appear, {
      toValue: leaving ? 0 : 1,
      duration: leaving ? NOTICE_EXIT_MS : NOTICE_ENTER_MS,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    animation.start();
    return () => {
      animation.stop();
    };
  }, [appear, leaving]);

  useEffect(() => {
    const seconds = Math.max(Math.round(durationMs / MS_PER_SECOND), 1);
    const animation = Animated.timing(rail, {
      toValue: 0,
      duration: durationMs,
      easing: reduceMotion ? (t) => Math.floor(t * seconds) / seconds : Easing.linear,
      useNativeDriver: false,
    });
    animation.start();
    return () => {
      animation.stop();
    };
  }, [rail, durationMs, reduceMotion]);

  const [drag] = useState(() => new Animated.ValueXY());
  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          onDismiss !== undefined &&
          (Math.abs(gesture.dx) > START_DISTANCE || gesture.dy > START_DISTANCE),
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_event, gesture) => {
          drag.setValue({ x: gesture.dx, y: Math.max(0, gesture.dy) });
        },
        onPanResponderRelease: (_event, gesture) => {
          if (shouldDismissNotice(gesture)) {
            onDismiss?.();
            return;
          }
          Animated.timing(drag, {
            toValue: { x: 0, y: 0 },
            duration: SETTLE_MS,
            useNativeDriver: true,
          }).start();
        },
        onPanResponderTerminate: () => {
          drag.setValue({ x: 0, y: 0 });
        },
      }),
    [drag, onDismiss],
  );
  const slide = appear.interpolate({ inputRange: [0, 1], outputRange: [SLIDE_DISTANCE, 0] });
  const hasAction = actionLabel !== undefined && onAction !== undefined;

  return (
    <Animated.View
      {...responder.panHandlers}
      testID="bottom-notice"
      accessibilityLiveRegion="polite"
      style={[
        styles.notice,
        {
          backgroundColor: colors.dark,
          borderRadius: radii.r16,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.s12,
          opacity: appear,
          transform: [
            { translateX: drag.x },
            { translateY: reduceMotion ? drag.y : Animated.add(slide, drag.y) },
          ],
        },
      ]}
    >
      <Pressable
        accessible={false}
        onPress={onDismiss}
        disabled={onDismiss === undefined}
        style={styles.content}
      >
        <View style={[styles.row, { gap: spacing.s12 }]}>
          <View style={styles.message}>
            <AppText tone="inverse">{message}</AppText>
          </View>
          {hasAction ? (
            <Pressable
              accessibilityRole="button"
              onPress={onAction}
              style={[
                styles.action,
                { backgroundColor: colors.primarySoft, borderRadius: radii.md },
              ]}
            >
              <AppText variant="button" tone="primary">
                {actionLabel}
              </AppText>
            </Pressable>
          ) : null}
        </View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.track, { backgroundColor: colors.textMuted, borderRadius: radii.sm }]}
        >
          <Animated.View
            style={[
              styles.remaining,
              {
                backgroundColor: colors.primarySoft,
                borderRadius: radii.sm,
                width: rail.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
              },
            ]}
          />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  notice: { alignSelf: 'stretch' },
  content: { gap: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH_TARGET },
  message: { flex: 1, paddingVertical: SPACING.xs },
  action: {
    width: ACTION_WIDTH,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { height: RAIL_HEIGHT, overflow: 'hidden' },
  remaining: { height: RAIL_HEIGHT },
});
