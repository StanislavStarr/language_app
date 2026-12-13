import { visibleBooks } from './visible-books';

const OWN = { id: 'own', is_demo: false };
const DEMO = { id: 'demo', is_demo: true };

describe('visibleBooks', () => {
  it('shows the demo books while developing', () => {
    expect(visibleBooks([OWN, DEMO], true)).toEqual([OWN, DEMO]);
  });

  it('hides the demo books for everyone else', () => {
    expect(visibleBooks([OWN, DEMO], false)).toEqual([OWN]);
  });
});
