import type { StudyVerb } from '@/entities/study-session';

export type VerbFilter = 'all' | StudyVerb['form_pattern'];

type FilterOption = {
  value: VerbFilter;
  label: string;
};

export const VERB_FILTERS: readonly FilterOption[] = [
  { value: 'all', label: 'Все' },
  { value: 'AAA', label: 'AAA' },
  { value: 'ABB', label: 'ABB' },
  { value: 'ABA', label: 'ABA' },
  { value: 'ABC', label: 'ABC' },
];

export function matchesFilter(verb: StudyVerb, filter: VerbFilter): boolean {
  return filter === 'all' || verb.form_pattern === filter;
}

export function countByFilter(verbs: readonly StudyVerb[]): Record<VerbFilter, number> {
  return {
    all: verbs.length,
    AAA: verbs.filter((verb) => matchesFilter(verb, 'AAA')).length,
    ABB: verbs.filter((verb) => matchesFilter(verb, 'ABB')).length,
    ABA: verbs.filter((verb) => matchesFilter(verb, 'ABA')).length,
    ABC: verbs.filter((verb) => matchesFilter(verb, 'ABC')).length,
  };
}
