import { useEffect, useMemo, useState } from 'react';
import { type LayoutChangeEvent, PanResponder, StyleSheet, View } from 'react-native';

import type { SliderRange } from '@/shared/lib';
import { AppText, Icon, type IconName, SPACING, useTheme } from '@/shared/ui';

import { EDGE_ZONE_WIDTH } from '../config/edge-zone';
import { valueFromVerticalDrag } from '../lib/edge-drag';

const PERCENT = 100;

type Props = {
  side: 'left' | 'right';
  top: number;
  bottom: number;
  value: number | null;
  range: SliderRange;
  label: string;
  icon: IconName;
  onChange: (value: number) => void;
};

type DragState = { latest: number | null; start: number };

function track(drag: DragState, value: number | null) {
  drag.latest = value;
}

type ResponderInput = {
  drag: DragState;
  height: number;
  range: SliderRange;
  onChange: (value: number) => void;
  onShow: (value: number | null) => void;
};

function createZoneResponder({ drag, height, range, onChange, onShow }: ResponderInput) {
  return PanResponder.create({
    onStartShouldSetPanResponder: () => drag.latest !== null,
    onMoveShouldSetPanResponder: () => drag.latest !== null,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      drag.start = drag.latest ?? range.min;
      onShow(drag.start);
    },
    onPanResponderMove: (_event, gesture) => {
      if (height <= 0) {
        return;
      }
      const next = valueFromVerticalDrag(drag.start, gesture.dy, height, range);
      onShow(next);
      onChange(next);
    },
    onPanResponderRelease: () => {
      onShow(null);
    },
    onPanResponderTerminate: () => {
      onShow(null);
    },
  });
}

export function EdgeGestureZone({ side, top, bottom, value, range, label, icon, onChange }: Props) {
  const { colors, radii } = useTheme();
  const [height, setHeight] = useState(0);
  const [drag] = useState<DragState>({ latest: value, start: 0 });
  const [shownValue, setShownValue] = useState<number | null>(null);

  useEffect(() => {
    track(drag, value);
  }, [drag, value]);

  const responder = useMemo(
    () => createZoneResponder({ drag, height, range, onChange, onShow: setShownValue }),
    [drag, height, range, onChange],
  );

  return (
    <>
      <View
        testID={`edge-zone-${side}`}
        style={[styles.zone, { top, bottom, [side]: 0 }]}
        onLayout={(event: LayoutChangeEvent) => {
          setHeight(event.nativeEvent.layout.height);
        }}
        {...responder.panHandlers}
      />
      {shownValue === null ? null : (
        <View pointerEvents="none" style={styles.hudLayer}>
          <View
            accessibilityLiveRegion="polite"
            accessibilityLabel={`${label} ${String(Math.round(shownValue * PERCENT))}%`}
            style={[
              styles.hud,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radii.r24,
              },
            ]}
          >
            <Icon name={icon} tone="primary" />
            <AppText variant="title">{`${String(Math.round(shownValue * PERCENT))}%`}</AppText>
          </View>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  zone: { position: 'absolute', width: EDGE_ZONE_WIDTH },
  hudLayer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  hud: {
    alignItems: 'center',
    borderWidth: 1,
    flexDirection: 'row',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
});
