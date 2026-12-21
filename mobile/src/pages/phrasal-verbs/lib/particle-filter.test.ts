import { phrasalVerb } from '@/shared/testing';

import { matchesParticle, particleOptions } from './particle-filter';

const VERBS = [
  phrasalVerb({ id: 1, expression: 'go on', particle: 'on' }),
  phrasalVerb({ id: 2, expression: 'pick up', particle: 'up' }),
  phrasalVerb({ id: 3, expression: 'set up', particle: 'up' }),
  phrasalVerb({ id: 4, expression: 'look for', particle: 'for' }),
];

describe('particleOptions', () => {
  it('offers "all" first and then the particles by count, ties alphabetically', () => {
    expect(particleOptions(VERBS)).toEqual([
      { value: null, label: 'Все', count: 4 },
      { value: 'up', label: 'up', count: 2 },
      { value: 'for', label: 'for', count: 1 },
      { value: 'on', label: 'on', count: 1 },
    ]);
  });

  it('offers only "all" for an empty list', () => {
    expect(particleOptions([])).toEqual([{ value: null, label: 'Все', count: 0 }]);
  });
});

describe('matchesParticle', () => {
  it('lets every verb through for no particle', () => {
    expect(VERBS.every((verb) => matchesParticle(verb, null))).toBe(true);
  });

  it('keeps only the verbs with the chosen particle', () => {
    expect(VERBS.filter((verb) => matchesParticle(verb, 'up')).map((verb) => verb.id)).toEqual([
      2, 3,
    ]);
  });
});
