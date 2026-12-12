import { fireEvent, render, screen } from '@testing-library/react-native';

import { Feedback } from './feedback';

describe('Feedback', () => {
  it('shows an empty state with title and message', async () => {
    await render(<Feedback kind="empty" title="Пусто" message="Добавьте слово" />);

    expect(screen.getByText('Пусто')).toBeOnTheScreen();
    expect(screen.getByText('Добавьте слово')).toBeOnTheScreen();
  });

  it('announces an error and offers the action', async () => {
    const onAction = jest.fn();
    await render(
      <Feedback kind="error" title="Ошибка" actionLabel="Повторить" onAction={onAction} />,
    );

    expect(screen.getByRole('alert')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Повторить' }));

    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('exposes loading as a progressbar', async () => {
    await render(<Feedback kind="loading" title="Загружаем" />);

    expect(screen.getByRole('progressbar', { name: 'Загружаем' })).toBeOnTheScreen();
  });
});
