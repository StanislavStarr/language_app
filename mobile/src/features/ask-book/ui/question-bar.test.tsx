import { fireEvent, render, screen } from '@testing-library/react-native';

import { QuestionBar } from './question-bar';

const FIELD = 'Вопрос по прочитанной части';

async function renderBar(overrides: Partial<Parameters<typeof QuestionBar>[0]> = {}) {
  const handlers = { onChange: jest.fn(), onSend: jest.fn(), onCancel: jest.fn() };
  await render(<QuestionBar value="" busy={false} {...handlers} {...overrides} />);
  return handlers;
}

describe('QuestionBar', () => {
  it('does not send an empty question', async () => {
    const { onSend } = await renderBar({ value: '   ' });

    expect(screen.getByRole('button', { name: 'Отправить вопрос' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Отправить вопрос' }));

    expect(onSend).not.toHaveBeenCalled();
  });

  it('limits the question to 300 characters and reports typing', async () => {
    const { onChange } = await renderBar();

    expect(screen.getByLabelText(FIELD).props.maxLength).toBe(300);
    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Кто это?');

    expect(onChange).toHaveBeenCalledWith('Кто это?');
  });

  it('sends a question that is filled in', async () => {
    const { onSend } = await renderBar({ value: 'Who is she?' });

    await fireEvent.press(screen.getByRole('button', { name: 'Отправить вопрос' }));

    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it('says the question was sent and offers to cancel while waiting', async () => {
    const { onCancel } = await renderBar({ busy: true, value: 'Who?' });

    expect(screen.getByText('Вопрос отправлен')).toBeOnTheScreen();
    expect(screen.queryByLabelText(FIELD)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Отменить' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
