import type { StudyVerb } from '@/entities/study-session';

export function matchesVerb(verb: StudyVerb, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (needle === '') {
    return true;
  }
  return [verb.base, verb.past_simple, verb.past_participle, verb.translation].some((text) =>
    text.toLowerCase().includes(needle),
  );
}

export function verbForms(verb: StudyVerb): string {
  return [verb.base, verb.past_simple, verb.past_participle].join(' · ');
}
