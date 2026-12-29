import type { PlatformOSType } from 'react-native';

const ANDROID_ENGLISH = 'en';
const ENGLISH_WITH_REGION = 'en-US';

export function speechLanguage(os: PlatformOSType): string {
  return os === 'android' ? ANDROID_ENGLISH : ENGLISH_WITH_REGION;
}
