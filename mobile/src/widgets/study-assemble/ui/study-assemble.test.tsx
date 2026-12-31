import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { checkAnswer } from '@/entities/study-session';
import { studyItem } from '@/shared/testing';

import { StudyAssemble } from './study-assemble';

type Props = Parameters<typeof StudyAssemble>[0];

function Harness({ text, onSubmit }: { text: string; onSubmit: (answer: string) => void }) {
  const [attempts, setAttempts] = useState(0);
  const word = studyItem({ id: 'w1', text, translation: 'банк' });
  return (
    <StudyAssemble
      word={word}
      status="answering"
      attempts={attempts}
      attemptsLeft={3 - attempts}
      onSubmit={(answer) => {
        onSubmit(answer);
        if (!checkAnswer(text, answer)) {
          setAttempts((current) => current + 1);
        }
      }}
      onNext={jest.fn()}
    />
  );
}

async function renderAssemble(overrides: Partial<Props> = {}) {
  const handlers = { onSubmit: jest.fn(), onNext: jest.fn() };
  await render(
    <StudyAssemble
      word={studyItem({ id: 'w1', text: 'bank', translation: 'банк' })}
      status="answering"
      attempts={0}
      attemptsLeft={3}
      {...handlers}
      {...overrides}
    />,
  );
  return handlers;
}

async function tapLetter(char: string) {
  const [button] = screen.getAllByRole('button', { name: `Буква ${char}` });
  if (button === undefined) {
    throw new Error(`no letter ${char}`);
  }
  await fireEvent.press(button);
}

describe('StudyAssemble', () => {
  it('shows the translation, empty cells and one button for every letter', async () => {
    await renderAssemble();

    expect(screen.getByText('банк')).toBeTruthy();
    expect(screen.getAllByLabelText(/^Ячейка \d, пустая$/)).toHaveLength(4);
    expect(screen.getAllByRole('button', { name: /^Буква / })).toHaveLength(4);
    expect(screen.getByText('Заполнено 0 из 4')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Проверить' }).props.accessibilityState.disabled,
    ).toBe(true);
  });

  it('moves a tapped letter into the first free cell and announces the progress', async () => {
    await renderAssemble();

    await tapLetter('b');

    expect(screen.getByLabelText('Ячейка 1, буква b')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Буква b' })).toBeNull();
    expect(screen.getByText('Заполнено 1 из 4')).toBeTruthy();
  });

  it('leaves an empty place where a letter was taken and keeps the others where they are', async () => {
    await renderAssemble();

    await tapLetter('a');

    expect(
      screen.getAllByTestId('assemble-letter-slot', { includeHiddenElements: true }),
    ).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Буква a' })).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Буква / })).toHaveLength(3);
  });

  it('returns a letter to the set when its cell is tapped', async () => {
    await renderAssemble();
    await tapLetter('b');

    await fireEvent.press(screen.getByLabelText('Ячейка 1, буква b'));

    expect(screen.getByRole('button', { name: 'Буква b' })).toBeTruthy();
    expect(screen.getByText('Заполнено 0 из 4')).toBeTruthy();
  });

  it('sends the assembled word when every cell is full', async () => {
    const { onSubmit } = await renderAssemble();
    for (const char of 'bank') {
      await tapLetter(char);
    }

    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));

    expect(onSubmit).toHaveBeenCalledWith('bank');
  });

  it('keeps spaces, hyphens and apostrophes in their cells without taps', async () => {
    const onSubmit = jest.fn();
    await render(<Harness text="don't give-up" onSubmit={onSubmit} />);

    expect(screen.getAllByRole('button', { name: /^Буква / })).toHaveLength(10);
    expect(screen.getByLabelText('апостроф')).toBeTruthy();
    expect(screen.getByLabelText('пробел')).toBeTruthy();
    expect(screen.getByLabelText('дефис')).toBeTruthy();
    for (const char of 'dontgiveup') {
      await tapLetter(char);
    }
    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));

    expect(onSubmit).toHaveBeenCalledWith("don't give-up");
  });

  it('marks wrong cells after a failed check and lets the user fix them', async () => {
    const onSubmit = jest.fn();
    await render(<Harness text="ab" onSubmit={onSubmit} />);
    await tapLetter('b');
    await tapLetter('a');

    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));

    expect(screen.getAllByLabelText(/неверно$/)).toHaveLength(2);
    expect(screen.getByText('Попытка 1 · осталось 2')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Ячейка 1, буква b, неверно'));
    expect(screen.getAllByLabelText(/неверно$/)).toHaveLength(1);
    await tapLetter('b');
    await fireEvent.press(screen.getByLabelText('Ячейка 2, буква a, неверно'));
    await tapLetter('a');
    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));
    expect(onSubmit).toHaveBeenLastCalledWith('ba');
  });

  it('accepts a long phrase', async () => {
    const text = 'a very long expression that keeps going';
    const onSubmit = jest.fn();
    await render(<Harness text={text} onSubmit={onSubmit} />);

    for (const char of text.replace(/ /g, '')) {
      await tapLetter(char);
    }
    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));

    expect(onSubmit).toHaveBeenCalledWith(text);
  });

  it('shows the right word and the next button after a right answer', async () => {
    const { onNext } = await renderAssemble({ status: 'correct' });

    expect(screen.getByText('Верно')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Буква / })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Дальше' }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('shows the answer after the attempts are spent', async () => {
    await renderAssemble({ status: 'revealed', attempts: 3, attemptsLeft: 0 });

    expect(screen.getByText('Правильный ответ: bank')).toBeTruthy();
  });
});
