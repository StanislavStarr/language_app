import { fireEvent, screen } from '@testing-library/react-native';

import { installFakeBackend, phrasalVerb, renderScreen } from '@/shared/testing';

import { PhrasalVerbCardPage } from './phrasal-verb-card-page';
import { PhrasalVerbsPage } from './phrasal-verbs-page';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

const URL = 'GET /api/v1/phrasal-verbs';
const cleanups: (() => void)[] = [];

const VERBS = [
  phrasalVerb(),
  phrasalVerb({
    id: 2,
    lexeme_id: 11,
    expression: 'pick up',
    particle: 'up',
    frequency_rank: 2,
    meanings: [{ id: 101, part_of_speech: 'verb', gloss: 'To lift.', translations: ['поднять'] }],
  }),
  phrasalVerb({
    id: 3,
    lexeme_id: 12,
    expression: 'set up',
    particle: 'up',
    frequency_rank: 3,
    meanings: [{ id: 102, part_of_speech: 'verb', gloss: 'To arrange.', translations: [] }],
  }),
];

async function open(node: React.ReactElement, body: unknown = VERBS) {
  installFakeBackend({ [URL]: { status: 200, body } });
  const view = await renderScreen(node);
  cleanups.push(view.cleanup);
}

afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => {
    cleanup();
  });
  jest.restoreAllMocks();
  mockPush.mockReset();
});

describe('PhrasalVerbsPage', () => {
  it('lists the expressions in the given order with a short meaning', async () => {
    await open(<PhrasalVerbsPage />);

    expect(await screen.findByText('look for')).toBeTruthy();
    expect(screen.getByText('искать')).toBeTruthy();
    expect(screen.getByText('pick up')).toBeTruthy();
    expect(screen.getByText('To arrange.')).toBeTruthy();
  });

  it('counts the particles over the whole list', async () => {
    await open(<PhrasalVerbsPage />);

    expect(await screen.findByRole('button', { name: 'Все · 3' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'up · 2' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'for · 1' })).toBeTruthy();
  });

  it('filters by the particle and by the search text together', async () => {
    await open(<PhrasalVerbsPage />);

    await fireEvent.press(await screen.findByRole('button', { name: 'up · 2' }));
    expect(screen.queryByText('look for')).toBeNull();
    expect(screen.getByText('pick up')).toBeTruthy();
    expect(screen.getByText('set up')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'up · 2' }).props.accessibilityState.selected).toBe(
      true,
    );

    await fireEvent.changeText(screen.getByLabelText('Поиск'), 'подня');
    expect(screen.getByText('pick up')).toBeTruthy();
    expect(screen.queryByText('set up')).toBeNull();
    expect(screen.getByRole('button', { name: 'up · 2' })).toBeTruthy();
  });

  it('says that nothing was found', async () => {
    await open(<PhrasalVerbsPage />);

    await fireEvent.changeText(await screen.findByLabelText('Поиск'), 'zzz');

    expect(screen.getByText('Ничего не найдено.')).toBeTruthy();
  });

  it('opens the card of the tapped expression', async () => {
    await open(<PhrasalVerbsPage />);

    await fireEvent.press(await screen.findByRole('button', { name: 'pick up, поднять' }));

    expect(mockPush).toHaveBeenCalledWith('/phrasal-verbs/2');
  });

  it('shows an empty state without expressions', async () => {
    await open(<PhrasalVerbsPage />, []);

    expect(await screen.findByText('Список пуст')).toBeTruthy();
  });

  it('shows an error with a retry', async () => {
    installFakeBackend({
      [URL]: { status: 500, body: { error: { code: 'internal_error', message: 'x' } } },
    });
    const view = await renderScreen(<PhrasalVerbsPage />);
    cleanups.push(view.cleanup);

    expect(await screen.findByRole('button', { name: 'Повторить' })).toBeTruthy();
  });
});

describe('PhrasalVerbCardPage', () => {
  it('shows the expression, its pronunciation and the meanings', async () => {
    await open(<PhrasalVerbCardPage verbId="1" />);

    expect(await screen.findByText('look for')).toBeTruthy();
    expect(screen.getByText('/lʊk fɔː/')).toBeTruthy();
    expect(screen.getByText('искать')).toBeTruthy();
    expect(screen.getByText('To search.')).toBeTruthy();
  });

  it('shows the definition when a meaning has no translation', async () => {
    await open(<PhrasalVerbCardPage verbId="3" />);

    expect(await screen.findByText('To arrange.')).toBeTruthy();
  });

  it('adds the expression through the ordinary add-word flow', async () => {
    await open(<PhrasalVerbCardPage verbId="2" />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Добавить в словарь' }));

    expect(mockPush).toHaveBeenCalledWith({ pathname: '/add-word', params: { text: 'pick up' } });
  });

  it('says so when the expression is unknown', async () => {
    await open(<PhrasalVerbCardPage verbId="999" />);

    expect(await screen.findByText('Выражение не найдено')).toBeTruthy();
  });
});
