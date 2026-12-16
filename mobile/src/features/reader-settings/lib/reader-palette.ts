import { COLORS, type ColorScheme } from '@/shared/ui';

import { darkenRgb, mixHex, toRgba } from './color-mix';
import { WARM_TINT_COLOR, warmOpacity } from './screen-tint';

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
const PANEL_ALPHA = 0.92;
const PANEL_DARKENING = 0.06;

type StaticPalette = Omit<ReaderPalette, 'panelBackground'>;

const PALETTES: Record<ColorScheme, StaticPalette> = {
  light: {
    background: LIGHT.reader,
    text: LIGHT.text,
    muted: LIGHT.textMuted,
    accent: LIGHT.primary,
    bookmark: LIGHT.amber,
    toolbarBackground: LIGHT.primarySoft,
    toolbarText: LIGHT.primary,
  },
  dark: {
    background: LIGHT.dark,
    text: LIGHT.darkText,
    muted: LIGHT.darkMuted,
    accent: LIGHT.primary,
    bookmark: LIGHT.amberSoft,
    toolbarBackground: LIGHT.primary,
    toolbarText: LIGHT.onPrimary,
  },
};

export function panelBackground(pageBackground: string, warmth: number): string {
  const tintedPage = mixHex(pageBackground, WARM_TINT_COLOR, warmOpacity(warmth));
  return toRgba(darkenRgb(tintedPage, PANEL_DARKENING), PANEL_ALPHA);
}

export function readerPalette(scheme: ColorScheme, warmth = 0): ReaderPalette {
  const palette = PALETTES[scheme];
  return { ...palette, panelBackground: panelBackground(palette.background, warmth) };
}
