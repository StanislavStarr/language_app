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
    await fireEvent.changeText(screen.getByLabelText('Твой ответ'), 'bank');
    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));

    expect(onSubmit).toHaveBeenCalledWith('bank');
  });

  it('shows the definition for the definition stage', async () => {
    await renderAnswer({ stage: 'definition' });

    expect(screen.getByText('A place for money.')).toBeTruthy();
    expect(screen.getByText('Прочитай определение и впиши английское слово.')).toBeTruthy();
  });

  it('tells what to do on the gap sentence stage', async () => {
    await renderAnswer({ stage: 'sentence' });

    expect(screen.getByText('Впиши слово, которое подходит в пропуск.')).toBeTruthy();
  });

  it('tells how many attempts are left after a mistake', async () => {
    await renderAnswer({ attempts: 1, attemptsLeft: 2 });

    expect(screen.getByText('Попытка 1 · осталось 2')).toBeTruthy();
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

  it('explains a near miss after the attempt is counted', async () => {
    const onSubmit = jest.fn();
    const props = {
      stage: 'sentence' as const,
      word: studyItem(),
      attemptsLeft: 3,
      expected: 'bank',
      onSubmit,
      onNext: jest.fn(),
    };
    const view = await render(<StudyAnswer {...props} status="answering" attempts={0} />);

    await fireEvent.changeText(screen.getByLabelText('Твой ответ'), 'bonk');
    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));
    await view.rerender(
      <StudyAnswer {...props} status="answering" attempts={1} attemptsLeft={2} />,
    );

    expect(screen.getByText('Почти верно')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Исправить ответ' })).toBeTruthy();
  });

  it('shows the letters of the word on the last attempt', async () => {
    await renderAnswer({ attempts: 2, attemptsLeft: 1 });

    expect(screen.getByText('4 букв · b _ _ k')).toBeTruthy();
  });

  it('does not show the hint on the first mistake', async () => {
    await renderAnswer({ attempts: 1, attemptsLeft: 2 });

    expect(screen.queryByText(/букв ·/)).toBeNull();
  });

  it('does not count an empty answer', async () => {
    const { onSubmit } = await renderAnswer();

    expect(screen.getByRole('button', { name: 'Проверить' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows the translation only on request', async () => {
    await renderAnswer();

    expect(screen.queryByText(/Перевод:/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Показать перевод' }));

    expect(screen.getByText('Перевод: банк')).toBeTruthy();
  });
});
