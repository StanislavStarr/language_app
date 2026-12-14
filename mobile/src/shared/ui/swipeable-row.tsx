import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { clampSwipeOffset, shouldStayOpen, useReduceMotion, useSwipeStore } from '@/shared/lib';

import { AppText } from './app-text';
import { useTheme } from './theme';

export const SWIPE_ACTION_WIDTH = 88;
export const SWIPE_GAP = 12;
export const SWIPE_REVEAL = SWIPE_ACTION_WIDTH + SWIPE_GAP;
export const SWIPE_SNAP_MS = 180;

export const SWIPE_CLOSE_LABEL = 'Закрыть действие';

const START_DISTANCE = 8;
const HORIZONTAL_BIAS = 1.5;

type ResponderInput = {
  translate: Animated.Value;
  drag: { start: number };
  rowId: string;
  settle: (open: boolean) => void;
};

function createSwipeResponder({ translate, drag, rowId, settle }: ResponderInput) {
  const positionAfter = (dx: number) => clampSwipeOffset(drag.start + dx, SWIPE_REVEAL);

  return PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) =>
      Math.abs(gesture.dx) > START_DISTANCE &&
      Math.abs(gesture.dx) > Math.abs(gesture.dy) * HORIZONTAL_BIAS,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      translate.stopAnimation((value) => {
        drag.start = value;
      });
      const { openRowId, close } = useSwipeStore.getState();
      if (openRowId !== null && openRowId !== rowId) {
        close(openRowId);
      }
    },
    onPanResponderMove: (_event, gesture) => {
      translate.setValue(positionAfter(gesture.dx));
    },
    onPanResponderRelease: (_event, gesture) => {
      settle(shouldStayOpen(positionAfter(gesture.dx), gesture.vx, SWIPE_REVEAL));
    },
    onPanResponderTerminate: () => {
      settle(shouldStayOpen(positionAfter(0), 0, SWIPE_REVEAL));
    },
  });
}

type Props = {
  rowId: string;
  actionLabel: string;
  actionAccessibilityLabel: string;
  onAction: () => void;
  children: ReactNode;
};

export function SwipeableRow({
  rowId,
  actionLabel,
  actionAccessibilityLabel,
  onAction,
  children,
}: Props) {
  const { colors, radii } = useTheme();
  const reduceMotion = useReduceMotion();
  const openRowId = useSwipeStore((state) => state.openRowId);
  const [translate] = useState(() => new Animated.Value(0));
  const isOpen = openRowId === rowId;

  const animateTo = useCallback(
    (open: boolean) => {
      Animated.timing(translate, {
        toValue: open ? -SWIPE_REVEAL : 0,
        duration: reduceMotion ? 0 : SWIPE_SNAP_MS,
        useNativeDriver: true,
      }).start();
    },
    [translate, reduceMotion],
  );

  const settle = useCallback(
    (open: boolean) => {
      animateTo(open);
      if (open) {
        useSwipeStore.getState().open(rowId);
      } else {
        useSwipeStore.getState().close(rowId);
      }
    },
    [animateTo, rowId],
  );

  const touchRow = useCallback(() => {
    useSwipeStore.getState().touch(rowId);
  }, [rowId]);
  const [drag] = useState(() => ({ start: 0 }));
  const responder = useMemo(
    () => createSwipeResponder({ translate, drag, rowId, settle }),
    [translate, drag, rowId, settle],
  );

  useEffect(() => {
    animateTo(isOpen);
  }, [isOpen, animateTo]);

  useEffect(() => {
    translate.setValue(0);
    return () => {
      useSwipeStore.getState().close(rowId);
    };
  }, [translate, rowId]);

  const actionOpacity = translate.interpolate({
    inputRange: [-SWIPE_REVEAL, -START_DISTANCE, 0],
    outputRange: [1, 1, 0],
    extrapolate: 'clamp',
  });

  return (
    <View onTouchStart={touchRow}>
      <Animated.View
        style={[
          styles.action,
          {
            backgroundColor: colors.dangerSoft,
            borderRadius: radii.md,
            opacity: actionOpacity,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionAccessibilityLabel}
          onPress={() => {
            settle(false);
            onAction();
          }}
          style={styles.actionPress}
        >
          <AppText variant="button" tone="danger">
            {actionLabel}
          </AppText>
        </Pressable>
      </Animated.View>
      <Animated.View
        {...responder.panHandlers}
        testID="swipeable-row-content"
        style={[{ backgroundColor: colors.background, transform: [{ translateX: translate }] }]}
      >
        {children}
        {isOpen ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={SWIPE_CLOSE_LABEL}
            onPress={() => {
              settle(false);
            }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  action: { position: 'absolute', top: 0, bottom: 0, right: 0, width: SWIPE_ACTION_WIDTH },
  actionPress: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
