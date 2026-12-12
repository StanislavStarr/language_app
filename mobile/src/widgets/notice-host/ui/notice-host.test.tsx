import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  NOTICE_DURATION_MS,
  NOTICE_WITH_ACTION_DURATION_MS,
  showNotice,
  useNoticeStore,
} from '@/shared/lib';
import { NOTICE_EXIT_MS } from '@/shared/ui';

import { NoticeHost } from './notice-host';

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const cleanups: (() => void)[] = [];

async function renderHost() {
  const { unmount } = await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <NoticeHost />
    </SafeAreaProvider>,
  );
  cleanups.push(unmount);
}

describe('NoticeHost', () => {
  beforeEach(() => {
    useNoticeStore.setState({ notice: null, queue: [] });
    jest.useFakeTimers();
  });

  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('shows a notice and hides it after a while', async () => {
    await renderHost();

    await act(() => {
      showNotice({ message: 'Слово добавлено' });
    });
    expect(screen.getByText('Слово добавлено')).toBeOnTheScreen();

    await act(() => {
      jest.advanceTimersByTime(NOTICE_DURATION_MS + NOTICE_EXIT_MS);
    });
    expect(screen.queryByText('Слово добавлено')).not.toBeOnTheScreen();
  });

  it('runs the action and hides the notice', async () => {
    const onAction = jest.fn();
    await renderHost();

    await act(() => {
      showNotice({ message: 'Слово удалено', actionLabel: 'Отменить', onAction });
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'Отменить' }));

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Слово удалено')).not.toBeOnTheScreen();
  });

  it('shows the next notice after the current one is gone', async () => {
    await renderHost();

    await act(() => {
      showNotice({ message: 'Первое' });
      showNotice({ message: 'Второе' });
    });
    expect(screen.queryByText('Второе')).not.toBeOnTheScreen();

    await act(() => {
      jest.advanceTimersByTime(NOTICE_DURATION_MS + NOTICE_EXIT_MS);
    });

    expect(screen.getByText('Второе')).toBeOnTheScreen();
  });

  it('shows the action only when there is one', async () => {
    await renderHost();

    await act(() => {
      showNotice({ message: 'Слово добавлено' });
    });

    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });

  it('announces each notice once', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    await renderHost();

    await act(() => {
      showNotice({ message: 'Слово добавлено' });
    });

    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Слово добавлено');
  });

  it('ignores the undo press while the notice is leaving', async () => {
    const onAction = jest.fn();
    await renderHost();
    await act(() => {
      showNotice({ message: 'Слово удалено', actionLabel: 'Отменить', onAction });
    });

    await act(() => {
      jest.advanceTimersByTime(NOTICE_WITH_ACTION_DURATION_MS);
    });

    expect(screen.queryByRole('button', { name: 'Отменить' })).not.toBeOnTheScreen();
    expect(onAction).not.toHaveBeenCalled();
  });
});
