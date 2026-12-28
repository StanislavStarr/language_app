import { ApiError, NETWORK_ERROR_CODE } from './api-error';

export const READ_REQUEST_TIMEOUT_MS = 20_000;

function startReadTimeout() {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, READ_REQUEST_TIMEOUT_MS);
  return {
    signal: controller.signal,
    stop: () => {
      clearTimeout(timer);
    },
  };
}

export async function fetchOrThrowNetworkError(request: Request): Promise<Response> {
  const timeout = request.method === 'GET' ? startReadTimeout() : null;
  try {
    return await fetch(request, timeout === null ? undefined : { signal: timeout.signal });
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : 'Network request failed';
    if (__DEV__) {
      const { origin, pathname } = new URL(request.url);
      console.warn(`[api] ${request.method} ${origin}${pathname} failed: ${message}`);
    }
    throw new ApiError(NETWORK_ERROR_CODE, message, null, null);
  } finally {
    timeout?.stop();
  }
}
