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
    ['go', 'went', 'gone'].forEach((form) => {
      expect(screen.getByRole('button', { name: `Произношение: ${form}` })).toBeTruthy();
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

  it('shows the attempt that was spent and how many are left', async () => {
    await renderExercise({ attempts: 1, attemptsLeft: 2 });
    expect(screen.getByText('Попытка 1 · осталось 2')).toBeTruthy();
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

  it('marks only the wrong form and explains an -ed ending', async () => {
    const props = {
      stage: 'forms' as const,
      verb: studyVerb(),
      attemptsLeft: 3,
      expected: ['went', 'gone'],
      onSubmit: jest.fn(),
      onNext: jest.fn(),
    };
    const view = await render(<StudyVerbExercise {...props} status="answering" attempts={0} />);

    await fireEvent.changeText(screen.getByLabelText('Past Simple'), 'goed');
    await fireEvent.changeText(screen.getByLabelText('Past Participle'), 'gone');
    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));
    await view.rerender(
      <StudyVerbExercise {...props} status="answering" attempts={1} attemptsLeft={2} />,
    );

    expect(screen.getByText('У этого глагола особая форма')).toBeTruthy();
    expect(screen.getByDisplayValue('gone')).toBeTruthy();
  });

  it('does not check while a form is empty', async () => {
    const { onSubmit } = await renderExercise();

    await fireEvent.changeText(screen.getByLabelText('Past Simple'), 'went');

    expect(screen.getByRole('button', { name: 'Проверить' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('says there is no audio instead of showing a dead button', async () => {
    await render(
      <StudyVerbIntroduction verb={studyVerb({ past_participle: 'went' })} onNext={jest.fn()} />,
    );

    expect(screen.getByText('Две формы совпадают')).toBeTruthy();
  });
});
