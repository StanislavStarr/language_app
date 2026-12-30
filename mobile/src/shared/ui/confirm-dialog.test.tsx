import { fireEvent, render, screen } from '@testing-library/react-native';

import { ConfirmDialog } from './confirm-dialog';

function renderDialog(onConfirm = jest.fn(), onCancel = jest.fn(), loading = false) {
  return render(
    <ConfirmDialog
      title="Прекратить урок?"
      message="Прогресс этого урока будет потерян."
      confirmLabel="Прекратить"
      loading={loading}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );
}

describe('ConfirmDialog', () => {
  it('shows the question and confirms', async () => {
    const onConfirm = jest.fn();
    await renderDialog(onConfirm);

    expect(screen.getByText('Прогресс этого урока будет потерян.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Прекратить' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('cancels without confirming', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await renderDialog(onConfirm, onCancel);

    await fireEvent.press(screen.getByRole('button', { name: 'Отмена' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('closes without choosing when the area outside the window is tapped', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await renderDialog(onConfirm, onCancel);

    await fireEvent.press(
      screen.getByTestId('confirm-dialog-backdrop', { includeHiddenElements: true }),
    );

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('closes through onDismiss when it is given and does not treat the window itself as outside', async () => {
    const onCancel = jest.fn();
    const onDismiss = jest.fn();
    await render(
      <ConfirmDialog
        title="Есть незаконченный урок"
        message="Если начать новый, прогресс будет потерян."
        confirmLabel="Начать новый"
        cancelLabel="Продолжить прежний"
        onConfirm={jest.fn()}
        onCancel={onCancel}
        onDismiss={onDismiss}
      />,
    );

    await fireEvent.press(screen.getByText('Есть незаконченный урок'));
    expect(onDismiss).not.toHaveBeenCalled();
    await fireEvent.press(
      screen.getByTestId('confirm-dialog-backdrop', { includeHiddenElements: true }),
    );

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('ignores taps outside the window while the action runs', async () => {
    const onCancel = jest.fn();
    await renderDialog(jest.fn(), onCancel, true);

    await fireEvent.press(
      screen.getByTestId('confirm-dialog-backdrop', { includeHiddenElements: true }),
    );

    expect(onCancel).not.toHaveBeenCalled();
  });

  it('cannot be cancelled while the action runs', async () => {
    const onCancel = jest.fn();
    await renderDialog(jest.fn(), onCancel, true);

    await fireEvent.press(screen.getByRole('button', { name: 'Отмена' }));

    expect(onCancel).not.toHaveBeenCalled();
  });
});
