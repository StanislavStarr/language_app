import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { studyItem } from '@/shared/testing';

import { CORRECT_PAUSE_MS, StudyChoice } from './study-choice';

const WORD = studyItem({ sentence: { text: 'She went to the _____.', answer: 'bank' } });
const OPTIONS = ['river', 'bank', 'tree'];

async function renderChoice(overrides: Partial<Parameters<typeof StudyChoice>[0]> = {}) {
  const handlers = { onChoose: jest.fn(), onNext: jest.fn() };
  const view = await render(
    <StudyChoice
      word={WORD}
      options={OPTIONS}
      expected="bank"
      status="answering"
      {...handlers}
      {...overrides}
    />,
  );
  return { ...handlers, view };
}

describe('StudyChoice', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the sentence with the three words to choose from', async () => {
    await renderChoice();

    expect(screen.getByText('She went to the _____.')).toBeTruthy();
    OPTIONS.forEach((option) => {
      expect(screen.getByRole('button', { name: option })).toBeTruthy();
    });
  });

  it('marks a wrong word red, reports it and lets the learner choose again', async () => {
    const { onChoose } = await renderChoice();

    await fireEvent.press(screen.getByRole('button', { name: 'river' }));

    expect(onChoose).toHaveBeenCalledWith('river');
    const wrong = screen.getByRole('button', { name: 'river, неверно' });
    expect(wrong).toBeDisabled();
    expect(screen.getByText('Не то слово. Попробуй ещё раз.')).toBeTruthy();
    await fireEvent.press(wrong);
    expect(onChoose).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'bank' }));
    expect(onChoose).toHaveBeenLastCalledWith('bank');
  });

  it('marks the right word green and moves on after a short pause', async () => {
    const { onNext, view } = await renderChoice();

    await fireEvent.press(screen.getByRole('button', { name: 'bank' }));
    await view.rerender(
      <StudyChoice
        word={WORD}
        options={OPTIONS}
        expected="bank"
        status="correct"
        onChoose={jest.fn()}
        onNext={onNext}
      />,
    );

    expect(screen.getByRole('button', { name: 'bank, верно' })).toBeTruthy();
    expect(onNext).not.toHaveBeenCalled();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(CORRECT_PAUSE_MS);
    });
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('shows the translation only on request', async () => {
    await renderChoice();

    expect(screen.queryByText(/Перевод:/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Показать перевод' }));

    expect(screen.getByText('Перевод: банк')).toBeTruthy();
  });

  it('ignores taps once the answer is accepted', async () => {
    const { onChoose } = await renderChoice({ status: 'correct' });

    await fireEvent.press(screen.getByRole('button', { name: 'river' }));

    expect(onChoose).not.toHaveBeenCalled();
  });
});
