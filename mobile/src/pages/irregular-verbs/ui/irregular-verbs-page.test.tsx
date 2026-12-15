import type { QueryClient } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { installFakeBackend, renderScreen, studyVerb, verbSession } from '@/shared/testing';

import { IrregularVerbsPage } from './irregular-verbs-page';
import { VerbCardPage } from './verb-card-page';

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
        studyVerb({
          id: 3,
          base: 'put',
          past_simple: 'put',
          past_participle: 'put',
          form_pattern: 'AAA',
          translation: 'класть',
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

    expect(await screen.findByText('go · went · gone')).toBeTruthy();
    expect(screen.getByText('идти')).toBeTruthy();
    expect(screen.getByText('take · took · taken')).toBeTruthy();
    expect(screen.getByText('брать')).toBeTruthy();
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
    await open({ status: 200, body: verbSession({ id: 'old' }) });
    await screen.findByText('go · went · gone');
    await waitFor(() => {
      expect(queryClient?.getQueryData(['study-sessions', 'active'])).toBeDefined();
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Начать занятие' }));

    expect(mockPush).not.toHaveBeenCalled();
    expect(await screen.findByText('Есть незаконченный урок')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Начать новый' })).toBeOnTheScreen();
  });

  it('opens the card of the tapped verb', async () => {
    await open();

    await fireEvent.press(
      await screen.findByRole('button', { name: 'take · took · taken, брать' }),
    );

    expect(mockPush).toHaveBeenCalledWith('/irregular-verbs/2');
  });

  it('filters the list by a form or by the translation', async () => {
    await open();

    await fireEvent.changeText(await screen.findByLabelText('Поиск'), 'брат');

    expect(screen.getByText('take · took · taken')).toBeTruthy();
    expect(screen.queryByText('go · went · gone')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Поиск'), 'zzz');
    expect(screen.getByText('Ничего не найдено.')).toBeTruthy();
  });
});

describe('IrregularVerbsPage form filter', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
  });

  async function choose(label: string) {
    await fireEvent.press(await screen.findByRole('button', { name: label }));
  }

  it('starts with every verb and "Все" selected', async () => {
    await open();

    expect(await screen.findByText('put · put · put')).toBeTruthy();
    expect(screen.getByText('go · went · gone')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Все · 3' }).props.accessibilityState.selected).toBe(
      true,
    );
  });

  it('shows how many verbs each chip holds and keeps the numbers while searching', async () => {
    await open();

    await screen.findByText('put · put · put');
    ['Все · 3', 'AAA · 1', 'ABB · 0', 'ABA · 0', 'ABC · 2'].forEach((name) => {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    });
    await fireEvent.changeText(screen.getByLabelText('Поиск'), 'брат');

    expect(screen.getByRole('button', { name: 'Все · 3' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'ABC · 2' })).toBeOnTheScreen();
  });

  it('keeps only the verbs of the chosen pattern and marks the chip', async () => {
    await open();

    await choose('AAA · 1');

    expect(screen.getByText('put · put · put')).toBeTruthy();
    expect(screen.queryByText('go · went · gone')).toBeNull();
    expect(screen.getByRole('button', { name: 'AAA · 1' }).props.accessibilityState.selected).toBe(
      true,
    );
    expect(screen.getByRole('button', { name: 'Все · 3' }).props.accessibilityState.selected).toBe(
      false,
    );
  });

  it('returns the whole list with "Все"', async () => {
    await open();
    await choose('AAA · 1');

    await choose('Все · 3');

    expect(screen.getByText('go · went · gone')).toBeTruthy();
    expect(screen.getByText('take · took · taken')).toBeTruthy();
    expect(screen.getByText('put · put · put')).toBeTruthy();
  });

  it('works together with the text search', async () => {
    await open();
    await choose('ABC · 2');

    await fireEvent.changeText(screen.getByLabelText('Поиск'), 'брат');

    expect(screen.getByText('take · took · taken')).toBeTruthy();
    expect(screen.queryByText('go · went · gone')).toBeNull();
    expect(screen.queryByText('put · put · put')).toBeNull();
  });

  it('says so when no verb has the chosen pattern', async () => {
    await open();

    await choose('ABB · 0');

    expect(screen.getByText('Ничего не найдено.')).toBeTruthy();
  });
});

describe('VerbCardPage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
  });

  async function openCard(verbId: string) {
    installFakeBackend({ [VERBS_URL]: { status: 200, body: [studyVerb()] } });
    const view = await renderScreen(<VerbCardPage verbId={verbId} />);
    cleanups.push(view.cleanup);
  }

  it('shows the three forms of the verb', async () => {
    await openCard('1');

    expect(await screen.findByText('идти')).toBeTruthy();
    ['Base', 'Past Simple', 'Past Participle', 'go', 'went', 'gone'].forEach((text) => {
      expect(screen.getByText(text)).toBeTruthy();
    });
  });

  it('says when the verb does not exist', async () => {
    await openCard('404');

    expect(await screen.findByText('Глагол не найден')).toBeTruthy();
  });
});
