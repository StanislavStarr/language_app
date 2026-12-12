import { COLORS, FONT_FAMILY, RADII, SPACING, TYPOGRAPHY } from '@/shared/ui';

import { stackScreenOptions } from './navigation-options';

const THEME = { colors: COLORS.light, spacing: SPACING, radii: RADII, typography: TYPOGRAPHY };

describe('navigation options', () => {
  it('styles the stack header with the Figma colors and font', () => {
    const options = stackScreenOptions(THEME);

    expect(options.headerStyle.backgroundColor).toBe(COLORS.light.background);
    expect(options.headerTintColor).toBe(COLORS.light.primary);
    expect(options.headerTitleStyle.fontFamily).toBe(FONT_FAMILY.medium);
    expect(options.headerShadowVisible).toBe(false);
  });
});
