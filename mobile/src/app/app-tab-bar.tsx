import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type IconName, TAB_BAR_HEIGHT, useTheme } from '@/shared/ui';

import { TabBarItem } from './tab-bar-item';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TAB_ICONS: Record<string, IconName> = {
  index: 'book-outline',
  vocabulary: 'journal-outline',
  profile: 'person-outline',
};

const FALLBACK_ICON: IconName = 'ellipse-outline';

export function AppTabBar({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const { colors, spacing } = useTheme();
  const { bottom } = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bar,
        {
          height: TAB_BAR_HEIGHT + bottom,
          paddingBottom: bottom,
          paddingHorizontal: spacing.s12,
          paddingTop: spacing.sm,
          backgroundColor: colors.surface,
          gap: spacing.xs,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const label = descriptors[route.key]?.options.title ?? route.name;

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
            onPress={() => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) {
                navigateToTab(route.key);
              }
            }}
            style={styles.tab}
          >
            <TabBarItem
              icon={TAB_ICONS[route.name] ?? FALLBACK_ICON}
              label={label}
              focused={focused}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row' },
  tab: { flex: 1 },
});
