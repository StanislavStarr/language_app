import { fireEvent, render, screen } from '@testing-library/react-native';

import { studyItem } from '@/shared/testing';

import { StudyIntroduction } from './study-introduction';

describe('StudyIntroduction', () => {
  it('hides the translation until it is asked for', async () => {
    await render(<StudyIntroduction word={studyItem()} onNext={jest.fn()} />);

    expect(screen.queryByText('банк')).toBeNull();
    expect(screen.getByText('A place for money.')).toBeTruthy();
    expect(screen.getByText('“She went to the bank.”')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Показать перевод' }));

    expect(screen.getByText('банк')).toBeTruthy();
  });

  it('goes on when the learner is ready', async () => {
    const onNext = jest.fn();
    await render(<StudyIntroduction word={studyItem()} onNext={onNext} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Следующее слово' }));

    expect(onNext).toHaveBeenCalledTimes(1);
  });
});
