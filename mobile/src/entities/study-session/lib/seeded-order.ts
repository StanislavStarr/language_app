const HASH_MULTIPLIER = 31;
const HASH_MODULO = 2_147_483_647;

function seedOf(text: string): number {
  let seed = 7;
  for (const char of text) {
    seed = (seed * HASH_MULTIPLIER + char.charCodeAt(0)) % HASH_MODULO;
  }
  return seed;
}

export function seededOrder<T>(items: readonly T[], keyOf: (item: T) => string, seed: string): T[] {
  return items
    .map((item) => ({ item, key: seedOf(`${seed}:${keyOf(item)}`) }))
    .sort((left, right) => left.key - right.key)
    .map((entry) => entry.item);
}
