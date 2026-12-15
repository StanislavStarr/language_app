import { useMemo } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';

import { Icon, MIN_TOUCH_TARGET } from '@/shared/ui';

import type { DragReorder } from '../model/use-drag-reorder';

type Props = {
  id: string;
  drag: Pick<DragReorder, 'begin' | 'move' | 'end' | 'cancel'>;
};

export function DragHandle({ id, drag }: Props) {
  const { begin, move, end, cancel } = drag;
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          begin(id);
        },
        onPanResponderMove: (_event, gesture) => {
          move(id, gesture.dy, gesture.moveY);
        },
        onPanResponderRelease: () => {
          end(id);
        },
        onPanResponderTerminate: () => {
          cancel(id);
        },
      }),
    [id, begin, move, end, cancel],
  );

  return (
    <View testID={`drag-handle-${id}`} style={styles.handle} {...responder.panHandlers}>
      <Icon name="reorder-three-outline" tone="textMuted" />
    </View>
  );
}

const styles = StyleSheet.create({
  handle: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
