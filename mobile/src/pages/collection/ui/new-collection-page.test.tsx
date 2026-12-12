import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { installFakeBackend, renderScreen } from '@/shared/testing';

import { NewCollectionPage } from './new-collection-page';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

const CREATED = { id: 'col-9', name: 'Путешествия', description: null, item_count: 0 };
const cleanups: (() => void)[] = [];

async function renderPage() {
  const view = await renderScreen(<NewCollectionPage />);
  cleanups.push(view.cleanup);
}

describe('NewCollectionPage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockReplace.mockReset();
  });

  it('creates the collection and opens it', async () => {
    const backend = installFakeBackend({
      'POST /api/v1/collections': { status: 201, body: CREATED },
    });
    await renderPage();

    await fireEvent.changeText(screen.getByLabelText('Название темы'), '  Путешествия ');
    await fireEvent.press(screen.getByRole('button', { name: 'Создать тему' }));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/collection/col-9');
    });
    expect(backend.callsTo('POST /api/v1/collections')).toEqual([{ name: 'Путешествия' }]);
  });

  it('sends the description once it was added', async () => {
    const backend = installFakeBackend({
      'POST /api/v1/collections': { status: 201, body: CREATED },
    });
    await renderPage();

    await fireEvent.press(screen.getByRole('button', { name: 'Добавить описание' }));
    await fireEvent.changeText(screen.getByLabelText('Название темы'), 'Путешествия');
    await fireEvent.changeText(screen.getByLabelText('Описание'), 'Слова для поездок');
    await fireEvent.press(screen.getByRole('button', { name: 'Создать тему' }));

    await waitFor(() => {
      expect(backend.callsTo('POST /api/v1/collections')).toEqual([
        { name: 'Путешествия', description: 'Слова для поездок' },
      ]);
    });
  });

  it('does not send an empty name', async () => {
    const backend = installFakeBackend({});
    await renderPage();

    await fireEvent.press(screen.getByRole('button', { name: 'Создать тему' }));

    expect(await screen.findByText('Введите название темы')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/collections')).toEqual([]);
  });

  it('shows the server message when the name is already taken', async () => {
    installFakeBackend({
      'POST /api/v1/collections': {
        status: 409,
        body: { error: { code: 'collection_name_taken', message: 'x' } },
      },
    });
    await renderPage();

    await fireEvent.changeText(screen.getByLabelText('Название темы'), 'Путешествия');
    await fireEvent.press(screen.getByRole('button', { name: 'Создать тему' }));

    expect(await screen.findByText(/уже есть/i)).toBeOnTheScreen();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
