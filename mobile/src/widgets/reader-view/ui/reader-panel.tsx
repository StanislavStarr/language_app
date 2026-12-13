import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { SPACING } from '@/shared/ui';

type Props = {
  edge: 'top' | 'bottom';
  visible: boolean;
  offset: number;
  backgroundColor?: string;
  children: ReactNode;
};

export function ReaderPanel({ edge, visible, offset, backgroundColor, children }: Props) {
  return (
    <View
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      style={[
        styles.panel,
        edge === 'top' ? { top: offset } : { bottom: offset },
        { backgroundColor, opacity: visible ? 1 : 0 },
      ]}
    >
      {children}
    </View>
  );
}

const PANEL_Z_INDEX = 1;

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    zIndex: PANEL_Z_INDEX,
    elevation: PANEL_Z_INDEX,
    left: 0,
    right: 0,
    paddingHorizontal: SPACING.s20,
    paddingVertical: SPACING.xs,
  },
});
