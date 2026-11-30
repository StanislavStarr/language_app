import { StyleSheet, View } from 'react-native';

import type { MatchingSelection, PairResult, StudyItem } from '@/entities/study-session';
import { AppText, Button, SPACING } from '@/shared/ui';

import { MatchingCell } from './matching-cell';

type Props = {
  words: readonly StudyItem[];
  matchingOrder: readonly string[];
  matchedIds: readonly string[];
  selection: MatchingSelection;
  pairResult: PairResult | null;
  complete: boolean;
  onSelectLeft: (id: string) => void;
  onSelectRight: (id: string) => void;
  onNext: () => void;
};

const PAIR_MESSAGE: Record<PairResult, string> = {
  matched: 'Верно',
  mismatch: 'Не та пара, попробуйте ещё раз',
};

function translationsInOrder(
  words: readonly StudyItem[],
  order: readonly string[],
): readonly StudyItem[] {
  const byId = new Map(words.map((word) => [word.id, word]));
  return order.flatMap((id) => byId.get(id) ?? []);
}

export function StudyMatching({
  words,
  matchingOrder,
  matchedIds,
  selection,
  pairResult,
  complete,
  onSelectLeft,
  onSelectRight,
  onNext,
}: Props) {
  return (
    <View style={styles.container}>
      <AppText tone="muted">Найдите пары: слово и его перевод</AppText>
      <View style={styles.columns}>
        <View style={styles.column}>
          {words.map((word) => (
            <MatchingCell
              key={word.id}
              label={word.text}
              selected={selection.leftId === word.id}
              matched={matchedIds.includes(word.id)}
              onPress={() => {
                onSelectLeft(word.id);
              }}
            />
          ))}
        </View>
        <View style={styles.column}>
          {translationsInOrder(words, matchingOrder).map((word) => (
            <MatchingCell
              key={word.id}
              label={word.translation}
              selected={selection.rightId === word.id}
              matched={matchedIds.includes(word.id)}
              onPress={() => {
                onSelectRight(word.id);
              }}
            />
          ))}
        </View>
      </View>
      {pairResult ? (
        <View accessibilityLiveRegion="polite">
          <AppText tone={pairResult === 'matched' ? 'default' : 'danger'}>
            {PAIR_MESSAGE[pairResult]}
          </AppText>
        </View>
      ) : null}
      {complete ? <Button label="Дальше" onPress={onNext} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: SPACING.md },
  columns: { flexDirection: 'row', gap: SPACING.md },
  column: { flex: 1, gap: SPACING.sm },
});
