import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { listedTexts } from '../lib/listed-texts';
import { phrasalVerbKeys } from './query-keys';

function fetchPhrasalVerbs() {
  return unwrap(apiClient.GET('/api/v1/phrasal-verbs'));
}

export function usePhrasalVerbs() {
  return useQuery({
    queryKey: phrasalVerbKeys.list(),
    queryFn: fetchPhrasalVerbs,
    staleTime: Infinity,
  });
}

export function useListedPhrasalVerbTexts() {
  return useQuery({
    queryKey: phrasalVerbKeys.list(),
    queryFn: fetchPhrasalVerbs,
    staleTime: Infinity,
    select: listedTexts,
  });
}
