import { createContext, useContext } from 'react';

import { COLORS, type Colors, type ColorScheme } from './colors';
import { RADII } from './radii';
import { SPACING } from './spacing';
import { TYPOGRAPHY } from './typography';

export type Theme = {
  colors: Colors;
  spacing: typeof SPACING;
  radii: typeof RADII;
  typography: typeof TYPOGRAPHY;
};

const SchemeOverrideContext = createContext<ColorScheme | null>(null);

export const SchemeOverrideProvider = SchemeOverrideContext.Provider;

export function useTheme(): Theme {
  const scheme = useContext(SchemeOverrideContext) ?? 'light';
  return { colors: COLORS[scheme], spacing: SPACING, radii: RADII, typography: TYPOGRAPHY };
}
