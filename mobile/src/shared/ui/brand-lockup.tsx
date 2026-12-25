import { Image, StyleSheet } from 'react-native';

import lockup from '../../../assets/brand/logo/lockup.png';

const LOCKUP_WIDTH = 240;
const LOCKUP_SOURCE = { width: 720, height: 171 };

export function BrandLockup() {
  return (
    <Image
      source={lockup}
      style={styles.lockup}
      resizeMode="contain"
      accessible
      accessibilityRole="image"
      accessibilityLabel="Riletta"
    />
  );
}

const styles = StyleSheet.create({
  lockup: { width: LOCKUP_WIDTH, maxWidth: '100%', aspectRatio: LOCKUP_SOURCE.width / LOCKUP_SOURCE.height },
});
