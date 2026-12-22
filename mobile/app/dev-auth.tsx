import { Redirect } from 'expo-router';

import { DevAuthPreview } from '@/app';

export default function DevAuthRoute() {
  return __DEV__ ? <DevAuthPreview /> : <Redirect href="/" />;
}
