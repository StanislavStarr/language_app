import { useEffect, useRef, useState } from 'react';
import { Keyboard, ScrollView, type ScrollViewInstance } from 'react-native';

import {
  type BookTarget,
  CollectionChoice,
  LookupResult,
  type LookupTarget,
  useLookup,
} from '@/features/add-word-to-vocabulary';
import { useCreateCollectionByName } from '@/features/manage-collection';
import { getErrorMessage } from '@/shared/api';
import { showNotice } from '@/shared/lib';
import { BottomSheet, Button, ErrorState, LoadingState, useTheme } from '@/shared/ui';

type Props = {
  target: BookTarget | null;
  sourceLabel?: string;
  onBookmark?: () => void;
  onClose: () => void;
};

export function WordLookupSheet({ target, sourceLabel, onBookmark, onClose }: Props) {
  return target === null ? null : (
    <SheetContent
      key={`${target.bookId}:${target.paragraphId}:${String(target.charStart)}`}
      initial={target}
      sourceLabel={sourceLabel}
      onBookmark={onBookmark}
      onClose={onClose}
    />
  );
}

type ContentProps = {
  initial: BookTarget;
  sourceLabel?: string;
  onBookmark?: () => void;
  onClose: () => void;
};

function SheetContent({ initial, sourceLabel, onBookmark, onClose }: ContentProps) {
  const { spacing } = useTheme();
  const [target, setTarget] = useState<LookupTarget>(initial);
  const [collectionIds, setCollectionIds] = useState<string[]>([]);
  const lookup = useLookup(target);
  const createCollection = useCreateCollectionByName();
  const scrollRef = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
    return () => {
      subscription.remove();
    };
  }, []);

  const toggleCollection = (collectionId: string) => {
    setCollectionIds((current) =>
      current.includes(collectionId)
        ? current.filter((id) => id !== collectionId)
        : [...current, collectionId],
    );
  };

  return (
    <BottomSheet onClose={onClose}>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: spacing.md }}
      >
        {lookup.data === undefined && !lookup.error ? (
          <LoadingState label="Ищем значения…" />
        ) : null}
        {lookup.error ? (
          <ErrorState
            message={getErrorMessage(lookup.error)}
            onRetry={() => {
              void lookup.refetch();
            }}
          />
        ) : null}
        {lookup.data ? (
          <LookupResult
            lookup={lookup.data}
            target={target}
            compact
            sourceLabel={sourceLabel}
            collectionIds={collectionIds}
            collectionPicker={({ onCreated, createLabel }) => (
              <CollectionChoice
                selectedIds={collectionIds}
                onToggle={toggleCollection}
                onCreate={createCollection}
                onCreated={onCreated}
                createLabel={createLabel}
              />
            )}
            onCollectionCreated={(collectionId) => {
              setCollectionIds((current) => [...current, collectionId]);
            }}
            onSuggestion={(text) => {
              setTarget({ kind: 'manual', text, context: lookup.data.context_sentence });
            }}
            onAdded={() => {
              onClose();
              showNotice({ message: 'Слово добавлено' });
            }}
            onCardOpened={onClose}
          />
        ) : null}
        {onBookmark === undefined ? null : (
          <Button label="В закладки" variant="secondary" onPress={onBookmark} />
        )}
      </ScrollView>
    </BottomSheet>
  );
}
