import * as Brightness from 'expo-brightness';
import { Platform } from 'react-native';

import { reportUnexpectedError } from '@/shared/api';

export const FADE_STEPS = 8;
export const FADE_STEP_MS = 30;

let holders = 0;
let controlling = false;
let originalOnIos = 0;
let current = 0;
let queue: Promise<unknown> = Promise.resolve();

function enqueue<Result>(operation: () => Promise<Result>): Promise<Result> {
  const result = queue.then(operation);
  queue = result.catch((error: unknown) => {
    reportUnexpectedError('reader brightness failed', error);
  });
  return result;
}

function pause(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, FADE_STEP_MS);
  });
}

async function setBrightness(value: number): Promise<void> {
  current = value;
  await Brightness.setBrightnessAsync(value);
}

async function fadeBrightness(from: number, to: number): Promise<void> {
  for (let step = 1; step < FADE_STEPS; step += 1) {
    await setBrightness(from + ((to - from) * step) / FADE_STEPS);
    await pause();
  }
  await setBrightness(to);
}

export function takeBrightness(): void {
  holders += 1;
}

export function releaseBrightness(smooth: boolean): void {
  holders = Math.max(0, holders - 1);
  if (holders > 0) {
    return;
  }
  void enqueue(async () => {
    if (!controlling) {
      return;
    }
    controlling = false;
    if (Platform.OS === 'android') {
      await Brightness.restoreSystemBrightnessAsync();
    } else if (smooth) {
      await fadeBrightness(current, originalOnIos);
    } else {
      await setBrightness(originalOnIos);
    }
  }).catch(() => undefined);
}

export function applyBrightness(value: number): void {
  void enqueue(async () => {
    if (controlling) {
      await setBrightness(value);
      return;
    }
    if (Platform.OS === 'android') {
      controlling = true;
      await setBrightness(value);
      return;
    }
    originalOnIos = await Brightness.getBrightnessAsync();
    current = originalOnIos;
    controlling = true;
    await fadeBrightness(originalOnIos, value);
  }).catch(() => undefined);
}

export function readSystemBrightness(): Promise<number> {
  return enqueue(async () => {
    if (Platform.OS === 'android') {
      return Brightness.getSystemBrightnessAsync();
    }
    return controlling ? originalOnIos : Brightness.getBrightnessAsync();
  });
}

export function resetBrightnessControlForTests(): void {
  holders = 0;
  controlling = false;
  originalOnIos = 0;
  current = 0;
  queue = Promise.resolve();
}
