import { AppState } from 'react-native';

import { apiClient, type components, reportUnexpectedError } from '@/shared/api';

type ClientEvent = components['schemas']['ClientEvent'];
export type EventName = ClientEvent['name'];
export type EventPayload = NonNullable<ClientEvent['payload']>;

export const MAX_BATCH_SIZE = 20;
export const FLUSH_DELAY_MS = 5000;

let queue: ClientEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;

function clearTimer(): void {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
}

async function send(events: ClientEvent[]): Promise<void> {
  try {
    await apiClient.POST('/api/v1/events', { body: { events } });
  } catch (error) {
    reportUnexpectedError('events not sent', error);
  }
}

export async function flushEvents(): Promise<void> {
  clearTimer();
  while (queue.length > 0) {
    const batch = queue.slice(0, MAX_BATCH_SIZE);
    queue = queue.slice(MAX_BATCH_SIZE);
    await send(batch);
  }
}

function flushWhenLeavingForeground(): void {
  if (listening) {
    return;
  }
  listening = true;
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') {
      void flushEvents();
    }
  });
}

export function trackEvent(name: EventName, payload: EventPayload = {}): void {
  flushWhenLeavingForeground();
  queue.push({ name, payload });
  if (queue.length >= MAX_BATCH_SIZE) {
    void flushEvents();
  } else if (timer === null) {
    timer = setTimeout(() => {
      timer = null;
      void flushEvents();
    }, FLUSH_DELAY_MS);
  }
}

export function resetTrackedEvents(): void {
  clearTimer();
  queue = [];
}
