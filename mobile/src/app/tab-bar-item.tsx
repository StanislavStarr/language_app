import { StyleSheet, View } from 'react-native';

import { AppText, Icon, type IconName, useTheme } from '@/shared/ui';

type Props = {
  icon: IconName;
  label: string;
  focused: boolean;
};

export function TabBarItem({ icon, label, focused }: Props) {
  const { colors, radii, spacing } = useTheme();

  return (
    <View
      style={[
        styles.item,
        {
          backgroundColor: focused ? colors.primarySoft : 'transparent',
          borderRadius: radii.md,
          padding: spacing.xs,
        },
      ]}
    >
      <Icon name={icon} tone={focused ? 'primary' : 'textMuted'} />
      <AppText variant="caption" tone={focused ? 'primary' : 'muted'}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
});
