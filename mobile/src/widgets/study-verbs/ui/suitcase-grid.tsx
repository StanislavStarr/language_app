import { StyleSheet, View } from 'react-native';

import type { SuitcaseFormKey, SuitcaseRound } from '@/entities/study-session';
import { AppText, Card, SPACING } from '@/shared/ui';

import { SuitcaseOption, type SuitcaseOptionState } from './suitcase-option';

const COLUMNS: readonly { key: SuitcaseFormKey; numeral: string }[] = [
  { key: 'base', numeral: 'I' },
  { key: 'past_simple', numeral: 'II' },
  { key: 'past_participle', numeral: 'III' },
];

type Props = {
  round: SuitcaseRound;
  picks: readonly (string | null)[];
  locked: boolean;
  stateOf: (position: number, option: string) => SuitcaseOptionState;
  onPick: (position: number, option: string) => void;
};

export function SuitcaseGrid({ round, picks, locked, stateOf, onPick }: Props) {
  return (
    <Card tone="accent">
      <View style={styles.grid}>
        {COLUMNS.map(({ key, numeral }) => {
          const position = round.fields.findIndex((field) => field.key === key);
          const field = round.fields[position];
          return (
            <View key={key} style={styles.column}>
              <View style={styles.numeral}>
                <AppText variant="label" tone="muted">
                  {numeral}
                </AppText>
              </View>
              {field === undefined ? (
                <View
                  accessible
                  accessibilityLabel={`${round.shown.label}: ${round.shown.form}`}
                  style={styles.given}
                >
                  <AppText variant="heading">{round.shown.form}</AppText>
                </View>
              ) : (
                <View
                  accessibilityRole="radiogroup"
                  accessibilityLabel={field.label}
                  style={styles.options}
                >
                  {field.options.map((option) => (
                    <SuitcaseOption
                      key={option}
                      label={option}
                      state={
                        picks[position] === option && stateOf(position, option) === 'idle'
                          ? 'selected'
                          : stateOf(position, option)
                      }
                      disabled={locked}
                      onPress={() => {
                        onPick(position, option);
                      }}
                    />
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: SPACING.sm },
  column: { alignItems: 'stretch', flex: 1, gap: SPACING.sm },
  given: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  options: { gap: SPACING.sm },
  numeral: { alignItems: 'center' },
});
