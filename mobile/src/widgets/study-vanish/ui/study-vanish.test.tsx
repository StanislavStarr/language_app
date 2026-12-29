import { fireEvent, render, screen } from '@testing-library/react-native';
import { useReducer } from 'react';

import {
  buildVanishRound,
  createStudyState,
  type StudyItem,
  studySessionReducer,
  type VanishRound,
} from '@/entities/study-session';
import { studySession, studyWords } from '@/shared/testing';

import { StudyVanish } from './study-vanish';

function roundOf(words: readonly StudyItem[], overrides: Partial<VanishRound> = {}): VanishRound {
  const round = buildVanishRound(words);
  if (round === null) {
    throw new Error('no round');
  }
  return { ...round, ...overrides };
}

function Harness({ words }: { words: readonly StudyItem[] }) {
  const [state, dispatch] = useReducer(
    studySessionReducer,
    createStudyState(
      studySession({
        items: [...words],
        stages: ['introduction', 'vanish'],
        current_stage: 'vanish',
      }),
    ),
  );
  return state.vanish ? (
    <StudyVanish
      words={state.words}
      round={state.vanish}
      onHide={() => {
        dispatch({ type: 'hideWord' });
      }}
      onChoose={(answer) => {
        dispatch({ type: 'chooseTranslation', answer });
      }}
      onNext={() => {
        dispatch({ type: 'next' });
      }}
    />
  ) : null;
}

describe('StudyVanish', () => {
  it.each([4, 5, 6])(
    'shows %i words in the memorizing phase without translations',
    async (count) => {
      const words = studyWords(count);
      await render(
        <StudyVanish
          words={words}
          round={roundOf(words)}
          onHide={jest.fn()}
          onChoose={jest.fn()}
          onNext={jest.fn()}
        />,
      );

      expect(screen.getAllByLabelText(/^word\d$/)).toHaveLength(count);
      expect(screen.queryByText(/^слово\d$/)).toBeNull();
      expect(screen.getByText('Запомни слова')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Дальше' })).toBeNull();
    },
  );

  it('hides exactly one word and keeps the others in place', async () => {
    const words = studyWords(6);
    await render(<Harness words={words} />);
    const before = screen
      .getAllByLabelText(/^word\d$/)
      .map((cell) => cell.props.accessibilityLabel);

    await fireEvent.press(screen.getByRole('button', { name: 'Спрятать слово' }));

    const after = screen.getAllByLabelText(/^word\d$/).map((cell) => cell.props.accessibilityLabel);
    expect(screen.getAllByLabelText('Пустая ячейка')).toHaveLength(1);
    expect(after).toHaveLength(before.length - 1);
    expect(after.every((label) => before.includes(label))).toBe(true);
    expect(screen.getByText('Что исчезло?')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Спрятать слово' })).toBeNull();
  });

  it('offers four translations to choose from', async () => {
    await render(<Harness words={studyWords(5)} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Спрятать слово' }));

    expect(screen.getAllByRole('button', { name: /^слово\d$/ })).toHaveLength(4);
  });

  it('marks a right answer, reveals the word and its details', async () => {
    const words = studyWords(5);
    const round = buildVanishRound(words);
    const hidden = words.find((word) => word.id === round?.hiddenId);
    await render(<Harness words={words} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Спрятать слово' }));

    await fireEvent.press(screen.getByRole('button', { name: hidden?.translation ?? '' }));

    expect(
      screen.getByRole('button', { name: `${hidden?.translation ?? ''}, верно` }),
    ).toBeTruthy();
    expect(screen.getByText('Верно')).toBeTruthy();
    expect(screen.getAllByText(hidden?.text ?? '')).toHaveLength(2);
    expect(screen.queryByLabelText('Пустая ячейка')).toBeNull();
    expect(
      screen.getByRole('button', { name: `Произношение: ${hidden?.text ?? ''}` }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Дальше' })).toBeTruthy();
  });

  it('marks a wrong answer and still shows the right one', async () => {
    const words = studyWords(5);
    const round = buildVanishRound(words);
    const hidden = words.find((word) => word.id === round?.hiddenId);
    const wrong = round?.options.find((option) => option !== hidden?.translation) ?? '';
    await render(<Harness words={words} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Спрятать слово' }));

    await fireEvent.press(screen.getByRole('button', { name: wrong }));

    expect(screen.getByRole('button', { name: `${wrong}, неверно` })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: `${hidden?.translation ?? ''}, верно` }),
    ).toBeTruthy();
    expect(screen.getByText('Пропало другое слово')).toBeTruthy();
  });

  it('locks the options after the answer', async () => {
    const words = studyWords(4);
    const round = buildVanishRound(words);
    await render(<Harness words={words} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Спрятать слово' }));

    await fireEvent.press(screen.getByRole('button', { name: round?.options[0] ?? '' }));

    const options = screen.getAllByRole('button', { name: /^слово\d/ });
    expect(options.every((option) => option.props.accessibilityState.disabled === true)).toBe(true);
  });
});
