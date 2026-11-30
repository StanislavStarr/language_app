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
});
