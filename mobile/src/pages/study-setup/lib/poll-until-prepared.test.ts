import type { EnrichmentStatus } from '@/entities/vocabulary-item';

import { pollUntilPrepared } from './poll-until-prepared';

type Round = Record<string, EnrichmentStatus> | 'error';

const STILL_WAITING: Round[] = Array.from({ length: 50 }, () => ({ a: 'enriching' }));

function run(
  itemIds: string[],
  rounds: Round[],
  options: { maxWaitMs?: number; cancelAfter?: number } = {},
) {
  const asked: (readonly string[])[] = [];
  const progress: number[] = [];
  const waits: number[] = [];
  const script = [...rounds];
  const result = pollUntilPrepared({
    itemIds,
    fetchStatuses: (ids) => {
      asked.push(ids);
      const round = script.shift() ?? {};
      if (round === 'error') {
        return Promise.reject(new Error('rate limited'));
      }
      return Promise.resolve(new Map(Object.entries(round)));
    },
    wait: (ms) => {
      waits.push(ms);
      return Promise.resolve();
    },
    intervalMs: 3_000,
    maxWaitMs: options.maxWaitMs ?? 90_000,
    onProgress: (finished) => progress.push(finished),
    isCancelled: () => options.cancelAfter !== undefined && waits.length >= options.cancelAfter,
  });
  return { result, asked, progress, waits };
}

describe('pollUntilPrepared', () => {
  it('asks for all the waiting cards in one request and then only for those still waiting', async () => {
    const { result, asked, progress } = run(
      ['a', 'b'],
      [{ a: 'ready', b: 'enriching' }, { b: 'partial' }],
    );

    const statuses = await result;

    expect(asked).toEqual([['a', 'b'], ['b']]);
    expect(progress).toEqual([1, 2]);
    expect([...statuses]).toEqual([
      ['a', 'ready'],
      ['b', 'partial'],
    ]);
  });

  it('keeps a failed card as it is and stops when nothing is left to wait for', async () => {
    const { result, waits } = run(['a'], [{ a: 'failed' }]);

    expect((await result).get('a')).toBe('failed');
    expect(waits).toEqual([]);
  });

  it('treats a card that the server no longer knows as failed', async () => {
    const { result } = run(['a', 'b'], [{ a: 'ready' }]);

    expect((await result).get('b')).toBe('failed');
  });

  it('waits the given interval between rounds', async () => {
    const { result, waits } = run(['a'], [{ a: 'enriching' }, { a: 'enriching' }, { a: 'ready' }]);

    await result;

    expect(waits).toEqual([3_000, 3_000]);
  });

  it('survives a failed request and asks again', async () => {
    const { result, asked } = run(['a'], ['error', 'error', { a: 'ready' }]);

    expect((await result).get('a')).toBe('ready');
    expect(asked).toHaveLength(3);
  });

  it('gives up after the longest wait and reports the card as still being prepared', async () => {
    const { result } = run(['a'], STILL_WAITING, { maxWaitMs: 6_000 });

    expect((await result).get('a')).toBe('enriching');
  });

  it('stops asking when the screen is gone', async () => {
    const { result, asked } = run(['a'], STILL_WAITING, { cancelAfter: 2 });

    await result;

    expect(asked).toHaveLength(2);
  });

  it('has nothing to do for an empty list', async () => {
    const { result, asked } = run([], []);

    expect([...(await result)]).toEqual([]);
    expect(asked).toEqual([]);
  });
});
