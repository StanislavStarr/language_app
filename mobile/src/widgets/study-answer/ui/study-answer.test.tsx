import { fireEvent, render, screen } from '@testing-library/react-native';

import { studyItem } from '@/shared/testing';

import { StudyAnswer } from './study-answer';

async function renderAnswer(overrides: Partial<Parameters<typeof StudyAnswer>[0]> = {}) {
  const handlers = { onSubmit: jest.fn(), onNext: jest.fn() };
  await render(
    <StudyAnswer
      stage="sentence"
      word={studyItem()}
      status="answering"
      attempts={0}
      attemptsLeft={3}
      expected="bank"
      {...handlers}
      {...overrides}
    />,
  );
  return handlers;
}

describe('StudyAnswer', () => {
  it('shows the gap sentence and submits what was typed', async () => {
    const { onSubmit } = await renderAnswer();

    expect(screen.getByText('She went to the _____.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Ваш ответ'), 'bank');
    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));

    expect(onSubmit).toHaveBeenCalledWith('bank');
  });

  it('shows the definition for the definition stage', async () => {
    await renderAnswer({ stage: 'definition' });

    expect(screen.getByText('A place for money.')).toBeTruthy();
  });

  it('tells how many attempts are left after a mistake', async () => {
    await renderAnswer({ attempts: 1, attemptsLeft: 2 });

    expect(screen.getByText('Неверно. Осталось попыток: 2')).toBeTruthy();
  });

  it('confirms a correct answer and waits for the next step', async () => {
    const { onNext } = await renderAnswer({ status: 'correct' });

    expect(screen.getByText('Верно')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Проверить' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Дальше' }));

    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('reveals the answer after the last attempt', async () => {
    await renderAnswer({ status: 'revealed', attempts: 3, attemptsLeft: 0 });

    expect(screen.getByText('Правильный ответ: bank')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Дальше' })).toBeTruthy();
  });
});
