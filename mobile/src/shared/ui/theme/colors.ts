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

export const COLORS: Record<ColorScheme, Colors> = {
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
  dark: {
    background: '#0B0F19',
    surface: '#161B26',
    border: '#374151',
    text: '#F9FAFB',
    textMuted: '#9CA3AF',
    primary: '#60A5FA',
    onPrimary: '#0B0F19',
    danger: '#F87171',
    dangerSoft: '#3A2229',
    overlay: 'rgba(0, 0, 0, 0.7)',
    primarySoft: '#1E2A44',
    peach: '#3A2F2A',
    green: '#6FCF9F',
    greenSoft: '#16281F',
    disabled: '#2B3342',
    amber: '#E0A458',
    amberSoft: '#3A2F1C',
    reader: '#0B0F19',
    dark: '#25212C',
    darkText: '#F2EDF8',
    darkMuted: '#B7AEC4',
  },
};
