import { fireEvent, render, screen } from '@testing-library/react-native';

import { studyVerb } from '@/shared/testing';

import { StudyVerbExercise } from './study-verb-exercise';
import { StudyVerbIntroduction } from './study-verb-introduction';

async function renderExercise(overrides: Partial<Parameters<typeof StudyVerbExercise>[0]> = {}) {
  const handlers = { onSubmit: jest.fn(), onNext: jest.fn() };
  await render(
    <StudyVerbExercise
      stage="forms"
      verb={studyVerb()}
      status="answering"
      attempts={0}
      attemptsLeft={3}
      expected={['went', 'gone']}
      {...handlers}
      {...overrides}
    />,
  );
  return handlers;
}

describe('StudyVerbIntroduction', () => {
  it('shows the three forms and the translation', async () => {
    const onNext = jest.fn();
    await render(<StudyVerbIntroduction verb={studyVerb()} onNext={onNext} />);

    ['go', 'went', 'gone', 'идти'].forEach((text) => {
      expect(screen.getByText(text)).toBeTruthy();
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Дальше' }));

    expect(onNext).toHaveBeenCalledTimes(1);
  });
});

describe('StudyVerbExercise', () => {
  it('asks for both forms and submits them together', async () => {
    const { onSubmit } = await renderExercise();

    expect(screen.getByText('go → ? → ?')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Past Simple'), 'went');
    await fireEvent.changeText(screen.getByLabelText('Past Participle'), 'gone');
    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));

    expect(onSubmit).toHaveBeenCalledWith(['went', 'gone']);
  });

  it('asks for the past simple only', async () => {
    const { onSubmit } = await renderExercise({ stage: 'past_simple', expected: ['went'] });

    expect(screen.getByText('Past Simple of go')).toBeTruthy();
    expect(screen.queryByLabelText('Past Participle')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Past Simple'), 'went');
    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));

    expect(onSubmit).toHaveBeenCalledWith(['went']);
  });

  it('shows the attempts left, the confirmation and the revealed answer', async () => {
    await renderExercise({ attempts: 1, attemptsLeft: 2 });
    expect(screen.getByText('Неверно. Осталось попыток: 2')).toBeTruthy();
  });

  it('confirms a correct answer and waits for the next step', async () => {
    const { onNext } = await renderExercise({ status: 'correct' });

    expect(screen.getByText('Верно')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Дальше' }));

    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('reveals both forms after the last attempt', async () => {
    await renderExercise({ status: 'revealed', attempts: 3, attemptsLeft: 0 });

    expect(screen.getByText('Правильный ответ: went — gone')).toBeTruthy();
  });
});
