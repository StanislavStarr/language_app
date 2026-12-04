import { act, renderHook } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import { useKeyboardVisible } from './use-keyboard-visible';

type Listener = () => void;

function captureKeyboardListeners() {
  const listeners = new Map<string, Listener>();
  const remove = jest.fn();
  jest.spyOn(Keyboard, 'addListener').mockImplementation((event, listener) => {
    listeners.set(event, () => {
      listener({
        duration: 0,
        easing: 'keyboard',
        endCoordinates: { height: 0, screenX: 0, screenY: 0, width: 0 },
        startCoordinates: { height: 0, screenX: 0, screenY: 0, width: 0 },
        isEventFromThisApp: true,
      });
    });
    return { remove };
  });
  return { listeners, remove };
}

describe('useKeyboardVisible', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('follows the keyboard showing and hiding', async () => {
    const { listeners } = captureKeyboardListeners();
    const { result } = await renderHook(() => useKeyboardVisible());
    expect(result.current).toBe(false);

    await act(async () => {
      listeners.get('keyboardDidShow')?.();
    });
    expect(result.current).toBe(true);

    await act(async () => {
      listeners.get('keyboardDidHide')?.();
    });
    expect(result.current).toBe(false);
  });

  it('stops listening when the screen goes away', async () => {
    const { listeners, remove } = captureKeyboardListeners();
    const { unmount } = await renderHook(() => useKeyboardVisible());

    await unmount();

    expect(remove).toHaveBeenCalledTimes(listeners.size);
  });
});
