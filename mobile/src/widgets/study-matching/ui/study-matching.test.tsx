import { fireEvent, render, screen } from '@testing-library/react-native';

import { studySession } from '@/shared/testing';

import { StudyMatching } from './study-matching';

const session = studySession();

async function renderMatching(overrides: Partial<Parameters<typeof StudyMatching>[0]> = {}) {
  const handlers = { onSelectLeft: jest.fn(), onSelectRight: jest.fn(), onNext: jest.fn() };
  const view = await render(
    <StudyMatching
      words={session.items}
      matchingOrder={session.matching_order}
      matchedIds={[]}
      selection={{ leftId: null, rightId: null }}
      pairResult={null}
      complete={false}
      {...handlers}
      {...overrides}
    />,
  );
  return { ...handlers, view };
}

describe('StudyMatching', () => {
  it('reports taps on words and on translations', async () => {
    const { onSelectLeft, onSelectRight } = await renderMatching();

    await fireEvent.press(screen.getByRole('button', { name: 'bank' }));
    await fireEvent.press(screen.getByRole('button', { name: 'банк' }));

    expect(onSelectLeft).toHaveBeenCalledWith('w1');
    expect(onSelectRight).toHaveBeenCalledWith('w1');
  });

  it('shows translations in the given order', async () => {
    await renderMatching();

    const labels = screen.getAllByRole('button').map((button) => button.props.accessibilityLabel);

    expect(labels.slice(3, 6)).toEqual(['ждать с нетерпением', 'банк', 'река']);
  });

  it('disables matched pairs and says when a pair is wrong', async () => {
    await renderMatching({ matchedIds: ['w1'], pairResult: 'mismatch' });

    expect(
      screen.getAllByRole('button', { name: /^(bank|банк) · верно$/ })[0]?.props.accessibilityState,
    ).toMatchObject({ disabled: true });
    expect(screen.getByText('Не та пара, попробуй ещё раз.')).toBeTruthy();
  });

  it('offers to go on only when every pair is found', async () => {
    const first = await renderMatching();
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled();
    first.view.unmount();

    const { onNext } = await renderMatching({ complete: true });
    await fireEvent.press(screen.getByRole('button', { name: 'Продолжить' }));

    expect(onNext).toHaveBeenCalledTimes(1);
  });
});
