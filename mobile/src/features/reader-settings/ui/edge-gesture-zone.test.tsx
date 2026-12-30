import { fireEvent, render, screen } from '@testing-library/react-native';

import { BRIGHTNESS_RANGE } from '../lib/screen-tint';
import { EdgeGestureZone } from './edge-gesture-zone';

const HEIGHT = 400;
const START_Y = 200;

function touch(y: number, timestamp: number) {
  return {
    identifier: 0,
    touchActive: true,
    startPageX: 380,
    startPageY: START_Y,
    startTimeStamp: 0,
    currentPageX: 380,
    currentPageY: y,
    currentTimeStamp: timestamp,
    previousPageX: 380,
    previousPageY: START_Y,
    previousTimeStamp: 0,
  };
}

function gestureEvent(y: number, timestamp: number) {
  const current = touch(y, timestamp);
  return {
    nativeEvent: { touches: [], changedTouches: [], pageX: 380, pageY: y, timestamp },
    touchHistory: {
      touchBank: [current],
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: timestamp,
    },
  };
}

async function renderZone(value: number | null, onChange = jest.fn()) {
  await render(
    <EdgeGestureZone
      side="right"
      top={100}
      bottom={80}
      value={value}
      range={BRIGHTNESS_RANGE}
      label="Яркость"
      icon="sunny-outline"
      onChange={onChange}
    />,
  );
  const zone = screen.getByTestId('edge-zone-right');
  await fireEvent(zone, 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 28, height: HEIGHT } },
  });
  return { zone, onChange };
}

async function drag(zone: ReturnType<typeof screen.getByTestId>, to: number) {
  await fireEvent(zone, 'responderGrant', gestureEvent(START_Y, 10));
  await fireEvent(zone, 'responderMove', gestureEvent(to, 20));
}

describe('EdgeGestureZone', () => {
  it('raises the value when the finger moves up and shows it while the finger is down', async () => {
    const { zone, onChange } = await renderZone(0.5);

    await drag(zone, START_Y - 80);

    expect(onChange).toHaveBeenLastCalledWith(0.7);
    expect(screen.getByText('70%')).toBeOnTheScreen();
  });

  it('lowers the value when the finger moves down', async () => {
    const { zone, onChange } = await renderZone(0.5);

    await drag(zone, START_Y + 80);

    expect(onChange).toHaveBeenLastCalledWith(0.3);
  });

  it('hides the hint after the finger is lifted', async () => {
    const { zone } = await renderZone(0.5);
    await drag(zone, START_Y - 80);

    await fireEvent(zone, 'responderRelease', gestureEvent(START_Y - 80, 30));

    expect(screen.queryByText('70%')).toBeNull();
  });

  it('does nothing while the current value is still unknown', async () => {
    const { zone, onChange } = await renderZone(null);

    expect(zone.props.onStartShouldSetResponder()).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });
});
