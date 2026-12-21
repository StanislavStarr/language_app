import { phrasalVerb } from '@/shared/testing';

import { listedTexts } from './listed-texts';

describe('listedTexts', () => {
  it('collects every expression together with its inflected forms in lower case', () => {
    const texts = listedTexts([
      phrasalVerb({
        expression: 'Look forward to',
        forms: ['looked forward to', 'looks forward to'],
      }),
      phrasalVerb({ id: 2, expression: 'give up', forms: [] }),
    ]);

    expect([...texts].sort()).toEqual([
      'give up',
      'look forward to',
      'looked forward to',
      'looks forward to',
    ]);
  });

  it('is empty for an empty list', () => {
    expect(listedTexts([]).size).toBe(0);
  });
});
