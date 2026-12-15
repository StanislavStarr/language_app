import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { TocEntry } from '@/entities/book';
import type { Bookmark } from '@/entities/bookmark';
import { AppText, BottomSheet, Button, Segmented, type SegmentOption, SPACING } from '@/shared/ui';

import { BookmarkList } from './bookmark-list';
import { TocList } from './toc-list';

type Section = 'toc' | 'bookmarks';

const SECTIONS: readonly SegmentOption<Section>[] = [
  { value: 'toc', label: 'Оглавление' },
  { value: 'bookmarks', label: 'Закладки' },
];

const LIST_HEIGHT_RATIO = 0.45;

type Props = {
  bookId: string;
  bookTitle: string;
  toc: readonly TocEntry[];
  currentIndex: number;
  onSelectChapter: (chapterIndex: number) => void;
  onJumpToBookmark: (bookmark: Bookmark) => void;
  onEditBookmark: (bookmark: Bookmark) => void;
  onDeleteBookmark: (bookmarkId: string) => void;
  onClose: () => void;
};

export function NavigationSheet({
  bookId,
  toc,
  currentIndex,
  onSelectChapter,
  onJumpToBookmark,
  onEditBookmark,
  onDeleteBookmark,
  onClose,
}: Props) {
  const { height } = useWindowDimensions();
  const [section, setSection] = useState<Section>('toc');

  return (
    <BottomSheet onClose={onClose}>
      <View style={styles.heading}>
        <AppText variant="title">Навигация</AppText>
      </View>
      <View style={styles.segments}>
        <Segmented title="Раздел" options={SECTIONS} value={section} onChange={setSection} />
      </View>
      <View style={{ height: height * LIST_HEIGHT_RATIO }}>
        {section === 'toc' ? (
          <TocList toc={toc} currentIndex={currentIndex} onSelect={onSelectChapter} />
        ) : (
          <BookmarkList
            bookId={bookId}
            onJump={onJumpToBookmark}
            onEdit={onEditBookmark}
            onDelete={onDeleteBookmark}
          />
        )}
      </View>
      <View style={styles.segments}>
        <Button label="Закрыть" variant="secondary" onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: SPACING.xs, paddingBottom: SPACING.sm },
  segments: { paddingBottom: SPACING.sm },
});
