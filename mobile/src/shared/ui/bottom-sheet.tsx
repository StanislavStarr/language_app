import { type ReactNode, useMemo, useState } from 'react';
import {
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { shouldDismissSheet, useReduceMotion } from '@/shared/lib';

import { useTheme } from './theme';
import { useSheetBottomPadding } from './use-sheet-bottom-padding';

const GRABBER_WIDTH = 40;
const GRABBER_HEIGHT = 4;
const GRAB_ZONE_HEIGHT = 28;
const DISMISS_MS = 160;
const SETTLE_MS = 180;
const SHEET_MAX_HEIGHT = '85%';
const SHEET_MIN_HEIGHT = '40%';

type Props = {
  onClose: () => void;
  children: ReactNode;
};

export function BottomSheet({ onClose, children }: Props) {
  const { colors, radii, spacing } = useTheme();
  const reduceMotion = useReduceMotion();
  const [offset] = useState(() => new Animated.Value(0));
  const bottomPadding = useSheetBottomPadding(spacing.md);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderMove: (_event, gesture) => {
          offset.setValue(Math.max(0, gesture.dy));
        },
        onPanResponderRelease: (_event, gesture) => {
          if (shouldDismissSheet(gesture.dy, gesture.vy)) {
            Animated.timing(offset, {
              toValue: Dimensions.get('window').height,
              duration: reduceMotion ? 0 : DISMISS_MS,
              useNativeDriver: true,
            }).start(onClose);
            return;
          }
          Animated.timing(offset, {
            toValue: 0,
            duration: reduceMotion ? 0 : SETTLE_MS,
            useNativeDriver: true,
          }).start();
        },
      }),
    [offset, reduceMotion, onClose],
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior="padding"
        style={[styles.backdrop, { backgroundColor: colors.overlay }]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Закрыть окно"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderTopLeftRadius: radii.r24,
              borderTopRightRadius: radii.r24,
              paddingHorizontal: spacing.md,
              paddingBottom: bottomPadding,
              transform: [{ translateY: offset }],
            },
          ]}
        >
          <View {...responder.panHandlers} testID="bottom-sheet-grabber" style={styles.grabZone}>
            <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          </View>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: SHEET_MAX_HEIGHT, minHeight: SHEET_MIN_HEIGHT },
  grabZone: { height: GRAB_ZONE_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  grabber: { width: GRABBER_WIDTH, height: GRABBER_HEIGHT, borderRadius: GRABBER_HEIGHT / 2 },
});
