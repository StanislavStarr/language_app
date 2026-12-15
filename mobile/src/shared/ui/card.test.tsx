import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppText } from './app-text';
import { Card } from './card';

describe('Card', () => {
  it.each(['default', 'accent', 'success'] as const)('renders the %s tone', async (tone) => {
    await render(
      <Card tone={tone}>
        <AppText>Содержимое</AppText>
      </Card>,
    );

    expect(screen.getByText('Содержимое')).toBeOnTheScreen();
  });

  it('becomes pressable with a handler', async () => {
    const onPress = jest.fn();
    await render(
      <Card onPress={onPress} accessibilityLabel="Книга">
        <AppText>Содержимое</AppText>
      </Card>,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Книга' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('casts a shadow only while it is lifted', async () => {
    await render(
      <>
        <Card>
          <AppText>Обычная</AppText>
        </Card>
        <Card lifted>
          <AppText>Поднятая</AppText>
        </Card>
      </>,
    );

    const resting = screen.getByText('Обычная').parent;
    const lifted = screen.getByText('Поднятая').parent;

    expect(resting?.props.style).not.toEqual(lifted?.props.style);
    expect(JSON.stringify(lifted?.props.style)).toContain('shadowOpacity');
    expect(JSON.stringify(resting?.props.style)).not.toContain('shadowOpacity');
  });
});
