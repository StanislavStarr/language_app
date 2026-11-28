import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Meaning } from '../model/types';
import { MeaningOption } from './meaning-option';

const MEANING: Meaning = {
  id: 7,
  part_of_speech: 'noun',
  gloss: 'The land beside a river.',
  translations: ['берег', 'бережок'],
};

describe('MeaningOption', () => {
  it('shows the part of speech, translations and gloss', async () => {
    await render(<MeaningOption meaning={MEANING} />);

    expect(screen.getByText('сущ.')).toBeOnTheScreen();
    expect(screen.getByText('берег, бережок')).toBeOnTheScreen();
    expect(screen.getByText('The land beside a river.')).toBeOnTheScreen();
  });

  it('marks the meaning that fits the context', async () => {
    await render(<MeaningOption meaning={MEANING} recommended />);

    expect(screen.getByText('Подходит к контексту')).toBeOnTheScreen();
  });

  it('marks a meaning that is already in the vocabulary', async () => {
    await render(<MeaningOption meaning={MEANING} saved />);

    expect(screen.getByText('Уже в словаре')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'сущ., берег, бережок, The land beside a river., уже в словаре',
      }),
    ).toBeOnTheScreen();
  });

  it('does not show the mark by default', async () => {
    await render(<MeaningOption meaning={MEANING} />);

    expect(screen.queryByText('Подходит к контексту')).not.toBeOnTheScreen();
  });

  it('reports the chosen meaning and exposes the selection', async () => {
    const onPress = jest.fn();
    await render(<MeaningOption meaning={MEANING} selected onPress={onPress} />);

    const option = screen.getByRole('button', {
      name: 'сущ., берег, бережок, The land beside a river.',
    });
    await fireEvent.press(option);

    expect(option).toBeSelected();
    expect(onPress).toHaveBeenCalledWith(MEANING);
  });

  it('is not pressable without a handler', async () => {
    await render(<MeaningOption meaning={MEANING} />);

    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('announces the recommendation to screen readers', async () => {
    await render(<MeaningOption meaning={MEANING} recommended />);

    expect(
      screen.getByRole('button', {
        name: 'сущ., берег, бережок, The land beside a river., подходит к контексту',
      }),
    ).toBeOnTheScreen();
  });
});
