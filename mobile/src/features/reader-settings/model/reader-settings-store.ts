import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ColorScheme } from '@/shared/ui';

import { clampFontSize, DEFAULT_FONT_SIZE, FONT_SIZE_STEP } from '../lib/font-size';

export const READER_SETTINGS_STORAGE_KEY = 'reader-settings';

type ReaderSettings = {
  fontSize: number;
  theme: ColorScheme;
};

type ReaderSettingsState = ReaderSettings & {
  increaseFontSize: () => void;
  decreaseFontSize: () => void;
  toggleTheme: () => void;
};

export const useReaderSettingsStore = create<ReaderSettingsState>()(
  persist(
    (set) => ({
      fontSize: DEFAULT_FONT_SIZE,
      theme: 'light',
      increaseFontSize: () => {
        set((state) => ({ fontSize: clampFontSize(state.fontSize + FONT_SIZE_STEP) }));
      },
      decreaseFontSize: () => {
        set((state) => ({ fontSize: clampFontSize(state.fontSize - FONT_SIZE_STEP) }));
      },
      toggleTheme: () => {
        set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' }));
      },
    }),
    {
      name: READER_SETTINGS_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ fontSize, theme }): ReaderSettings => ({ fontSize, theme }),
    },
  ),
);
