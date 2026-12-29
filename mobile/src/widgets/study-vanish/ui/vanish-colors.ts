import type { Colors } from '@/shared/ui';

export type VanishTone = 'neutral' | 'empty' | 'positive' | 'negative';

type ToneColors = { border: string; background: string };

export function toneColors(colors: Colors, tone: VanishTone): ToneColors {
  switch (tone) {
    case 'positive':
      return { border: colors.green, background: colors.greenSoft };
    case 'negative':
      return { border: colors.danger, background: colors.dangerSoft };
    case 'empty':
      return { border: colors.border, background: colors.background };
    case 'neutral':
      return { border: colors.border, background: colors.surface };
  }
}
