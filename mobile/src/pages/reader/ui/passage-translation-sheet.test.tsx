import { screen, waitFor } from '@testing-library/react-native';

import { USAGE_LIMIT_NOTICE } from '@/shared/api';
import { useNoticeStore } from '@/shared/lib';
import { installFakeBackend, renderScreen } from '@/shared/testing';

import { PassageTranslationSheet } from './passage-translation-sheet';

const TRANSLATE = 'POST /api/v1/lexemes/translate';
const TARGET = { bookId: 'b1', paragraphId: 4, charStart: 0, charEnd: 20 };
const cleanups: (() => void)[] = [];

async function open(onClose = jest.fn()) {
  const view = await renderScreen(<PassageTranslationSheet target={TARGET} onClose={onClose} />);
  cleanups.push(view.cleanup);
  return onClose;
}

describe('PassageTranslationSheet', () => {
  beforeEach(() => {
    useNoticeStore.setState({ notice: null, queue: [] });
  });

  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
  });

  it('shows the translation', async () => {
    installFakeBackend({
      [TRANSLATE]: {
        status: 200,
        body: { text: 'a bank', translation: 'банк', context_sentence: null },
      },
    });
    await open();

    expect(await screen.findByText('банк')).toBeOnTheScreen();
    expect(screen.getByText('ОРИГИНАЛ')).toBeOnTheScreen();
    expect(screen.getByText('a bank')).toBeOnTheScreen();
  });

  it('closes with a toast instead of an error when the daily limit is over', async () => {
    installFakeBackend({
      [TRANSLATE]: {
        status: 429,
        body: { error: { code: 'usage_limit_exceeded', message: 'x' } },
      },
    });

    const onClose = await open();

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
    expect(useNoticeStore.getState().notice?.message).toBe(USAGE_LIMIT_NOTICE);
    expect(screen.queryByText('Достигнут дневной лимит. Попробуйте завтра.')).not.toBeOnTheScreen();
  });

  it('keeps showing an ordinary error with a retry', async () => {
    installFakeBackend({
      [TRANSLATE]: {
        status: 503,
        body: { error: { code: 'ai_temporarily_unavailable', message: 'x' } },
      },
    });
    const onClose = await open();

    expect(
      await screen.findByText('Подсказки ИИ временно недоступны. Попробуйте позже.'),
    ).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
    expect(useNoticeStore.getState().notice).toBeNull();
  });
});
