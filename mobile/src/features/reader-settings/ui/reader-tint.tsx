import { StyleSheet, View } from 'react-native';

import { WARM_TINT_COLOR, warmOpacity } from '../lib/screen-tint';

type Props = {
  warmth: number;
};

export function ReaderTint({ warmth }: Props) {
  return (
    <View
      testID="reader-warmth"
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: WARM_TINT_COLOR, opacity: warmOpacity(warmth) },
      ]}
    />
  );
}
