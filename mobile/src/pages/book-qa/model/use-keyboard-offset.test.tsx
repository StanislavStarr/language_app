import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform, Text, View } from 'react-native';

import { useKeyboardOffset } from './use-keyboard-offset';

const LAYOUT = { nativeEvent: { layout: { x: 0, y: 16, width: 390, height: 600 } } };

type MeasureCallback = (x: number, y: number, width: number, height: number) => void;

function isMeasureCallback(value: unknown): value is MeasureCallback {
  return typeof value === 'function';
}

function measureAtWindowY(y: number) {
  jest.spyOn(View.prototype, 'measureInWindow').mockImplementation((...args: unknown[]) => {
    const [callback] = args;
    if (isMeasureCallback(callback)) {
      callback(0, y, 390, 600);
    }
  });
}

function Probe() {
  const { attachFrame, handleLayout, offset } = useKeyboardOffset();

  return (
    <View testID="frame" ref={attachFrame} onLayout={handleLayout}>
      <Text>{`offset ${String(offset)}`}</Text>
    </View>
  );
}

async function layOut() {
  await render(<Probe />);
  await fireEvent(screen.getByTestId('frame'), 'layout', LAYOUT);
}

describe('useKeyboardOffset', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('is the distance from the top of the window to the frame on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    measureAtWindowY(130);

    await layOut();

    expect(screen.getByText('offset 130')).toBeOnTheScreen();
  });

  it('measures again when the frame moves', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    measureAtWindowY(130);
    await layOut();

    jest.restoreAllMocks();
    measureAtWindowY(150);
    await fireEvent(screen.getByTestId('frame'), 'layout', LAYOUT);

    expect(screen.getByText('offset 150')).toBeOnTheScreen();
  });

  it('is zero before the frame is measured', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');

    await render(<Probe />);

    expect(screen.getByText('offset 0')).toBeOnTheScreen();
  });

  it('is zero on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    measureAtWindowY(130);

    await layOut();

    expect(screen.getByText('offset 0')).toBeOnTheScreen();
  });
});
