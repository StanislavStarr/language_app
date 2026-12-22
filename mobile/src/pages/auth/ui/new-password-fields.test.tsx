import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { getRandomBytes } from 'expo-crypto';
import { useState } from 'react';

import { useNoticeStore } from '@/shared/lib';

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
    useNoticeStore.setState({ notice: null, queue: [] });
    jest.mocked(Clipboard.setStringAsync).mockClear();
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

  it('shows the four main rules, none met for an empty password', async () => {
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

  it('copies the generated password and says so', async () => {
    await render(<Harness />);
    await fireEvent.press(screen.getByRole('button', { name: 'Придумать пароль' }));
    const password: string = screen.getByLabelText('Пароль').props.value;

    await fireEvent.press(screen.getByRole('button', { name: 'Скопировать' }));

    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(password);
    expect(useNoticeStore.getState().notice?.message).toBe('Пароль скопирован');
    expect(screen.getByText(/менеджере паролей/)).toBeTruthy();
  });

  it('flags a weak password after a submit attempt even when the repeat matches', async () => {
    const { rerender } = await render(<Harness />);
    await fireEvent.changeText(screen.getByLabelText('Пароль'), 'weakpass');
    await fireEvent.changeText(screen.getByLabelText('Повтор пароля'), 'weakpass');
    expect(screen.queryByText(WEAK_PASSWORD_MESSAGE)).toBeNull();

    await rerender(<Harness submitted />);

    expect(screen.getByText(WEAK_PASSWORD_MESSAGE)).toBeTruthy();
  });

  it('drops the generated card once the password is edited by hand', async () => {
    await render(<Harness />);
    await fireEvent.press(screen.getByRole('button', { name: 'Придумать пароль' }));
    const generated: string = screen.getByLabelText('Пароль').props.value;

    await fireEvent.changeText(screen.getByLabelText('Пароль'), `${generated}1`);

    expect(screen.queryByText('Твой новый пароль')).toBeNull();
  });

  it('tells the user when copying fails', async () => {
    jest.mocked(Clipboard.setStringAsync).mockRejectedValueOnce(new Error('denied'));
    await render(<Harness />);
    await fireEvent.press(screen.getByRole('button', { name: 'Придумать пароль' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Скопировать' }));

    expect(useNoticeStore.getState().notice?.message).toMatch(/Не удалось скопировать/);
  });
});
