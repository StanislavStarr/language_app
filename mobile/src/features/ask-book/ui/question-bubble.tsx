import { View } from 'react-native';

import { AppText, useTheme } from '@/shared/ui';

type Props = {
  question: string;
};

export function QuestionBubble({ question }: Props) {
  const { colors, radii, spacing } = useTheme();

  return (
    <View
      style={{
        backgroundColor: colors.primarySoft,
        borderRadius: radii.r16,
        padding: spacing.md,
      }}
    >
      <AppText>{question}</AppText>
    </View>
  );
}
