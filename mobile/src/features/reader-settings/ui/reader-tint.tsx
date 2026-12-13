import { StyleSheet, View } from 'react-native';

import { DIM_COLOR, dimOpacity, WARM_TINT_COLOR, warmOpacity } from '../lib/screen-tint';

type Props = {
  brightness: number;
  warmth: number;
};

export function ReaderTint({ brightness, warmth }: Props) {
  return (
    <>
      <View
        testID="reader-warmth"
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: WARM_TINT_COLOR, opacity: warmOpacity(warmth) },
        ]}
      />
      <View
        testID="reader-dim"
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.dim, { opacity: dimOpacity(brightness) }]}
      />
    </>
  );
}

const styles = StyleSheet.create({ dim: { backgroundColor: DIM_COLOR } });
