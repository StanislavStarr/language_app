import type { EnrichmentStatus } from '../model/types';
import {
  ENRICHMENT_STATUS_LABEL,
  enrichmentPollInterval,
  hasEnrichmentInProgress,
  isEnrichmentInProgress,
} from './enrichment-status';

function itemWith(status: EnrichmentStatus) {
  return { enrichment_status: status };
}

describe('isEnrichmentInProgress', () => {
  it.each([
    ['pending', false],
    ['enriching', true],
    ['ready', false],
    ['partial', false],
    ['failed', false],
  ] as const)('is %s -> %s', (status, expected) => {
    expect(isEnrichmentInProgress(status)).toBe(expected);
  });
});

describe('hasEnrichmentInProgress', () => {
  it('is true when any card is still being prepared', () => {
    expect(hasEnrichmentInProgress([itemWith('ready'), itemWith('enriching')])).toBe(true);
  });

  it('is false when every card reached a final status', () => {
    expect(hasEnrichmentInProgress([itemWith('ready'), itemWith('failed')])).toBe(false);
  });

  it('is false for an empty list', () => {
    expect(hasEnrichmentInProgress([])).toBe(false);
  });
});

describe('ENRICHMENT_STATUS_LABEL', () => {
  it('has a distinct Russian label for every status', () => {
    const labels = Object.values(ENRICHMENT_STATUS_LABEL);

    expect(new Set(labels).size).toBe(5);
  });
});

describe('enrichmentPollInterval', () => {
  it('polls every 3 seconds while a card is being prepared', () => {
    expect(enrichmentPollInterval([{ enrichment_status: 'enriching' }])).toBe(3_000);
  });

  it('stops polling once every card reached a final status', () => {
    expect(enrichmentPollInterval([{ enrichment_status: 'ready' }])).toBe(false);
  });
});
