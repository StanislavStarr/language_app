import { COLORS, type ColorScheme } from '@/shared/ui';

export type ReaderPalette = {
  background: string;
  text: string;
  muted: string;
  accent: string;
  bookmark: string;
  toolbarBackground: string;
  toolbarText: string;
  panelBackground: string;
};

const LIGHT = COLORS.light;

const PALETTES: Record<ColorScheme, ReaderPalette> = {
  light: {
    background: LIGHT.reader,
    text: LIGHT.text,
    muted: LIGHT.textMuted,
    accent: LIGHT.primary,
    bookmark: LIGHT.amber,
    toolbarBackground: LIGHT.primarySoft,
    toolbarText: LIGHT.primary,
    panelBackground: 'rgba(255, 252, 247, 0.92)',
  },
  dark: {
    background: LIGHT.dark,
    text: LIGHT.darkText,
    muted: LIGHT.darkMuted,
    accent: LIGHT.primary,
    bookmark: LIGHT.amberSoft,
    toolbarBackground: LIGHT.primary,
    toolbarText: LIGHT.onPrimary,
    panelBackground: 'rgba(37, 33, 44, 0.92)',
  },
};

export function readerPalette(scheme: ColorScheme): ReaderPalette {
  return PALETTES[scheme];
}
