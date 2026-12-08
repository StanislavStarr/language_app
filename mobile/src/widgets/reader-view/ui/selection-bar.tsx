import { BottomNotice } from '@/shared/ui';

import {
  MAX_SELECTION_CHARS,
  MAX_SELECTION_WORDS,
  type ParagraphSelection,
} from '../lib/selection-span';

type Props = {
  selection: ParagraphSelection;
  onLookup: () => void;
};

export function SelectionBar({ selection, onLookup }: Props) {
  const tooLong = !selection.withinLimits;

  return (
    <BottomNotice
      message={
        tooLong
          ? `Выделите не больше ${String(MAX_SELECTION_WORDS)} слов и ${String(MAX_SELECTION_CHARS)} символов`
          : `«${selection.preview}»`
      }
      actionLabel="Найти значение"
      actionDisabled={tooLong}
      onAction={onLookup}
    />
  );
}
