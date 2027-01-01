import type { ExpoConfig } from 'expo/config';

const APP_ID = 'com.stanislavstarr.englishreader';
const EAS_PROJECT_ID = 'fbb6f51c-2039-40c4-baf0-18771902fb14';
const BRAND_COLOR = '#7552C8';
const SPLASH_IMAGE_WIDTH = 288;

export const splashScreenOptions = {
  image: './assets/brand/icon/foreground.png',
  backgroundColor: BRAND_COLOR,
  imageWidth: SPLASH_IMAGE_WIDTH,
} as const;

export function buildUpdatesConfig(projectId: string): Partial<ExpoConfig> {
  return projectId
    ? {
        updates: { url: `https://u.expo.dev/${projectId}` },
        extra: { eas: { projectId } },
      }
    : {};
}

const config: ExpoConfig = {
  name: 'Riletta',
  slug: 'stan',
  owner: 'stanislavsinitsyns-team',
  version: '1.2.0',
  orientation: 'portrait',
  icon: './assets/brand/icon/icon.png',
  userInterfaceStyle: 'light',
  scheme: 'english-reader',
  runtimeVersion: { policy: 'appVersion' },
  ios: {
    bundleIdentifier: APP_ID,
    supportsTablet: true,
    infoPlist: {
      NSAppTransportSecurity: {
        NSAllowsArbitraryLoads: false,
        NSAllowsLocalNetworking: true,
      },
    },
  },
  android: {
    package: APP_ID,
    adaptiveIcon: {
      backgroundColor: BRAND_COLOR,
      foregroundImage: './assets/brand/icon/foreground.png',
      monochromeImage: './assets/brand/icon/monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ],
  },
  web: {
    favicon: './assets/brand/icon/favicon.png',
  },
  plugins: [
    ['expo-router', { root: 'app' }],
    ['expo-secure-store', { faceIDPermission: false }],
    ['expo-splash-screen', splashScreenOptions],
    'expo-font',
    'expo-updates',
  ],
  ...buildUpdatesConfig(EAS_PROJECT_ID),
};

export default config;
