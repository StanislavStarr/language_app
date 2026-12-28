import { ApiError, NETWORK_ERROR_CODE } from './api-error';
import { fetchOrThrowNetworkError, READ_REQUEST_TIMEOUT_MS } from './network-fetch';

function hangsUntilAborted(): jest.SpyInstance {
  return jest.spyOn(globalThis, 'fetch').mockImplementation(
    (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new Error('Aborted'));
        });
      }),
  );
}

describe('fetchOrThrowNetworkError', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns the response when fetch succeeds', async () => {
    const response = new Response('{}', { status: 200 });
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(response);

    await expect(fetchOrThrowNetworkError(new Request('http://api.test/x'))).resolves.toBe(
      response,
    );
  });

  it('turns a failed fetch into a network ApiError', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));

    const thrown = await fetchOrThrowNetworkError(new Request('http://api.test/x')).catch(
      (caught: unknown) => caught,
    );

    expect(thrown).toBeInstanceOf(ApiError);
    expect(thrown).toMatchObject({ code: NETWORK_ERROR_CODE, message: 'Network request failed' });
  });

  describe('with a request that never answers', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('gives up on a read after the timeout and reports a network error', async () => {
      hangsUntilAborted();
      const outcome = fetchOrThrowNetworkError(new Request('http://api.test/books')).catch(
        (caught: unknown) => caught,
      );

      jest.advanceTimersByTime(READ_REQUEST_TIMEOUT_MS);

      expect(await outcome).toMatchObject({ code: NETWORK_ERROR_CODE });
    });

    it('does not cut a write short', async () => {
      const spy = hangsUntilAborted();
      let settled = false;
      void fetchOrThrowNetworkError(new Request('http://api.test/ask', { method: 'POST' })).finally(
        () => {
          settled = true;
        },
      );

      jest.advanceTimersByTime(READ_REQUEST_TIMEOUT_MS * 3);
      await Promise.resolve();

      expect(settled).toBe(false);
      expect(spy).toHaveBeenCalledWith(expect.anything(), undefined);
    });

    it('stops the timer once a read has answered', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }));

      await fetchOrThrowNetworkError(new Request('http://api.test/books'));

      expect(jest.getTimerCount()).toBe(0);
    });
  });
});
