import { fireEvent, render, screen } from '@testing-library/react-native';

import { BottomNotice } from './bottom-notice';

const BASE = { durationMs: 3000, leaving: false, reduceMotion: false };

describe('BottomNotice', () => {
  it('shows the message without an action', async () => {
    await render(<BottomNotice {...BASE} message="Слово добавлено" />);

    expect(screen.getByText('Слово добавлено')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });

  it('offers undo and reports the press', async () => {
    const onAction = jest.fn();
    await render(
      <BottomNotice {...BASE} message="Слово удалено" actionLabel="Отменить" onAction={onAction} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Отменить' }));

    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it.each([
    { leaving: false, reduceMotion: true },
    { leaving: true, reduceMotion: false },
  ])('renders while leaving=$leaving reduceMotion=$reduceMotion', async (state) => {
    await render(<BottomNotice {...BASE} {...state} message="Готово" />);

    expect(screen.getByText('Готово')).toBeOnTheScreen();
  });
});
