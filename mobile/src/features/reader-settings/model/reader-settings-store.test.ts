import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_FONT_SIZE, MAX_FONT_SIZE, MIN_FONT_SIZE } from '../lib/font-size';
import { READER_SETTINGS_STORAGE_KEY, useReaderSettingsStore } from './reader-settings-store';

describe('reader settings store', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useReaderSettingsStore.setState({ fontSize: DEFAULT_FONT_SIZE, theme: 'light' });
  });

  it('makes the text larger and smaller within the limits', () => {
    const { increaseFontSize, decreaseFontSize } = useReaderSettingsStore.getState();

    increaseFontSize();
    expect(useReaderSettingsStore.getState().fontSize).toBeGreaterThan(DEFAULT_FONT_SIZE);

    for (let step = 0; step < 20; step += 1) {
      increaseFontSize();
    }
    expect(useReaderSettingsStore.getState().fontSize).toBe(MAX_FONT_SIZE);

    for (let step = 0; step < 20; step += 1) {
      decreaseFontSize();
    }
    expect(useReaderSettingsStore.getState().fontSize).toBe(MIN_FONT_SIZE);
  });

  it('switches between the light and the dark theme', () => {
    useReaderSettingsStore.getState().toggleTheme();
    expect(useReaderSettingsStore.getState().theme).toBe('dark');

    useReaderSettingsStore.getState().toggleTheme();
    expect(useReaderSettingsStore.getState().theme).toBe('light');
  });

  it('persists only the settings, not the actions', async () => {
    useReaderSettingsStore.getState().toggleTheme();
    await Promise.resolve();

    const stored = await AsyncStorage.getItem(READER_SETTINGS_STORAGE_KEY);

    expect(JSON.parse(stored ?? '{}')).toEqual({
      state: { fontSize: DEFAULT_FONT_SIZE, theme: 'dark' },
      version: 0,
    });
  });
});
