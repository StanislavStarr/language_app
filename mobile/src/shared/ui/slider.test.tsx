import { fireEvent, render, screen } from '@testing-library/react-native';

import { Slider } from './slider';

function press(action: 'increment' | 'decrement') {
  return fireEvent(screen.getByRole('adjustable', { name: 'Яркость' }), 'accessibilityAction', {
    nativeEvent: { actionName: action },
  });
}

describe('Slider', () => {
  it('reports its value to a screen reader and moves it by a step', async () => {
    const onChange = jest.fn();
    await render(
      <Slider label="Яркость" value={0.5} min={0} max={1} step={0.1} onChange={onChange} />,
    );

    expect(screen.getByRole('adjustable', { name: 'Яркость' })).toHaveAccessibilityValue({
      min: 0,
      max: 1,
      now: 0.5,
      text: '50%',
    });
    await press('increment');
    await press('decrement');

    expect(onChange).toHaveBeenNthCalledWith(1, 0.6);
    expect(onChange).toHaveBeenNthCalledWith(2, 0.4);
  });

  it('stays inside its range', async () => {
    const onChange = jest.fn();
    await render(
      <Slider label="Яркость" value={1} min={0} max={1} step={0.1} onChange={onChange} />,
    );

    await press('increment');

    expect(onChange).toHaveBeenCalledWith(1);
  });
});
