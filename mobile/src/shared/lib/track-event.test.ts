import { installFakeBackend } from '@/shared/testing';

import {
  FLUSH_DELAY_MS,
  flushEvents,
  MAX_BATCH_SIZE,
  resetTrackedEvents,
  trackEvent,
} from './track-event';

const EVENTS_URL = 'POST /api/v1/events';

describe('trackEvent', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    resetTrackedEvents();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('sends quick events as one batch after a short delay', async () => {
    const backend = installFakeBackend({ [EVENTS_URL]: { status: 204 } });

    trackEvent('word_tapped', { book_id: 'b1' });
    trackEvent('book_opened');
    expect(backend.callsTo(EVENTS_URL)).toHaveLength(0);
    await jest.advanceTimersByTimeAsync(FLUSH_DELAY_MS);

    expect(backend.callsTo(EVENTS_URL)).toEqual([
      {
        events: [
          { name: 'word_tapped', payload: { book_id: 'b1' } },
          { name: 'book_opened', payload: {} },
        ],
      },
    ]);
  });

  it('sends a full queue at once, in batches of at most twenty', async () => {
    const backend = installFakeBackend({ [EVENTS_URL]: { status: 204 } });

    for (let i = 0; i < MAX_BATCH_SIZE + 1; i += 1) {
      trackEvent('word_tapped');
    }
    await jest.advanceTimersByTimeAsync(0);

    const sizes = backend
      .callsTo(EVENTS_URL)
      .map((body) => (Array.isArray(body.events) ? body.events.length : -1));
    expect(sizes).toEqual([MAX_BATCH_SIZE, 1]);
  });

  it('drops a batch the server rejects without throwing', async () => {
    installFakeBackend({ [EVENTS_URL]: { status: 422, body: { detail: [] } } });

    trackEvent('word_tapped');

    await expect(flushEvents()).resolves.toBeUndefined();
  });
});
