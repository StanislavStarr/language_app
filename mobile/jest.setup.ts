import '@shopify/flash-list/jestSetup';

import { TextInput } from 'react-native';

process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8000';

const mockSecureStore = new Map<string, string>();
let mockRandomCounter = 0;

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn((key: string) => Promise.resolve(mockSecureStore.get(key) ?? null)),
  setItemAsync: jest.fn((key: string, value: string) => {
    mockSecureStore.set(key, value);
    return Promise.resolve();
  }),
  deleteItemAsync: jest.fn((key: string) => {
    mockSecureStore.delete(key);
    return Promise.resolve();
  }),
}));

jest.mock('expo-file-system', () => ({
  File: class MockFile extends Blob {
    readonly uri: string;

    constructor(...parts: (string | { uri: string })[]) {
      super([]);
      this.uri = parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('/');
    }

    bytes() {
      return Promise.resolve(Uint8Array.of(80, 75));
    }

    write() {
      return Promise.resolve();
    }
  },
  Paths: { cache: { uri: 'file:///cache' } },
}));

jest.mock('expo-crypto', () => ({
  randomUUID: jest.fn(() => {
    mockRandomCounter += 1;
    return `00000000-0000-4000-8000-${String(mockRandomCounter).padStart(12, '0')}`;
  }),
  getRandomBytes: jest.fn((length: number) =>
    Uint8Array.from({ length }, (_, index) => (index * 7 + mockRandomCounter * 13 + 200) % 256),
  ),
}));

jest.mock('@/shared/api/report-unexpected-error', () => ({
  reportUnexpectedError: jest.fn(),
}));

jest.mock('expo-audio', () => {
  const mockPlayer = {
    currentTime: 0,
    duration: 0,
    seekTo: jest.fn(() => Promise.resolve()),
    play: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  };
  return { useAudioPlayer: jest.fn(() => mockPlayer) };
});

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));

jest.mock('expo-brightness', () => ({
  getBrightnessAsync: jest.fn(() => Promise.resolve(0.6)),
  getSystemBrightnessAsync: jest.fn(() => Promise.resolve(0.6)),
  setBrightnessAsync: jest.fn(() => Promise.resolve()),
  restoreSystemBrightnessAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
  hideAsync: jest.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  mockSecureStore.clear();
});

Object.assign(TextInput.prototype, { setSelection: jest.fn() });
