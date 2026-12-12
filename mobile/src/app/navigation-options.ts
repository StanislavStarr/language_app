import { FONT_FAMILY, type Theme, TYPOGRAPHY } from '@/shared/ui';

export function stackScreenOptions({ colors }: Theme) {
  return {
    headerShown: false,
    headerShadowVisible: false,
    headerStyle: { backgroundColor: colors.background },
    headerTintColor: colors.primary,
    headerTitleStyle: {
      color: colors.text,
      fontFamily: FONT_FAMILY.medium,
      fontSize: TYPOGRAPHY.body.fontSize,
    },
    contentStyle: { backgroundColor: colors.background },
  } as const;
}
