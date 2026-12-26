import { screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { installFakeBackend, renderScreen, userProfile } from '@/shared/testing';

import { useIsFreePlan } from './use-is-free-plan';

function Probe() {
  return <Text>{useIsFreePlan() ? 'free' : 'not free'}</Text>;
}

const ME = 'GET /api/v1/users/me';
const cleanups: (() => void)[] = [];

async function open(plan: 'free' | 'premium') {
  installFakeBackend({ [ME]: { status: 200, body: userProfile({ plan }) } });
  const view = await renderScreen(<Probe />);
  cleanups.push(view.cleanup);
}

describe('useIsFreePlan', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
  });

  it('is true for the free plan', async () => {
    await open('free');

    await waitFor(() => {
      expect(screen.getByText('free')).toBeOnTheScreen();
    });
  });

  it('is false for a subscriber', async () => {
    await open('premium');

    await waitFor(() => {
      expect(screen.getByText('not free')).toBeOnTheScreen();
    });
  });

  it('does not block anything while the plan is still unknown', async () => {
    installFakeBackend({
      [ME]: { status: 500, body: { error: { code: 'internal_error', message: 'x' } } },
    });
    const view = await renderScreen(<Probe />);
    cleanups.push(view.cleanup);

    expect(screen.getByText('not free')).toBeOnTheScreen();
  });
});
