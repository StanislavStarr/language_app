import { fireEvent, render, screen } from '@testing-library/react-native';

import { Chip } from './chip';

describe('Chip', () => {
  it('is a plain label without a handler', async () => {
    await render(<Chip label="EN · A2" />);

    expect(screen.getByText('EN · A2')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });

  it('is a selectable button with a handler', async () => {
    const onPress = jest.fn();
    await render(<Chip label="Темы" selected onPress={onPress} />);

    const chip = screen.getByRole('button', { name: 'Темы' });
    expect(chip).toBeSelected();
    await fireEvent.press(chip);

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
