import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ColorScheme } from '@/shared/ui';

import { clampFontSize, DEFAULT_FONT_SIZE } from '../lib/font-size';
import { clampBrightness, clampWarmth, DEFAULT_WARMTH } from '../lib/screen-tint';

export const READER_SETTINGS_STORAGE_KEY = 'reader-settings';

const SYSTEM_BRIGHTNESS_VERSION = 1;
const EDGE_GESTURES_VERSION = 2;
const STORAGE_VERSION = EDGE_GESTURES_VERSION;

type ReaderSettings = {
  fontSize: number;
  theme: ColorScheme;
  brightness: number | null;
  warmth: number;
  keepAwake: boolean;
  edgeGestures: boolean;
  edgeHintSeen: boolean;
};

type ReaderSettingsState = ReaderSettings & {
  setFontSize: (fontSize: number) => void;
  setTheme: (theme: ColorScheme) => void;
  setBrightness: (brightness: number) => void;
  setWarmth: (warmth: number) => void;
  setKeepAwake: (keepAwake: boolean) => void;
  setEdgeGestures: (edgeGestures: boolean) => void;
  markEdgeHintSeen: () => void;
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
  if ('brightness' in value && value.brightness === null) {
    stored.brightness = null;
  }
  if ('warmth' in value && typeof value.warmth === 'number') {
    stored.warmth = clampWarmth(value.warmth);
  }
  if ('keepAwake' in value && typeof value.keepAwake === 'boolean') {
    stored.keepAwake = value.keepAwake;
  }
  if ('edgeGestures' in value && typeof value.edgeGestures === 'boolean') {
    stored.edgeGestures = value.edgeGestures;
  }
  if ('edgeHintSeen' in value && typeof value.edgeHintSeen === 'boolean') {
    stored.edgeHintSeen = value.edgeHintSeen;
  }
  return stored;
}

const DEFAULT_SETTINGS: ReaderSettings = {
  fontSize: DEFAULT_FONT_SIZE,
  theme: 'light',
  brightness: null,
  warmth: DEFAULT_WARMTH,
  keepAwake: true,
  edgeGestures: true,
  edgeHintSeen: false,
};

export const useReaderSettingsStore = create<ReaderSettingsState>()(
  persist<ReaderSettingsState, [], [], ReaderSettings>(
    (set, get) => ({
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
      setEdgeGestures: (edgeGestures) => {
        set({ edgeGestures });
      },
      markEdgeHintSeen: () => {
        set({ edgeHintSeen: true });
      },
      resetSettings: () => {
        set({ ...DEFAULT_SETTINGS, edgeHintSeen: get().edgeHintSeen });
      },
    }),
    {
      name: READER_SETTINGS_STORAGE_KEY,
      version: STORAGE_VERSION,
      migrate: (persisted, version) => ({
        ...DEFAULT_SETTINGS,
        ...storedSettings(persisted),
        ...(version < SYSTEM_BRIGHTNESS_VERSION ? { brightness: null } : {}),
      }),
      merge: (persisted, current) => ({ ...current, ...storedSettings(persisted) }),
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({
        fontSize,
        theme,
        brightness,
        warmth,
        keepAwake,
        edgeGestures,
        edgeHintSeen,
      }): ReaderSettings => ({
        fontSize,
        theme,
        brightness,
        warmth,
        keepAwake,
        edgeGestures,
        edgeHintSeen,
      }),
    },
  ),
);
