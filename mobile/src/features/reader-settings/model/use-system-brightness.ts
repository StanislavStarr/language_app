import { useEffect, useState } from 'react';

import { reportUnexpectedError } from '@/shared/api';

import { clampBrightness } from '../lib/screen-tint';
import { readSystemBrightness } from './brightness-control';

export function useSystemBrightness(enabled: boolean): number | null {
  const [brightness, setBrightness] = useState<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    readSystemBrightness()
      .then((value) => {
        setBrightness(clampBrightness(value));
      })
      .catch((error: unknown) => {
        reportUnexpectedError('system brightness read failed', error);
      });
  }, [enabled]);

  return brightness;
}
