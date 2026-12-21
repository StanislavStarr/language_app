import type { PhrasalVerb } from '@/entities/phrasal-verb';

export type ParticleFilter = string | null;

export type ParticleOption = {
  value: ParticleFilter;
  label: string;
  count: number;
};

export function matchesParticle(verb: PhrasalVerb, filter: ParticleFilter): boolean {
  return filter === null || verb.particle === filter;
}

export function particleOptions(verbs: readonly PhrasalVerb[]): ParticleOption[] {
  const counts = new Map<string, number>();
  for (const verb of verbs) {
    counts.set(verb.particle, (counts.get(verb.particle) ?? 0) + 1);
  }
  const particles = [...counts.entries()]
    .map(([particle, count]) => ({ value: particle, label: particle, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  return [{ value: null, label: 'Все', count: verbs.length }, ...particles];
}
