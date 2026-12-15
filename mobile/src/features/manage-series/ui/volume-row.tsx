import { useEffect, useLayoutEffect, useState } from 'react';
import { type AccessibilityActionEvent, Animated, StyleSheet, View } from 'react-native';

import { BookCover } from '@/entities/book';
import { useReduceMotion } from '@/shared/lib';
import { AppText, Card, SPACING, SwipeableRow } from '@/shared/ui';

import { rowShift } from '../lib/drag-reorder';
import type { DragReorder } from '../model/use-drag-reorder';
import { DragHandle } from './drag-handle';

const SHIFT_MS = 140;
const LIFT_MS = 120;
const LIFT_SCALE = 1.04;
const MOVE_UP = 'moveUp';
const MOVE_DOWN = 'moveDown';

export type EditorBook = {
  id: string;
  title: string;
  author: string | null;
  has_cover: boolean;
};

type Props = {
  id: string;
  index: number;
  count: number;
  book: EditorBook | undefined;
  drag: DragReorder;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
};

export function VolumeRow({ id, index, count, book, drag, onRemove, onMoveUp, onMoveDown }: Props) {
  const reduceMotion = useReduceMotion();
  const [offset] = useState(() => new Animated.Value(0));
  const [lift] = useState(() => new Animated.Value(0));
  const { active, dragY } = drag;
  const dragging = active !== null;
  const lifted = active?.id === id;
  const shift = active === null ? 0 : rowShift(index, active.from, active.to, active.step);
  const title = book?.title ?? '';
  const author = book?.author ?? null;

  useLayoutEffect(() => {
    if (!dragging || reduceMotion) {
      offset.setValue(shift);
      return;
    }
    Animated.timing(offset, {
      toValue: shift,
      duration: SHIFT_MS,
      useNativeDriver: false,
    }).start();
  }, [dragging, reduceMotion, shift, offset]);

  useEffect(() => {
    Animated.timing(lift, {
      toValue: lifted ? 1 : 0,
      duration: reduceMotion ? 0 : LIFT_MS,
      useNativeDriver: false,
    }).start();
  }, [lifted, reduceMotion, lift]);

  const scale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, LIFT_SCALE] });
  const actions = [
    ...(index > 0 ? [{ name: MOVE_UP, label: 'Выше' }] : []),
    ...(index < count - 1 ? [{ name: MOVE_DOWN, label: 'Ниже' }] : []),
  ];
  const onAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === MOVE_UP) {
      onMoveUp();
    } else if (event.nativeEvent.actionName === MOVE_DOWN) {
      onMoveDown();
    }
  };

  return (
    <View
      testID={`volume-${id}`}
      onLayout={(event) => {
        drag.measure(id, event.nativeEvent.layout);
      }}
      style={lifted ? styles.lifted : null}
    >
      <Animated.View style={{ transform: [{ translateY: lifted ? dragY : offset }] }}>
        <Animated.View style={{ transform: [{ scale }] }}>
          <SwipeableRow
            rowId={id}
            actionLabel="Удалить"
            actionAccessibilityLabel={`Убрать: ${title}`}
            onAction={onRemove}
          >
            <Card lifted={lifted}>
              <View style={styles.content}>
                <View
                  accessible
                  accessibilityLabel={`${String(index + 1)}. ${title}${author === null ? '' : `, ${author}`}`}
                  accessibilityActions={actions}
                  onAccessibilityAction={onAction}
                  style={styles.summary}
                >
                  <BookCover title={title} compact coverOf={book} />
                  <View style={styles.text}>
                    <AppText variant="button">{`${String(index + 1)} · ${title}`}</AppText>
                    {author === null ? null : (
                      <AppText variant="caption" tone="muted">
                        {author}
                      </AppText>
                    )}
                  </View>
                </View>
                <DragHandle id={id} drag={drag} />
              </View>
            </Card>
          </SwipeableRow>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  lifted: { zIndex: 1, elevation: SPACING.sm },
  content: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  summary: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  text: { flex: 1, gap: SPACING.xs },
});
