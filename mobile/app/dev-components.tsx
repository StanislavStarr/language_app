import { Redirect } from 'expo-router';

import { DevShowcasePage } from '@/pages/dev-showcase';

export default function DevComponentsRoute() {
  return __DEV__ ? <DevShowcasePage /> : <Redirect href="/" />;
}
