import type { Option } from '@/shared/ui';

import type { CefrLevel } from '../model/types';

const CEFR_LEVEL_DESCRIPTIONS: Record<CefrLevel, { title: string; hint: string }> = {
  A1: { title: 'Начальный', hint: 'Знаю отдельные слова и простые фразы' },
  A2: { title: 'Базовый', hint: 'Понимаю короткие простые тексты' },
  B1: { title: 'Средний', hint: 'Читаю несложные истории со словарём' },
  B2: { title: 'Выше среднего', hint: 'Понимаю большинство обычных текстов' },
  C1: { title: 'Продвинутый', hint: 'Читаю сложные тексты и замечаю нюансы' },
  C2: { title: 'Свободное владение', hint: 'Понимаю почти любые тексты' },
};

const CEFR_LEVELS_IN_ORDER: readonly CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const CEFR_LEVEL_OPTIONS: readonly Option<CefrLevel>[] = CEFR_LEVELS_IN_ORDER.map(
  (level) => ({
    value: level,
    label: `${level} · ${CEFR_LEVEL_DESCRIPTIONS[level].title}`,
    hint: CEFR_LEVEL_DESCRIPTIONS[level].hint,
  }),
);
