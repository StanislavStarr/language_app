import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_FONT_SIZE, MAX_FONT_SIZE, MIN_FONT_SIZE } from '../lib/font-size';
import { DEFAULT_WARMTH } from '../lib/screen-tint';
import { READER_SETTINGS_STORAGE_KEY, useReaderSettingsStore } from './reader-settings-store';

const DEFAULTS = {
  fontSize: DEFAULT_FONT_SIZE,
  theme: 'light',
  brightness: null,
  warmth: DEFAULT_WARMTH,
  keepAwake: true,
  edgeGestures: true,
  edgeHintSeen: false,
} as const;

describe('reader settings store', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useReaderSettingsStore.setState(DEFAULTS);
  });

  it('keeps the text size within the limits', () => {
    const { setFontSize } = useReaderSettingsStore.getState();

    setFontSize(22);
    expect(useReaderSettingsStore.getState().fontSize).toBe(22);

    setFontSize(100);
    expect(useReaderSettingsStore.getState().fontSize).toBe(MAX_FONT_SIZE);

    setFontSize(1);
    expect(useReaderSettingsStore.getState().fontSize).toBe(MIN_FONT_SIZE);
  });

  it('switches between the light and the dark theme', () => {
    useReaderSettingsStore.getState().setTheme('dark');
    expect(useReaderSettingsStore.getState().theme).toBe('dark');

    useReaderSettingsStore.getState().setTheme('light');
    expect(useReaderSettingsStore.getState().theme).toBe('light');
  });

  it('remembers brightness and warmth', () => {
    useReaderSettingsStore.getState().setBrightness(0.6);
    useReaderSettingsStore.getState().setWarmth(0.4);

    expect(useReaderSettingsStore.getState()).toMatchObject({ brightness: 0.6, warmth: 0.4 });
  });

  it('keeps the screen awake while reading unless it is switched off', () => {
    expect(useReaderSettingsStore.getState().keepAwake).toBe(true);

    useReaderSettingsStore.getState().setKeepAwake(false);

    expect(useReaderSettingsStore.getState().keepAwake).toBe(false);
  });

  it('returns every setting to the standard ones', () => {
    const store = useReaderSettingsStore.getState();
    store.setFontSize(26);
    store.setTheme('dark');
    store.setBrightness(0.5);
    store.setWarmth(0.8);

    useReaderSettingsStore.getState().resetSettings();

    expect(useReaderSettingsStore.getState()).toMatchObject(DEFAULTS);
  });

  it('persists only the settings, not the actions', async () => {
    useReaderSettingsStore.getState().setTheme('dark');
    await Promise.resolve();

    const stored = await AsyncStorage.getItem(READER_SETTINGS_STORAGE_KEY);

    expect(JSON.parse(stored ?? '{}')).toEqual({
      state: { ...DEFAULTS, theme: 'dark' },
      version: 2,
    });
  });

  it('brings values saved by older versions back into range when it loads', async () => {
    await AsyncStorage.setItem(
      READER_SETTINGS_STORAGE_KEY,
      JSON.stringify({ state: { fontSize: 14, theme: 'dark', brightness: 5 }, version: 0 }),
    );

    await useReaderSettingsStore.persist.rehydrate();

    expect(useReaderSettingsStore.getState()).toMatchObject({
      fontSize: MIN_FONT_SIZE,
      theme: 'dark',
      brightness: null,
      warmth: DEFAULT_WARMTH,
    });
  });

  it.each([0.4, 0.95, 1])(
    'forgets a brightness of %s saved by the version that dimmed the page',
    async (saved) => {
      await AsyncStorage.setItem(
        READER_SETTINGS_STORAGE_KEY,
        JSON.stringify({ state: { brightness: saved }, version: 0 }),
      );

      await useReaderSettingsStore.persist.rehydrate();

      expect(useReaderSettingsStore.getState().brightness).toBeNull();
    },
  );

  it.each([
    [1, 1],
    [0.5, 0.5],
    [null, null],
  ])('keeps a brightness of %s chosen for the system screen', async (saved, expected) => {
    await AsyncStorage.setItem(
      READER_SETTINGS_STORAGE_KEY,
      JSON.stringify({ state: { brightness: saved }, version: 1 }),
    );

    await useReaderSettingsStore.persist.rehydrate();

    expect(useReaderSettingsStore.getState().brightness).toBe(expected);
  });

  it('turns the edge gestures on and remembers that the hint was shown', () => {
    expect(useReaderSettingsStore.getState()).toMatchObject({
      edgeGestures: true,
      edgeHintSeen: false,
    });

    useReaderSettingsStore.getState().setEdgeGestures(false);
    useReaderSettingsStore.getState().markEdgeHintSeen();
    useReaderSettingsStore.getState().resetSettings();

    expect(useReaderSettingsStore.getState()).toMatchObject({
      edgeGestures: true,
      edgeHintSeen: true,
    });
  });

  it('adds the edge gestures to settings saved before they existed', async () => {
    await AsyncStorage.setItem(
      READER_SETTINGS_STORAGE_KEY,
      JSON.stringify({ state: { fontSize: 22, brightness: 0.5 }, version: 1 }),
    );

    await useReaderSettingsStore.persist.rehydrate();

    expect(useReaderSettingsStore.getState()).toMatchObject({
      fontSize: 22,
      brightness: 0.5,
      edgeGestures: true,
      edgeHintSeen: false,
    });
  });

  it('keeps the brightness and the warmth inside their sliders', () => {
    useReaderSettingsStore.getState().setBrightness(0);
    useReaderSettingsStore.getState().setWarmth(9);

    expect(useReaderSettingsStore.getState()).toMatchObject({ brightness: 0.1, warmth: 1 });
  });
});
