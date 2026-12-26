import { render, screen } from '@testing-library/react-native';

import { ENRICHMENT_STATUS_LABEL } from '../lib/enrichment-status';
import type { EnrichmentStatus } from '../model/types';
import { EnrichmentStatusBadge } from './enrichment-status-badge';

const STATUSES: EnrichmentStatus[] = ['enriching', 'ready', 'partial', 'failed'];

describe('EnrichmentStatusBadge', () => {
  it.each(STATUSES)('shows the label for the %s status', async (status) => {
    await render(<EnrichmentStatusBadge status={status} />);

    expect(screen.getByText(ENRICHMENT_STATUS_LABEL[status])).toBeOnTheScreen();
    expect(screen.getByLabelText(`Карточка: ${ENRICHMENT_STATUS_LABEL[status]}`)).toBeOnTheScreen();
  });

  it('shows nothing for a word that has not been opened for study yet', async () => {
    await render(<EnrichmentStatusBadge status="pending" />);

    expect(screen.queryByText(ENRICHMENT_STATUS_LABEL.pending)).not.toBeOnTheScreen();
  });
});
