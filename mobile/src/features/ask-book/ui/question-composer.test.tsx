import { fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import { QuestionComposer } from './question-composer';

const FIELD = 'Вопрос по прочитанной части';

describe('QuestionComposer', () => {
  it('does not send an empty question', async () => {
    const onSubmit = jest.fn().mockResolvedValue(true);
    await render(<QuestionComposer defaultLanguage="ru" busy={false} onSubmit={onSubmit} />);

    await fireEvent.changeText(screen.getByLabelText(FIELD), '   ');
    await fireEvent.press(screen.getByRole('button', { name: 'Спросить' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('limits the question to 300 characters and counts them', async () => {
    await render(
      <QuestionComposer
        defaultLanguage="ru"
        busy={false}
        onSubmit={jest.fn().mockResolvedValue(true)}
      />,
    );

    expect(screen.getByLabelText(FIELD).props.maxLength).toBe(300);
    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Кто это?');
    expect(screen.getByText('8 / 300')).toBeOnTheScreen();
  });

  it('starts with the language from the profile and can switch it', async () => {
    const onSubmit = jest.fn().mockResolvedValue(true);
    await render(<QuestionComposer defaultLanguage="ru" busy={false} onSubmit={onSubmit} />);

    await fireEvent.changeText(screen.getByLabelText(FIELD), ' Who is she? ');
    await fireEvent.press(screen.getByRole('button', { name: 'Спросить' }));
    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Where?');
    await fireEvent.press(screen.getByRole('button', { name: 'Simple English' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Спросить' }));

    expect(onSubmit.mock.calls).toEqual([
      ['Who is she?', 'ru'],
      ['Where?', 'en_simple'],
    ]);
  });

  it('clears the field after sending', async () => {
    await render(
      <QuestionComposer
        defaultLanguage="en_simple"
        busy={false}
        onSubmit={jest.fn().mockResolvedValue(true)}
      />,
    );

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Who?');
    await fireEvent.press(screen.getByRole('button', { name: 'Спросить' }));

    expect(screen.getByLabelText(FIELD).props.value).toBe('');
  });

  it('keeps the question when sending fails so that it can be sent again', async () => {
    const onSubmit = jest.fn().mockResolvedValue(false);
    await render(<QuestionComposer defaultLanguage="ru" busy={false} onSubmit={onSubmit} />);

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Who?');
    await fireEvent.press(screen.getByRole('button', { name: 'Спросить' }));

    expect(screen.getByLabelText(FIELD).props.value).toBe('Who?');
  });

  it('shows which language is selected', async () => {
    await render(<QuestionComposer defaultLanguage="ru" busy={false} onSubmit={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Русский' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Simple English' })).not.toBeSelected();
  });

  it('is locked while an answer is awaited', async () => {
    const onSubmit = jest.fn().mockResolvedValue(true);
    await render(<QuestionComposer defaultLanguage="ru" busy onSubmit={onSubmit} />);

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Who?');
    await fireEvent.press(screen.getByRole('button', { name: 'Спросить' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('offers a button that folds the keyboard away', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => undefined);
    await render(<QuestionComposer defaultLanguage="ru" busy={false} onSubmit={jest.fn()} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Свернуть клавиатуру' }));

    expect(dismiss).toHaveBeenCalledTimes(1);
    dismiss.mockRestore();
  });
});
