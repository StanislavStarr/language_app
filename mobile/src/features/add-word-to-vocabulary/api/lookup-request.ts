import { apiClient, unwrap } from '@/shared/api';

import type { LookupTarget } from '../model/lookup-target';

export function requestLookup(target: LookupTarget) {
  return unwrap(
    apiClient.POST('/api/v1/lexemes/lookup', {
      body:
        target.kind === 'manual'
          ? { source: 'manual', text: target.text, context_sentence: target.context }
          : {
              source: 'book',
              book_id: target.bookId,
              paragraph_id: target.paragraphId,
              char_start: target.charStart,
              char_end: target.charEnd,
            },
    }),
  );
}
