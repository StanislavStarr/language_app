import { addWordFlowReducer } from './add-word-flow';

describe('addWordFlowReducer', () => {
  it('moves from the form to the result after a search', () => {
    expect(addWordFlowReducer('form', { type: 'searched' })).toBe('result');
  });

  it('stays on the result when the search is repeated (typo suggestion)', () => {
    expect(addWordFlowReducer('result', { type: 'searched' })).toBe('result');
  });

  it('returns from the result to the form to change the query', () => {
    expect(addWordFlowReducer('result', { type: 'edit' })).toBe('form');
  });
});
