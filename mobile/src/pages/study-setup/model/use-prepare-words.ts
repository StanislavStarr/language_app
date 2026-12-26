import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  type EnrichmentStatus,
  isStudyReadyStatus,
  vocabularyKeys,
} from '@/entities/vocabulary-item';
import { isPlanRequiredError } from '@/shared/api';

import { fetchStatuses } from '../api/fetch-statuses';
import { type PrepareRequest, requestPreparation } from '../api/request-preparation';
import { PREPARE_MAX_WAIT_MS, PREPARE_POLL_INTERVAL_MS } from '../config/polling';
import { pollUntilPrepared } from '../lib/poll-until-prepared';

export type PrepareProgress = { finished: number; total: number };

export type PrepareResult = {
  readyIds: readonly string[];
  limitReached: boolean;
  planClosed: boolean;
  cancelled: boolean;
};

const PLAN_CLOSED: PrepareResult = {
  readyIds: [],
  limitReached: false,
  planClosed: true,
  cancelled: false,
};

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function usePrepareWords() {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<PrepareProgress | null>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
    };
  }, []);

  const prepare = useCallback(
    async (request: PrepareRequest): Promise<PrepareResult> => {
      setProgress({ finished: 0, total: 0 });
      try {
        const batch = await requestPreparation(request);
        const statuses = new Map<string, EnrichmentStatus>(
          batch.items.map((item) => [item.id, item.enrichment_status]),
        );
        const waiting = batch.items
          .filter((item) => item.enrichment_status === 'enriching')
          .map((item) => item.id);
        setProgress({ finished: statuses.size - waiting.length, total: statuses.size });
        const polled = await pollUntilPrepared({
          itemIds: waiting,
          fetchStatuses,
          wait,
          intervalMs: PREPARE_POLL_INTERVAL_MS,
          maxWaitMs: PREPARE_MAX_WAIT_MS,
          onProgress: (finished) => {
            setProgress({
              finished: statuses.size - waiting.length + finished,
              total: statuses.size,
            });
          },
          isCancelled: () => cancelled.current,
        });
        for (const [id, status] of polled) {
          statuses.set(id, status);
        }
        await queryClient.invalidateQueries({ queryKey: vocabularyKeys.all() });
        return {
          readyIds: [...statuses]
            .filter(([, status]) => isStudyReadyStatus(status))
            .map(([id]) => id),
          limitReached: batch.limit_reached,
          planClosed: false,
          cancelled: cancelled.current,
        };
      } catch (error) {
        if (cancelled.current) {
          return { ...PLAN_CLOSED, planClosed: false, cancelled: true };
        }
        if (isPlanRequiredError(error)) {
          return PLAN_CLOSED;
        }
        throw error;
      } finally {
        if (!cancelled.current) {
          setProgress(null);
        }
      }
    },
    [queryClient],
  );

  return { prepare, progress, preparing: progress !== null };
}
