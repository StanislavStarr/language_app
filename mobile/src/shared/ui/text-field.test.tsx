import { fireEvent, render, screen } from '@testing-library/react-native';

import { TextField } from './text-field';
import { CONTROL_HEIGHT } from './theme';

describe('TextField', () => {
  it('reports typed text', async () => {
    const onChangeText = jest.fn();
    await render(<TextField label="Слово" value="" onChangeText={onChangeText} />);

    await fireEvent.changeText(screen.getByLabelText('Слово'), 'bring');

    expect(onChangeText).toHaveBeenCalledWith('bring');
  });

  it('keeps a multiline field from growing without a limit', async () => {
    await render(<TextField label="Вопрос" value="" onChangeText={jest.fn()} multiline />);

    expect(screen.getByLabelText('Вопрос')).toHaveStyle({ maxHeight: CONTROL_HEIGHT * 2 });
  });

  it('does not limit the height of a single-line field', async () => {
    await render(<TextField label="Слово" value="" onChangeText={jest.fn()} />);

    expect(screen.getByLabelText('Слово')).not.toHaveStyle({ maxHeight: CONTROL_HEIGHT * 2 });
  });

  it('shows the error text', async () => {
    await render(<TextField label="Слово" value="" onChangeText={jest.fn()} error="Пусто" />);

    expect(screen.getByText('Пусто')).toBeOnTheScreen();
  });

  it('accepts focus and blur', async () => {
    await render(<TextField label="Слово" value="" onChangeText={jest.fn()} needsReview />);
    const input = screen.getByLabelText('Слово');

    await fireEvent(input, 'focus');
    await fireEvent(input, 'blur');

    expect(input).toBeOnTheScreen();
  });

  it('hides the password until revealed', async () => {
    await render(<TextField label="Пароль" value="secret" onChangeText={jest.fn()} password />);

    expect(screen.getByLabelText('Пароль').props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Показать пароль' }));

    expect(screen.getByLabelText('Пароль').props.secureTextEntry).toBe(false);
    expect(screen.getByRole('button', { name: 'Скрыть пароль' })).toBeOnTheScreen();
  });

  it('maps an autofill kind to the platform hints and a fitting keyboard', async () => {
    await render(<TextField label="Почта" value="" onChangeText={jest.fn()} autofill="email" />);
    const input = screen.getByLabelText('Почта');

    expect(input.props.textContentType).toBe('emailAddress');
    expect(input.props.autoComplete).toBe('email');
    expect(input.props.keyboardType).toBe('email-address');
    expect(input.props.autoCapitalize).toBe('none');
    expect(input.props.autoCorrect).toBe(false);
  });

  it('uses the number pad for a one-time code', async () => {
    await render(
      <TextField label="Код" value="" onChangeText={jest.fn()} autofill="one-time-code" />,
    );

    expect(screen.getByLabelText('Код').props.keyboardType).toBe('number-pad');
  });
});
