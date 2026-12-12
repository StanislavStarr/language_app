export const FONT_FAMILY = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semiBold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extraBold: 'Manrope_800ExtraBold',
  reader: 'Literata_400Regular',
} as const;

export type TextVariant =
  'heading' | 'title' | 'body' | 'button' | 'label' | 'caption' | 'micro' | 'reader';

type TextStyleToken = {
  fontFamily: (typeof FONT_FAMILY)[keyof typeof FONT_FAMILY];
  fontSize: number;
  lineHeight: number;
};

export const TYPOGRAPHY: Record<TextVariant, TextStyleToken> = {
  heading: { fontFamily: FONT_FAMILY.extraBold, fontSize: 23, lineHeight: 30 },
  title: { fontFamily: FONT_FAMILY.bold, fontSize: 18, lineHeight: 25 },
  body: { fontFamily: FONT_FAMILY.regular, fontSize: 16, lineHeight: 24 },
  button: { fontFamily: FONT_FAMILY.bold, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: FONT_FAMILY.semiBold, fontSize: 13, lineHeight: 19 },
  caption: { fontFamily: FONT_FAMILY.medium, fontSize: 12, lineHeight: 18 },
  micro: { fontFamily: FONT_FAMILY.medium, fontSize: 9, lineHeight: 12 },
  reader: { fontFamily: FONT_FAMILY.reader, fontSize: 19, lineHeight: 32 },
};
