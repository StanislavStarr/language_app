import { act, renderHook } from '@testing-library/react-native';
import * as Brightness from 'expo-brightness';
import { AppState, type AppStateStatus, Platform } from 'react-native';

import { FADE_STEPS, resetBrightnessControlForTests } from './brightness-control';
import { useReaderBrightness } from './use-reader-brightness';
import { useSystemBrightness } from './use-system-brightness';

const mockSet = jest.mocked(Brightness.setBrightnessAsync);
const mockGet = jest.mocked(Brightness.getBrightnessAsync);
const mockGetSystem = jest.mocked(Brightness.getSystemBrightnessAsync);
const mockRestore = jest.mocked(Brightness.restoreSystemBrightnessAsync);

let emitAppState: (state: AppStateStatus) => void = () => undefined;

async function flush() {
  await act(async () => {
    await jest.runAllTimersAsync();
  });
}

const mounted: { unmount: () => void }[] = [];

async function renderBrightness(initial: number | null) {
  const rendered = await renderHook(
    (value: number | null) => {
      useReaderBrightness(value);
    },
    { initialProps: initial },
  );
  mounted.push(rendered);
  return rendered;
}

async function closeEverything() {
  await act(async () => {
    mounted.splice(0).forEach(({ unmount }) => {
      unmount();
    });
    await jest.runAllTimersAsync();
  });
}

describe('useReaderBrightness', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetBrightnessControlForTests();
    mockSet.mockClear();
    mockGet.mockClear();
    mockGetSystem.mockClear();
    mockRestore.mockClear();
    mockGet.mockResolvedValue(0.6);
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      emitAppState = listener;
      return { remove: jest.fn() };
    });
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(async () => {
    await closeEverything();
    jest.restoreAllMocks();
  });

  it('does not touch the system brightness while the reader has none chosen', async () => {
    await renderBrightness(null);
    await flush();

    expect(mockGet).not.toHaveBeenCalled();
    expect(mockSet).not.toHaveBeenCalled();
  });

  it('remembers the system value on iOS and then applies the chosen one', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderBrightness(0.3);
    await flush();

    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockSet).toHaveBeenCalledWith(0.3);
  });

  it('reads nothing on Android because the system takes the screen back by itself', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderBrightness(0.3);
    await flush();

    expect(mockGet).not.toHaveBeenCalled();
    expect(mockSet).toHaveBeenCalledWith(0.3);
  });

  it('brightens the screen to the chosen value in small steps on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderBrightness(0.2);
    await flush();

    const values = mockSet.mock.calls.map(([value]) => value);
    expect(values.length).toBe(FADE_STEPS);
    expect(values[0]).toBeLessThan(0.6);
    expect(values[0]).toBeGreaterThan(0.2);
    expect(values.at(-1)).toBe(0.2);
    expect(values).toEqual([...values].sort((a, b) => b - a));
  });

  it('sets the chosen value at once on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderBrightness(0.2);
    await flush();

    expect(mockSet.mock.calls).toEqual([[0.2]]);
  });

  it('fades back to the earlier value in small steps when the reader closes on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const { unmount } = await renderBrightness(0.2);
    await flush();
    mockSet.mockClear();

    await unmount();
    await flush();

    const values = mockSet.mock.calls.map(([value]) => value);
    expect(values.length).toBe(FADE_STEPS);
    expect(values.at(-1)).toBe(0.6);
    expect(values).toEqual([...values].sort((a, b) => a - b));
  });

  it('gives the brightness back at once when the app is leaving, with no time for a fade', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderBrightness(0.2);
    await flush();
    mockSet.mockClear();

    await act(() => {
      emitAppState('inactive');
    });
    await flush();

    expect(mockSet.mock.calls).toEqual([[0.6]]);
  });

  it('follows the slider without restoring in between', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const { rerender } = await renderBrightness(0.3);
    await flush();

    await rerender(0.5);
    await flush();

    expect(mockSet).toHaveBeenLastCalledWith(0.5);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('hands the screen back to the system on Android when the reader closes', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { unmount } = await renderBrightness(0.3);
    await flush();

    await unmount();
    await flush();

    expect(mockRestore).toHaveBeenCalledTimes(1);
  });

  it('puts the earlier value back on iOS when the reader closes', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const { unmount } = await renderBrightness(0.3);
    await flush();

    await unmount();
    await flush();

    expect(mockSet).toHaveBeenLastCalledWith(0.6);
    expect(mockRestore).not.toHaveBeenCalled();
  });

  it.each(['inactive', 'background'] as const)(
    'gives the brightness back as soon as the app is %s and takes it again on return',
    async (state) => {
      jest.replaceProperty(Platform, 'OS', 'ios');
      await renderBrightness(0.3);
      await flush();

      await act(() => {
        emitAppState(state);
      });
      await flush();
      expect(mockSet).toHaveBeenLastCalledWith(0.6);

      await act(() => {
        emitAppState('active');
      });
      await flush();
      expect(mockSet).toHaveBeenLastCalledWith(0.3);
    },
  );

  it('hands the screen back to the system on Android when the app goes to the background', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderBrightness(0.3);
    await flush();

    await act(() => {
      emitAppState('background');
    });
    await flush();

    expect(mockRestore).toHaveBeenCalledTimes(1);
  });

  it('gives the brightness back when the reader goes back to the system value', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { rerender } = await renderBrightness(0.3);
    await flush();

    await rerender(null);
    await flush();

    expect(mockRestore).toHaveBeenCalledTimes(1);
  });

  it('keeps the earlier value when a second reader opens over the first and closes', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderBrightness(0.3);
    await flush();
    mockGet.mockResolvedValue(0.3);
    const second = await renderBrightness(0.3);
    await flush();
    mockSet.mockClear();

    await second.unmount();
    await flush();

    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockSet).not.toHaveBeenCalled();
  });

  it('restores once, only after the last reader is gone', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const first = await renderBrightness(0.3);
    await flush();
    const second = await renderBrightness(0.4);
    await flush();

    await second.unmount();
    await flush();
    expect(mockRestore).not.toHaveBeenCalled();

    await first.unmount();
    await flush();
    expect(mockRestore).toHaveBeenCalledTimes(1);
  });

  it('keeps working after a failure', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    mockSet.mockRejectedValueOnce(new Error('denied'));
    const { rerender } = await renderBrightness(0.3);
    await flush();

    await rerender(0.5);
    await flush();

    expect(mockSet).toHaveBeenLastCalledWith(0.5);
  });
});

describe('useSystemBrightness', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetBrightnessControlForTests();
    mockGet.mockClear();
    mockGetSystem.mockClear();
    mockGet.mockResolvedValue(0.6);
    mockGetSystem.mockResolvedValue(0.7);
  });

  afterEach(async () => {
    await closeEverything();
    jest.restoreAllMocks();
  });

  it('reads the current screen value on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const { result } = await renderHook(() => useSystemBrightness(true));
    await flush();

    expect(result.current).toBe(0.6);
  });

  it('reads the system setting on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { result } = await renderHook(() => useSystemBrightness(true));
    await flush();

    expect(result.current).toBe(0.7);
  });

  it('reads nothing when the reader sets the brightness itself', async () => {
    const { result } = await renderHook(() => useSystemBrightness(false));
    await flush();

    expect(result.current).toBeNull();
    expect(mockGet).not.toHaveBeenCalled();
  });
});
