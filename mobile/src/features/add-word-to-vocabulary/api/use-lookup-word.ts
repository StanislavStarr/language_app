import { useMutation } from '@tanstack/react-query';

import { requestLookup } from './lookup-request';

export function useLookupWord() {
  return useMutation({ mutationFn: requestLookup });
}
