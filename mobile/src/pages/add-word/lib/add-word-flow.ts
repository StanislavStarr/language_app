export type AddWordStep = 'form' | 'result';

export type AddWordAction = { type: 'searched' } | { type: 'edit' };

export function addWordFlowReducer(step: AddWordStep, action: AddWordAction): AddWordStep {
  switch (action.type) {
    case 'searched':
      return 'result';
    case 'edit':
      return 'form';
  }
}
