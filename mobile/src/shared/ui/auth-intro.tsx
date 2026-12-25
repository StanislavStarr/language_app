import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { BrandLockup } from './brand-lockup';
import { SPACING } from './theme';

type Props = {
  heading: string;
  text: string;
};

export function AuthIntro({ heading, text }: Props) {
  return (
    <View style={styles.intro}>
      <View style={styles.lockup}>
        <BrandLockup />
      </View>
      <AppText variant="heading">{heading}</AppText>
      <AppText tone="muted">{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { gap: SPACING.sm },
  lockup: { paddingBottom: SPACING.s12 },
});
