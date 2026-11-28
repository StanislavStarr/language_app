export type AddWordStep = 'form' | 'result' | 'added';

export type AddWordAction =
  { type: 'searched' } | { type: 'edit' } | { type: 'added' } | { type: 'another' };

export function addWordFlowReducer(step: AddWordStep, action: AddWordAction): AddWordStep {
  switch (action.type) {
    case 'searched':
      return 'result';
    case 'edit':
      return step === 'result' ? 'form' : step;
    case 'added':
      return step === 'result' ? 'added' : step;
    case 'another':
      return 'form';
  }
}
