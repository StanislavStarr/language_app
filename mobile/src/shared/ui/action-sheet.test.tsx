import { fireEvent, render, screen } from '@testing-library/react-native';

import { ActionSheet } from './action-sheet';

describe('ActionSheet', () => {
  it('runs the chosen action and closes', async () => {
    const onClose = jest.fn();
    const onRename = jest.fn();
    await render(
      <ActionSheet
        actions={[
          { label: 'Переименовать', onPress: onRename },
          { label: 'Удалить тему', destructive: true, onPress: jest.fn() },
        ]}
        onClose={onClose}
      />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Переименовать' }));

    expect(onRename).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes without running anything on cancel', async () => {
    const onClose = jest.fn();
    const onAction = jest.fn();
    await render(
      <ActionSheet actions={[{ label: 'Удалить', onPress: onAction }]} onClose={onClose} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Отмена' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onAction).not.toHaveBeenCalled();
  });
});
