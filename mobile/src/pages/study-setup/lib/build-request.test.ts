import { buildRequest } from './build-request';

describe('buildRequest', () => {
  it('asks for a random session of the chosen size in a collection', () => {
    expect(buildRequest({ mode: 'random', size: 10, collectionId: 'c1' })).toEqual({
      mode: 'random',
      size: 10,
      collection_id: 'c1',
    });
  });

  it('sends the chosen words for a manual session', () => {
    expect(buildRequest({ mode: 'manual', itemIds: ['a', 'b', 'c'] })).toEqual({
      mode: 'manual',
      item_ids: ['a', 'b', 'c'],
      size: 3,
      collection_id: undefined,
    });
  });

  it('asks only for a size when studying irregular verbs', () => {
    expect(buildRequest({ mode: 'random', size: 7, irregularVerbs: true })).toEqual({
      kind: 'irregular_verbs',
      size: 7,
    });
  });

  it('sends the chosen mechanics when there are any', () => {
    expect(buildRequest({ mode: 'random', size: 5, mechanics: ['matching', 'assemble'] })).toEqual({
      mode: 'random',
      size: 5,
      collection_id: undefined,
      mechanics: ['matching', 'assemble'],
    });
  });
});
