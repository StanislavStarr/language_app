import { vocabularyItem } from '@/shared/testing';

import { isReadyForStudy } from './is-ready-for-study';

describe('isReadyForStudy', () => {
  it.each([
    ['ready', true],
    ['partial', true],
    ['pending', false],
    ['enriching', false],
    ['failed', false],
  ] as const)('%s → %s', (status, expected) => {
    expect(isReadyForStudy(vocabularyItem({ enrichment_status: status }))).toBe(expected);
  });
});
