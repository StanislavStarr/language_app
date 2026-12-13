import { useMemo, useState } from 'react';
import { type LayoutChangeEvent, PanResponder, StyleSheet, View } from 'react-native';

import { shareOfRange, type SliderRange, snapToStep, valueFromOffset } from '@/shared/lib';

import { MIN_TOUCH_TARGET, useTheme } from './theme';

const TRACK_HEIGHT = 6;
const THUMB_SIZE = 28;
const THUMB_BORDER = 3;
const PERCENT = 100;

type ResponderInput = {
  drag: { start: number };
  width: number;
  range: SliderRange;
  onChange: (value: number) => void;
};

function createSliderResponder({ drag, width, range, onChange }: ResponderInput) {
  return PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: (_event, gesture) =>
      Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (event) => {
      drag.start = event.nativeEvent.locationX;
      onChange(valueFromOffset(drag.start, width, range));
    },
    onPanResponderMove: (_event, gesture) => {
      onChange(valueFromOffset(drag.start + gesture.dx, width, range));
    },
  });
}

type Props = SliderRange & {
  label: string;
  value: number;
  onChange: (value: number) => void;
};

export function Slider({ label, value, min, max, step, onChange }: Props) {
  const { colors, radii } = useTheme();
  const [width, setWidth] = useState(0);
  const [drag] = useState({ start: 0 });
  const range = useMemo(() => ({ min, max, step }), [min, max, step]);
  const share = shareOfRange(value, range);

  const responder = useMemo(
    () => createSliderResponder({ drag, width, range, onChange }),
    [drag, width, range, onChange],
  );

  const adjust = (direction: 1 | -1) => {
    onChange(snapToStep(value + direction * step, range));
  };

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: `${String(Math.round(share * PERCENT))}%` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => {
        adjust(nativeEvent.actionName === 'increment' ? 1 : -1);
      }}
      style={styles.touchArea}
      onLayout={(event: LayoutChangeEvent) => {
        setWidth(event.nativeEvent.layout.width);
      }}
      {...responder.panHandlers}
    >
      <View
        pointerEvents="none"
        style={[styles.track, { backgroundColor: colors.disabled, borderRadius: radii.r32 }]}
      >
        <View
          style={[
            styles.fill,
            {
              width: `${String(share * 100)}%`,
              backgroundColor: colors.primary,
              borderRadius: radii.r32,
            },
          ]}
        />
      </View>
      <View
        pointerEvents="none"
        style={[
          styles.thumb,
          {
            left: share * Math.max(0, width - THUMB_SIZE),
            backgroundColor: colors.primary,
            borderColor: colors.surface,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  touchArea: { height: MIN_TOUCH_TARGET, justifyContent: 'center' },
  track: { height: TRACK_HEIGHT, overflow: 'hidden' },
  fill: { height: TRACK_HEIGHT },
  thumb: {
    position: 'absolute',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    borderWidth: THUMB_BORDER,
  },
});
