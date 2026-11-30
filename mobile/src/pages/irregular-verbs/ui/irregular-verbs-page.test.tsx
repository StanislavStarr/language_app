import type { QueryClient } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { installFakeBackend, renderScreen, studyVerb, verbSession } from '@/shared/testing';

import { IrregularVerbsPage } from './irregular-verbs-page';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

const VERBS_URL = 'GET /api/v1/irregular-verbs';
const ACTIVE_URL = 'GET /api/v1/study-sessions/active';
const NO_ACTIVE = {
  status: 404,
  body: { error: { code: 'study_session_not_found', message: 'x' } },
};
const cleanups: (() => void)[] = [];
let queryClient: QueryClient | null = null;

async function open(active: { status: number; body: unknown } = NO_ACTIVE) {
  const backend = installFakeBackend({
    [VERBS_URL]: {
      status: 200,
      body: [
        studyVerb(),
        studyVerb({
          id: 2,
          base: 'take',
          past_simple: 'took',
          past_participle: 'taken',
          translation: 'брать',
        }),
      ],
    },
    [ACTIVE_URL]: active,
  });
  const view = await renderScreen(<IrregularVerbsPage />);
  cleanups.push(view.cleanup);
  queryClient = view.queryClient;
  return backend;
}

describe('IrregularVerbsPage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockPush.mockReset();
  });

  it('lists the verbs with their three forms and translation', async () => {
    await open();

    expect(await screen.findByText('went')).toBeTruthy();
    ['go', 'gone', 'идти', 'take', 'took', 'taken', 'брать'].forEach((text) => {
      expect(screen.getByText(text)).toBeTruthy();
    });
  });

  it('opens the setup for a verb session', async () => {
    await open();

    await fireEvent.press(await screen.findByRole('button', { name: 'Начать занятие' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/study/setup',
      params: { kind: 'irregular_verbs' },
    });
  });

  it('warns before replacing an unfinished session', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await open({ status: 200, body: verbSession({ id: 'old' }) });
    await screen.findByText('went');
    await waitFor(() => {
      expect(queryClient?.getQueryData(['study-sessions', 'active'])).toBeDefined();
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Начать занятие' }));

    expect(mockPush).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith(
      'Есть незаконченный урок',
      expect.any(String),
      expect.any(Array),
    );
  });
});
