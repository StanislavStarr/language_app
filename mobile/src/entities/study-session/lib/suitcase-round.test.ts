import { studyVerb } from '@/shared/testing';

import type { StudyVerb } from '../model/types';
import { checkSuitcaseAnswers, suitcaseExpected, suitcaseRound } from './suitcase-round';

const REAL_WORDS = new Set([
  'put',
  'puts',
  'putted',
  'cut',
  'cuts',
  'hit',
  'hits',
  'cost',
  'costs',
  'costed',
  'bought',
  'buy',
  'run',
  'ran',
  'see',
  'saw',
  'seen',
  'go',
  'went',
  'gone',
  'was',
  'were',
  'been',
]);

const PUT = studyVerb({
  id: 10,
  base: 'put',
  past_simple: 'put',
  past_participle: 'put',
  form_pattern: 'AAA',
});
const BUY = studyVerb({
  id: 11,
  base: 'buy',
  past_simple: 'bought',
  past_participle: 'bought',
  form_pattern: 'ABB',
});
const RUN = studyVerb({
  id: 12,
  base: 'run',
  past_simple: 'ran',
  past_participle: 'run',
  form_pattern: 'ABA',
});
const SEE = studyVerb({
  id: 13,
  base: 'see',
  past_simple: 'saw',
  past_participle: 'seen',
  form_pattern: 'ABC',
});
const BE = studyVerb({
  id: 14,
  base: 'be',
  past_simple: 'was / were',
  past_participle: 'been',
  form_pattern: 'ABC',
});
const COST = studyVerb({
  id: 15,
  base: 'cost',
  past_simple: 'cost',
  past_participle: 'cost',
  form_pattern: 'AAA',
});
const ALL = [PUT, BUY, RUN, SEE, BE, COST];

function formsOf(verb: StudyVerb): string[] {
  return [verb.base, verb.past_simple, verb.past_participle];
}

describe('suitcaseRound', () => {
  it.each(ALL)('shows one form of $base and asks for the two others', (verb) => {
    const round = suitcaseRound(verb, 'session-1');

    expect(round.fields).toHaveLength(2);
    expect(round.fields.map((field) => field.key)).not.toContain(round.shown.key);
    expect(round.shown.form).toBe(verb[round.shown.key]);
    expect(new Set([round.shown.key, ...round.fields.map((field) => field.key)]).size).toBe(3);
  });

  it.each(ALL)(
    'gives every pair of $base two different options with the right one inside',
    (verb) => {
      for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
        for (const field of suitcaseRound(verb, seed).fields) {
          expect(field.options[0]).not.toBe(field.options[1]);
          expect(field.options).toContain(verb[field.key]);
        }
      }
    },
  );

  it('can show any of the three forms depending on the session', () => {
    const shown = new Set(
      Array.from({ length: 40 }, (_, index) => suitcaseRound(SEE, `s${String(index)}`).shown.key),
    );

    expect(shown).toEqual(new Set(['base', 'past_simple', 'past_participle']));
  });

  it('is the same for the same session and verb', () => {
    expect(suitcaseRound(SEE, 'x')).toEqual(suitcaseRound(SEE, 'x'));
  });

  it('uses another form of the same verb as the wrong option for ABC verbs', () => {
    for (let index = 0; index < 20; index += 1) {
      const round = suitcaseRound(SEE, `s${String(index)}`);
      for (const field of round.fields) {
        const wrong = field.options.find((option) => option !== SEE[field.key]);
        expect(formsOf(SEE)).toContain(wrong);
      }
    }
  });

  it('uses the base form as the wrong option when two forms are the same', () => {
    for (let index = 0; index < 20; index += 1) {
      for (const field of suitcaseRound(BUY, `s${String(index)}`).fields) {
        const wrong = field.options.find((option) => option !== BUY[field.key]);
        expect(formsOf(BUY)).toContain(wrong);
      }
    }
  });

  it('uses an invented form for AAA verbs that is neither a form nor a real word', () => {
    for (const verb of [PUT, COST]) {
      for (let index = 0; index < 30; index += 1) {
        for (const field of suitcaseRound(verb, `s${String(index)}`).fields) {
          const wrong = field.options.find((option) => option !== verb[field.key]);
          expect(wrong).toBeDefined();
          expect(formsOf(verb)).not.toContain(wrong);
          expect(REAL_WORDS.has(wrong ?? '')).toBe(false);
        }
      }
    }
  });

  it('keeps the variants of a form as one option', () => {
    for (let index = 0; index < 20; index += 1) {
      const round = suitcaseRound(BE, `s${String(index)}`);
      for (const field of round.fields) {
        expect(field.options).toContain(BE[field.key]);
        const wrong = field.options.find((option) => option !== BE[field.key]);
        expect(wrong).not.toBe(BE[field.key]);
        expect(
          wrong
            ?.split('/')
            .some(
              (part) =>
                ['was', 'were'].includes(part.trim()) && BE[field.key].includes(part.trim()),
            ),
        ).toBe(false);
      }
    }
  });
});

describe('checkSuitcaseAnswers', () => {
  const round = suitcaseRound(SEE, 'x');

  it('marks each pair on its own', () => {
    const [first, second] = suitcaseExpected(round);

    expect(checkSuitcaseAnswers(round, [first ?? '', 'zzz'])).toEqual([true, false]);
    expect(checkSuitcaseAnswers(round, ['zzz', second ?? ''])).toEqual([false, true]);
    expect(checkSuitcaseAnswers(round, [first ?? '', second ?? ''])).toEqual([true, true]);
  });

  it('ignores case and spaces around the answer', () => {
    const [first, second] = suitcaseExpected(round);

    expect(checkSuitcaseAnswers(round, [` ${(first ?? '').toUpperCase()} `, second ?? ''])).toEqual(
      [true, true],
    );
  });
});
