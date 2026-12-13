import { StyleSheet, View } from 'react-native';

import type { MatchingSelection, PairResult, StudyItem } from '@/entities/study-session';
import { pluralizeRu } from '@/shared/lib';
import { AppText, Button, Card, PinnedLayout, SPACING } from '@/shared/ui';

import { MatchingCell } from './matching-cell';

const PAIR_FORMS = { one: 'пара', few: 'пары', many: 'пар' };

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
  const selectedWord = words.find((word) => word.id === selection.leftId);
  const left = words.length - matchedIds.length;
  const hint = selectedWord
    ? `Выбрано: ${selectedWord.text}. Теперь найди перевод.`
    : 'Выбери слово и найди его перевод.';

  const content = (
    <>
      <AppText variant="heading">Соедини слово с его значением</AppText>
      <AppText variant="caption" tone="primary">
        {hint}
      </AppText>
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
      <View accessibilityLiveRegion="polite">
        {pairResult === 'mismatch' ? (
          <AppText tone="danger">Не та пара, попробуй ещё раз.</AppText>
        ) : null}
      </View>
      {matchedIds.length > 0 ? (
        <Card tone="success">
          <AppText variant="title">
            {complete
              ? 'Все пары найдены'
              : `Найдено: ${String(matchedIds.length)} ${pluralizeRu(matchedIds.length, PAIR_FORMS)}`}
          </AppText>
          <AppText tone="muted">
            {complete
              ? 'Переходим к предложениям.'
              : `Осталось ${String(left)} — и перейдём к предложениям.`}
          </AppText>
        </Card>
      ) : null}
    </>
  );
  const actions = <Button label="Продолжить" disabled={!complete} onPress={onNext} />;

  return <PinnedLayout content={content} actions={actions} />;
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', gap: SPACING.s12 },
  column: { flex: 1, gap: SPACING.sm },
});
