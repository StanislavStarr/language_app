import { act, renderHook } from '@testing-library/react-native';

import { PULL_SPINNER_MAX_MS, usePullToRefresh } from './use-pull-to-refresh';

function neverFinishes(): Promise<unknown> {
  return new Promise(() => undefined);
}

describe('usePullToRefresh', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('does not spin until the list is pulled', async () => {
    const { result } = await renderHook(() => usePullToRefresh(jest.fn()));

    expect(result.current.refreshing).toBe(false);
  });

  it('spins while the list reloads and stops when it is done', async () => {
    let finish: () => void = () => undefined;
    const refetch = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const { result } = await renderHook(() => usePullToRefresh(refetch));

    await act(async () => {
      result.current.onRefresh();
    });
    expect(result.current.refreshing).toBe(true);
    expect(refetch).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish();
    });
    expect(result.current.refreshing).toBe(false);
  });

  it('stops spinning after a limit when the reload drags on', async () => {
    const { result } = await renderHook(() => usePullToRefresh(neverFinishes));

    await act(async () => {
      result.current.onRefresh();
    });
    expect(result.current.refreshing).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(PULL_SPINNER_MAX_MS);
    });
    expect(result.current.refreshing).toBe(false);
  });
});
