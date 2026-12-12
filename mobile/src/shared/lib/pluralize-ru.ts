const HUNDRED = 100;
const TEN = 10;
const TEENS_START = 11;
const TEENS_END = 14;
const FEW_START = 2;
const FEW_END = 4;

type Forms = { one: string; few: string; many: string };

export function pluralizeRu(count: number, forms: Forms): string {
  const lastTwo = Math.abs(count) % HUNDRED;
  const last = lastTwo % TEN;
  if (lastTwo >= TEENS_START && lastTwo <= TEENS_END) {
    return forms.many;
  }
  if (last === 1) {
    return forms.one;
  }
  return last >= FEW_START && last <= FEW_END ? forms.few : forms.many;
}

const WORD_FORMS: Forms = { one: 'слово', few: 'слова', many: 'слов' };

export function wordsCount(count: number): string {
  return `${String(count)} ${pluralizeRu(count, WORD_FORMS)}`;
}
