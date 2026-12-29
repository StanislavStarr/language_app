import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { suitcaseExpected, suitcaseRound } from '@/entities/study-session';
import { studyVerb } from '@/shared/testing';

import { StudySuitcase } from './study-suitcase';

const verb = studyVerb();
const round = suitcaseRound(verb, 'session-1');

type Props = Parameters<typeof StudySuitcase>[0];

function suitcase(
  overrides: Partial<Props> = {},
  handlers = { onSubmit: jest.fn(), onReveal: jest.fn(), onNext: jest.fn() },
) {
  return (
    <StudySuitcase
      verb={verb}
      round={round}
      status="answering"
      attempts={0}
      attemptsLeft={3}
      {...handlers}
      {...overrides}
    />
  );
}

async function renderSuitcase(overrides: Partial<Props> = {}) {
  const handlers = { onSubmit: jest.fn(), onReveal: jest.fn(), onNext: jest.fn() };
  const view = await render(suitcase(overrides, handlers));
  return { ...handlers, view };
}

async function choose(position: number, option: string) {
  const field = round.fields[position];
  const group = screen.getByLabelText(field?.label ?? '');
  await fireEvent.press(within(group).getByRole('radio', { name: option }));
}

describe('StudySuitcase', () => {
  it('shows the three forms in order I, II, III with one given and two to guess', async () => {
    await renderSuitcase();

    expect(screen.getByText('I')).toBeTruthy();
    expect(screen.getByText('II')).toBeTruthy();
    expect(screen.getByText('III')).toBeTruthy();
    expect(screen.getByLabelText(`${round.shown.label}: ${round.shown.form}`)).toBeTruthy();
    for (const field of round.fields) {
      expect(screen.getByLabelText(field.label)).toBeTruthy();
    }
    expect(screen.getAllByRole('radio')).toHaveLength(4);
  });

  it.each(['a', 'b', 'c', 'd', 'e', 'f'])(
    'puts every form into its own column whichever one is given (%s)',
    async (seed) => {
      await renderSuitcase({ round: suitcaseRound(verb, seed) });

      const columns = screen.getAllByLabelText(/^(Base|Past Simple|Past Participle)/);

      expect(
        columns.map((column) => String(column.props.accessibilityLabel).split(':')[0]),
      ).toEqual(['Base', 'Past Simple', 'Past Participle']);
    },
  );

  it('enables the check only when both pairs have a choice and sends the choices', async () => {
    const { onSubmit } = await renderSuitcase();
    const [first, second] = suitcaseExpected(round);
    const checkDisabled = () =>
      screen.getByRole('button', { name: 'Проверить' }).props.accessibilityState.disabled;

    expect(checkDisabled()).toBe(true);
    await choose(0, first ?? '');
    expect(checkDisabled()).toBe(true);
    await choose(1, second ?? '');
    expect(checkDisabled()).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));

    expect(onSubmit).toHaveBeenCalledWith([first, second]);
  });

  it('shows the answer on request without a check', async () => {
    const { onReveal, onSubmit } = await renderSuitcase();

    await fireEvent.press(screen.getByRole('button', { name: 'Показать ответ' }));

    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('marks the wrong choice after a failed check and shows the attempts', async () => {
    const { onSubmit, view } = await renderSuitcase();
    const wrong = round.fields[1]?.options.find((option) => option !== round.fields[1]?.correct);
    await choose(0, suitcaseExpected(round)[0] ?? '');
    await choose(1, wrong ?? '');
    await fireEvent.press(screen.getByRole('button', { name: 'Проверить' }));

    await view.rerender(
      suitcase(
        { attempts: 1, attemptsLeft: 2 },
        { onSubmit, onReveal: jest.fn(), onNext: jest.fn() },
      ),
    );

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('radio', { name: /, неверно$/ })).toHaveLength(1);
    expect(screen.getByText('Попытка 1 · осталось 2')).toBeTruthy();
  });

  it('shows the three forms with sound after a right answer', async () => {
    const { onNext } = await renderSuitcase({ status: 'correct' });

    expect(screen.getByText('Верно! go → went → gone')).toBeTruthy();
    expect(screen.getAllByText('went').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('radio', { name: /, верно$/ })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Проверить' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Дальше' }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('shows the right forms after the answer was revealed', async () => {
    await renderSuitcase({ status: 'revealed', attempts: 3, attemptsLeft: 0 });

    expect(screen.getByText('Правильные формы: go → went → gone')).toBeTruthy();
    expect(screen.getAllByRole('radio', { name: /, верно$/ })).toHaveLength(2);
  });
});
