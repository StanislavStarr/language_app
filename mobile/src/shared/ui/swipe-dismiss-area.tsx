import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSwipeStore } from '@/shared/lib';

type Props = {
  children: ReactNode;
};

function closeOnOutsideTouch() {
  useSwipeStore.getState().closeOnOutsideTouch();
}

export function SwipeDismissArea({ children }: Props) {
  return (
    <View testID="swipe-dismiss-area" onTouchStart={closeOnOutsideTouch} style={styles.area}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ area: { flex: 1 } });
