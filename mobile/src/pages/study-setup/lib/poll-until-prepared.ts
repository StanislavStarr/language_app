import type { EnrichmentStatus } from '@/entities/vocabulary-item';

type Input = {
  itemIds: readonly string[];
  fetchStatuses: (itemIds: readonly string[]) => Promise<ReadonlyMap<string, EnrichmentStatus>>;
  wait: (ms: number) => Promise<void>;
  intervalMs: number;
  maxWaitMs: number;
  onProgress: (finished: number) => void;
  isCancelled: () => boolean;
};

async function freshStatuses(
  waiting: readonly string[],
  fetchStatuses: Input['fetchStatuses'],
): Promise<ReadonlyMap<string, EnrichmentStatus>> {
  try {
    const known = await fetchStatuses(waiting);
    return new Map(waiting.map((id) => [id, known.get(id) ?? 'failed']));
  } catch {
    return new Map();
  }
}

export async function pollUntilPrepared({
  itemIds,
  fetchStatuses,
  wait,
  intervalMs,
  maxWaitMs,
  onProgress,
  isCancelled,
}: Input): Promise<ReadonlyMap<string, EnrichmentStatus>> {
  const statuses = new Map<string, EnrichmentStatus>(itemIds.map((id) => [id, 'enriching']));
  let waited = 0;
  while (waited <= maxWaitMs && !isCancelled()) {
    const waiting = [...statuses].filter(([, status]) => status === 'enriching').map(([id]) => id);
    if (waiting.length === 0) {
      break;
    }
    for (const [id, status] of await freshStatuses(waiting, fetchStatuses)) {
      statuses.set(id, status);
    }
    const stillWaiting = [...statuses.values()].filter((status) => status === 'enriching');
    onProgress(statuses.size - stillWaiting.length);
    if (stillWaiting.length === 0) {
      break;
    }
    await wait(intervalMs);
    waited += intervalMs;
  }
  return statuses;
}
