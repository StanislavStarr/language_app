import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ColorScheme } from '@/shared/ui';

import { clampFontSize, DEFAULT_FONT_SIZE } from '../lib/font-size';
import {
  clampBrightness,
  clampWarmth,
  DEFAULT_BRIGHTNESS,
  DEFAULT_WARMTH,
} from '../lib/screen-tint';

export const READER_SETTINGS_STORAGE_KEY = 'reader-settings';

type ReaderSettings = {
  fontSize: number;
  theme: ColorScheme;
  brightness: number;
  warmth: number;
  keepAwake: boolean;
};

type ReaderSettingsState = ReaderSettings & {
  setFontSize: (fontSize: number) => void;
  setTheme: (theme: ColorScheme) => void;
  setBrightness: (brightness: number) => void;
  setWarmth: (warmth: number) => void;
  setKeepAwake: (keepAwake: boolean) => void;
  resetSettings: () => void;
};

function storedSettings(value: unknown): Partial<ReaderSettings> {
  if (typeof value !== 'object' || value === null) {
    return {};
  }
  const stored: Partial<ReaderSettings> = {};
  if ('fontSize' in value && typeof value.fontSize === 'number') {
    stored.fontSize = clampFontSize(value.fontSize);
  }
  if ('theme' in value && (value.theme === 'light' || value.theme === 'dark')) {
    stored.theme = value.theme;
  }
  if ('brightness' in value && typeof value.brightness === 'number') {
    stored.brightness = clampBrightness(value.brightness);
  }
  if ('warmth' in value && typeof value.warmth === 'number') {
    stored.warmth = clampWarmth(value.warmth);
  }
  if ('keepAwake' in value && typeof value.keepAwake === 'boolean') {
    stored.keepAwake = value.keepAwake;
  }
  return stored;
}

const DEFAULT_SETTINGS: ReaderSettings = {
  fontSize: DEFAULT_FONT_SIZE,
  theme: 'light',
  brightness: DEFAULT_BRIGHTNESS,
  warmth: DEFAULT_WARMTH,
  keepAwake: true,
};

export const useReaderSettingsStore = create<ReaderSettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      setFontSize: (fontSize) => {
        set({ fontSize: clampFontSize(fontSize) });
      },
      setTheme: (theme) => {
        set({ theme });
      },
      setBrightness: (brightness) => {
        set({ brightness: clampBrightness(brightness) });
      },
      setWarmth: (warmth) => {
        set({ warmth: clampWarmth(warmth) });
      },
      setKeepAwake: (keepAwake) => {
        set({ keepAwake });
      },
      resetSettings: () => {
        set(DEFAULT_SETTINGS);
      },
    }),
    {
      name: READER_SETTINGS_STORAGE_KEY,
      merge: (persisted, current) => ({ ...current, ...storedSettings(persisted) }),
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ fontSize, theme, brightness, warmth, keepAwake }): ReaderSettings => ({
        fontSize,
        theme,
        brightness,
        warmth,
        keepAwake,
      }),
    },
  ),
);
