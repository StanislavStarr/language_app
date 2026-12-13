import { COLORS } from './colors';
import { RADII } from './radii';
import { SPACING } from './spacing';
import { FONT_FAMILY, TYPOGRAPHY } from './typography';

describe('design tokens', () => {
  it('uses the Figma light palette', () => {
    expect(COLORS.light).toMatchObject({
      background: '#F8F7FB',
      surface: '#FFFFFF',
      border: '#E4DFEB',
      text: '#292332',
      textMuted: '#746C7F',
      primary: '#7552C8',
      primarySoft: '#EEE7FA',
      peach: '#FBE8DB',
      green: '#23684F',
      greenSoft: '#E6F2EB',
      danger: '#B03047',
      dangerSoft: '#FCEBF0',
      disabled: '#D8D1E2',
      amber: '#865517',
      amberSoft: '#FFF1D9',
      reader: '#FFFCF7',
      dark: '#25212C',
      darkText: '#F2EDF8',
      darkMuted: '#B7AEC4',
    });
  });

  it('has both schemes with the same set of colors', () => {
    expect(Object.keys(COLORS.dark).sort()).toEqual(Object.keys(COLORS.light).sort());
  });

  it('keeps the Figma radii and spacing next to the legacy scale', () => {
    expect(RADII).toMatchObject({ md: 12, r16: 16, r24: 24, r32: 32 });
    expect(SPACING).toMatchObject({ xs: 4, sm: 8, s12: 12, md: 16, s20: 20 });
  });

  it('uses the Figma text styles', () => {
    expect(TYPOGRAPHY.heading).toEqual({
      fontFamily: FONT_FAMILY.extraBold,
      fontSize: 23,
      lineHeight: 30,
    });
    expect(TYPOGRAPHY.title).toMatchObject({ fontSize: 18, lineHeight: 25 });
    expect(TYPOGRAPHY.body).toMatchObject({ fontSize: 16, lineHeight: 24 });
    expect(TYPOGRAPHY.button).toMatchObject({ fontSize: 15, lineHeight: 22 });
    expect(TYPOGRAPHY.label).toMatchObject({ fontSize: 13, lineHeight: 19 });
    expect(TYPOGRAPHY.caption).toMatchObject({ fontSize: 12, lineHeight: 18 });
    expect(TYPOGRAPHY.reader).toEqual({
      fontFamily: FONT_FAMILY.reader,
      fontSize: 19,
      lineHeight: 32,
    });
  });
});
