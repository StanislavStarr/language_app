import { Tabs } from 'expo-router';

import { AppTabBar } from './app-tab-bar';

export function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <AppTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: 'Библиотека' }} />
      <Tabs.Screen name="vocabulary" options={{ title: 'Словарь' }} />
      <Tabs.Screen name="profile" options={{ title: 'Профиль' }} />
    </Tabs>
  );
}
