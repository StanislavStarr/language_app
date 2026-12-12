import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

import { type Colors, useTheme } from './theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

const DEFAULT_SIZE = 24;

type Props = {
  name: IconName;
  size?: number;
  tone?: keyof Pick<Colors, 'text' | 'textMuted' | 'primary' | 'danger' | 'green' | 'onPrimary'>;
};

export function Icon({ name, size = DEFAULT_SIZE, tone = 'text' }: Props) {
  const { colors } = useTheme();

  return (
    <Ionicons
      name={name}
      size={size}
      color={colors[tone]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
