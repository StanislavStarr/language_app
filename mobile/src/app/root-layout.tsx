import { StatusBar } from 'expo-status-bar';

import { SwipeDismissArea } from '@/shared/ui';
import { NoticeHost } from '@/widgets/notice-host';
import { ServerWakeBanner } from '@/widgets/server-wake-banner';

import { AppProviders } from './app-providers';
import { configureApiAuthorization } from './configure-api-authorization';
import { FontGate } from './font-gate';
import { ProfileGate } from './profile-gate';
import { RootNavigator } from './root-navigator';
import { SessionCacheReset } from './session-cache-reset';
import { SessionGate } from './session-gate';

configureApiAuthorization();

export function RootLayout() {
  return (
    <AppProviders>
      <FontGate>
        <StatusBar style="dark" />
        <ServerWakeBanner />
        <SessionCacheReset />
        <SessionGate>
          <ProfileGate>
            <SwipeDismissArea>
              <RootNavigator />
            </SwipeDismissArea>
          </ProfileGate>
        </SessionGate>
        <NoticeHost />
      </FontGate>
    </AppProviders>
  );
}
