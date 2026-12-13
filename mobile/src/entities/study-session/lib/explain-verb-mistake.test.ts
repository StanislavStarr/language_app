import { explainVerbMistake } from './explain-verb-mistake';

describe('explainVerbMistake', () => {
  it('says an irregular verb does not take -ed', () => {
    expect(explainVerbMistake('went', 'goed')?.title).toBe('У этого глагола особая форма');
  });

  it('stays silent for a correct, empty or ordinary wrong answer', () => {
    expect(explainVerbMistake('went', 'Went')).toBeNull();
    expect(explainVerbMistake('went', ' ')).toBeNull();
    expect(explainVerbMistake('went', 'gone')).toBeNull();
  });

  it('does not blame -ed when the right form ends with it too', () => {
    expect(explainVerbMistake('learned', 'learnd')).toBeNull();
  });

  it('accepts every variant of a form separated by a slash', () => {
    expect(explainVerbMistake('burned/burnt', 'burned')).toBeNull();
    expect(explainVerbMistake('dreamt/dreamed', 'Dreamt')).toBeNull();
  });

  it('explains -ed only when no accepted variant ends with it', () => {
    expect(explainVerbMistake('burnt', 'burned')?.title).toBe('У этого глагола особая форма');
    expect(explainVerbMistake('burned/burnt', 'burnd')).toBeNull();
  });
});
