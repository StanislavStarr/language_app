export type ColorScheme = 'light' | 'dark';

export type Colors = {
  background: string;
  surface: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  danger: string;
  dangerSoft: string;
  overlay: string;
  primarySoft: string;
  peach: string;
  green: string;
  greenSoft: string;
  disabled: string;
  amber: string;
  amberSoft: string;
  reader: string;
  dark: string;
  darkText: string;
  darkMuted: string;
};

export const COLORS: { light: Colors } = {
  light: {
    background: '#F8F7FB',
    surface: '#FFFFFF',
    border: '#E4DFEB',
    text: '#292332',
    textMuted: '#746C7F',
    primary: '#7552C8',
    onPrimary: '#FFFFFF',
    danger: '#B03047',
    dangerSoft: '#FCEBF0',
    overlay: 'rgba(41, 35, 50, 0.32)',
    primarySoft: '#EEE7FA',
    peach: '#FBE8DB',
    green: '#23684F',
    greenSoft: '#E6F2EB',
    disabled: '#D8D1E2',
    amber: '#865517',
    amberSoft: '#FFF1D9',
    reader: '#FFFCF7',
    dark: '#25212C',
    darkText: '#F2EDF8',
    darkMuted: '#B7AEC4',
  },
};
