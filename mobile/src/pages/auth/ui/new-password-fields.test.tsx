import { fireEvent, render, screen } from '@testing-library/react-native';
import { getRandomBytes } from 'expo-crypto';
import { useState } from 'react';

import { unmetPasswordRequirements } from '@/entities/session';

import { MISMATCH_MESSAGE, NewPasswordFields, WEAK_PASSWORD_MESSAGE } from './new-password-fields';

function Harness({ submitted = false }: { submitted?: boolean }) {
  const [values, setValues] = useState({ password: '', confirmation: '' });
  return (
    <NewPasswordFields
      email="reader@example.com"
      password={values.password}
      confirmation={values.confirmation}
      submitted={submitted}
      onChange={setValues}
    />
  );
}

describe('NewPasswordFields', () => {
  beforeEach(() => {
    jest
      .mocked(getRandomBytes)
      .mockImplementation((length) =>
        Uint8Array.from({ length }, (_, index) => (index * 37 + 11) % 200),
      );
  });

  it('gives new-password autofill hints to both fields', async () => {
    await render(<Harness />);

    expect(screen.getByLabelText('Пароль').props.textContentType).toBe('newPassword');
    expect(screen.getByLabelText('Повтор пароля').props.textContentType).toBe('newPassword');
  });

  it('shows the five main rules, none met for an empty password', async () => {
    await render(<Harness />);

    expect(screen.getByLabelText('Не меньше 8 символов: не выполнено')).toBeTruthy();
    expect(screen.getByLabelText('Спецсимвол, например ! или #: не выполнено')).toBeTruthy();
  });

  it('adds a rule that is broken only when it is broken', async () => {
    await render(<Harness />);

    await fireEvent.changeText(screen.getByLabelText('Пароль'), 'Пароль');

    expect(
      screen.getByLabelText('Только латинские буквы, цифры и знаки без пробелов: не выполнено'),
    ).toBeTruthy();
  });

  it('shows the mismatch only after a submit attempt', async () => {
    const { rerender } = await render(<Harness />);
    await fireEvent.changeText(screen.getByLabelText('Пароль'), 'Valid-Pass-1');
    await fireEvent.changeText(screen.getByLabelText('Повтор пароля'), 'other');
    expect(screen.queryByText(MISMATCH_MESSAGE)).toBeNull();

    await rerender(<Harness submitted />);

    expect(screen.getByText(MISMATCH_MESSAGE)).toBeTruthy();
  });

  it('flags a weak password after a submit attempt even when the repeat matches', async () => {
    const { rerender } = await render(<Harness />);
    await fireEvent.changeText(screen.getByLabelText('Пароль'), 'weakpass');
    await fireEvent.changeText(screen.getByLabelText('Повтор пароля'), 'weakpass');
    expect(screen.queryByText(WEAK_PASSWORD_MESSAGE)).toBeNull();

    await rerender(<Harness submitted />);

    expect(screen.getByText(WEAK_PASSWORD_MESSAGE)).toBeTruthy();
  });
});

describe('NewPasswordFields generator', () => {
  it('fills both fields with the same generated password that meets the rule', async () => {
    await render(<Harness />);

    await fireEvent.press(screen.getByRole('button', { name: 'Придумать пароль' }));

    const password: string = screen.getByLabelText('Пароль').props.value;
    expect(password).toHaveLength(16);
    expect(screen.getByLabelText('Повтор пароля').props.value).toBe(password);
    expect(unmetPasswordRequirements(password, 'reader@example.com')).toEqual([]);
  });
});
