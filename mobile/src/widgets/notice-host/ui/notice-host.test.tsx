import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NOTICE_DURATION_MS, showNotice, useNoticeStore } from '@/shared/lib';

import { NoticeHost } from './notice-host';

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function renderHost() {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <NoticeHost />
    </SafeAreaProvider>,
  );
}

describe('NoticeHost', () => {
  beforeEach(() => {
    useNoticeStore.setState({ notice: null });
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows a notice and hides it after a while', async () => {
    await renderHost();

    await act(() => {
      showNotice({ message: 'Слово добавлено' });
    });
    expect(screen.getByText('Слово добавлено')).toBeOnTheScreen();

    await act(() => {
      jest.advanceTimersByTime(NOTICE_DURATION_MS);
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
});
