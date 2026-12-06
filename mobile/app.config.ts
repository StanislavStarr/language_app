import type { ExpoConfig } from 'expo/config';

const APP_ID = 'com.stanislavstarr.englishreader';
const EAS_PROJECT_ID = 'fbb6f51c-2039-40c4-baf0-18771902fb14';

export function buildUpdatesConfig(projectId: string): Partial<ExpoConfig> {
  return projectId
    ? {
        updates: { url: `https://u.expo.dev/${projectId}` },
        extra: { eas: { projectId } },
      }
    : {};
}

const config: ExpoConfig = {
  name: 'English Reader',
  slug: 'stan',
  owner: 'stanislavsinitsyns-team',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  scheme: 'english-reader',
  runtimeVersion: { policy: 'appVersion' },
  ios: {
    bundleIdentifier: APP_ID,
    supportsTablet: true,
  },
  android: {
    package: APP_ID,
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    ['expo-router', { root: 'app' }],
    'expo-secure-store',
    'expo-splash-screen',
    'expo-font',
    'expo-updates',
  ],
  ...buildUpdatesConfig(EAS_PROJECT_ID),
};

export default config;
