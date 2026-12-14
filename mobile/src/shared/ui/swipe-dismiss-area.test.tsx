import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { useSwipeStore } from '@/shared/lib';

import { AppText } from './app-text';
import { SwipeDismissArea } from './swipe-dismiss-area';
import { SwipeableRow } from './swipeable-row';

function renderRows() {
  return render(
    <SwipeDismissArea>
      <AppText>Вне строки</AppText>
      <SwipeableRow
        rowId="a"
        actionLabel="Удалить"
        actionAccessibilityLabel="Удалить a"
        onAction={jest.fn()}
      >
        <AppText>Строка a</AppText>
      </SwipeableRow>
      <SwipeableRow
        rowId="b"
        actionLabel="Убрать"
        actionAccessibilityLabel="Убрать b"
        onAction={jest.fn()}
      >
        <AppText>Строка b</AppText>
      </SwipeableRow>
    </SwipeDismissArea>,
  );
}

type Target = ReturnType<typeof screen.getByText>;

async function touch(target: Target) {
  const event = { nativeEvent: {} };
  await fireEvent(target, 'touchStart', event);
  await fireEvent(screen.getByTestId('swipe-dismiss-area'), 'touchStart', event);
}

describe('SwipeDismissArea', () => {
  beforeEach(() => {
    useSwipeStore.setState({ openRowId: null, touchedRowId: null });
  });

  it('closes an open row on a touch outside it', async () => {
    await renderRows();
    await act(() => {
      useSwipeStore.getState().open('a');
    });

    await touch(screen.getByText('Вне строки'));

    expect(useSwipeStore.getState().openRowId).toBeNull();
  });

  it('keeps an open row open for a touch on the row', async () => {
    await renderRows();
    await act(() => {
      useSwipeStore.getState().open('a');
    });

    await touch(screen.getByRole('button', { name: 'Удалить a' }));

    expect(useSwipeStore.getState().openRowId).toBe('a');
  });

  it('closes an open row when another row is touched', async () => {
    await renderRows();
    await act(() => {
      useSwipeStore.getState().open('a');
    });

    await touch(screen.getByRole('button', { name: 'Убрать b' }));

    expect(useSwipeStore.getState().openRowId).toBeNull();
  });

  it('forgets the touched row after every touch', async () => {
    await renderRows();
    await act(() => {
      useSwipeStore.getState().open('a');
    });

    await touch(screen.getByRole('button', { name: 'Удалить a' }));

    expect(useSwipeStore.getState().touchedRowId).toBeNull();
  });
});
