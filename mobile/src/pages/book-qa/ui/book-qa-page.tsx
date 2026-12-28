import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { chapterIndexAt, isBookProcessing, useBook, useToc } from '@/entities/book';
import { searchScope, seriesOfBook, useSeriesList } from '@/entities/book-line';
import {
  type BookQuestion,
  PendingQuestion,
  QuestionBar,
  QuestionCard,
  QuestionForm,
  useAskBook,
  useBookQuestions,
} from '@/features/ask-book';
import {
  getErrorMessage,
  isPlanRequiredError,
  isUsageLimitError,
  notifyUsageLimit,
} from '@/shared/api';
import {
  AppText,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  FormError,
  LoadingState,
  Screen,
  SPACING,
} from '@/shared/ui';

import { useKeyboardOffset } from '../model/use-keyboard-offset';

type Props = {
  bookId: string;
};

function AskError({ error }: { error: Error | null }) {
  const router = useRouter();
  if (error === null || isUsageLimitError(error)) {
    return null;
  }
  if (isPlanRequiredError(error)) {
    return (
      <Card tone="accent">
        <AppText variant="title">{getErrorMessage(error)}</AppText>
        <Button
          label="Что даёт подписка"
          variant="secondary"
          onPress={() => {
            router.push('/subscription');
          }}
        />
      </Card>
    );
  }
  return <FormError message={getErrorMessage(error)} />;
}

export function BookQaPage({ bookId }: Props) {
  const router = useRouter();
  const book = useBook(bookId);
  const ready = book.data?.status === 'ready';
  const history = useBookQuestions(bookId, ready);
  const series = useSeriesList();
  const toc = useToc(bookId);
  const ask = useAskBook(bookId);
  const [text, setText] = useState('');
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const { attachFrame, handleLayout, offset: keyboardOffset } = useKeyboardOffset();

  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );

  if (book.data === undefined) {
    const error = book.error;
    return error ? (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void book.refetch();
        }}
      />
    ) : (
      <LoadingState />
    );
  }
  if (book.data.status === 'failed') {
    return (
      <EmptyState
        title="Книга не обработана"
        description="Вопросы к этой книге недоступны. Попробуйте загрузить её ещё раз."
      />
    );
  }
  if (isBookProcessing(book.data.status)) {
    return (
      <EmptyState
        title="Книга ещё готовится"
        description="Вопросы появятся, когда книга будет проиндексирована. Это займёт пару минут."
      />
    );
  }
  if (history.data === undefined) {
    return history.error ? (
      <ErrorState
        message={getErrorMessage(history.error)}
        onRetry={() => {
          void history.refetch();
        }}
      />
    ) : (
      <LoadingState />
    );
  }

  const question = text.trim();
  const chapter =
    toc.data === undefined ? null : chapterIndexAt(toc.data, book.data.paragraph_position) + 1;
  const scope = searchScope(
    series.data === undefined ? null : seriesOfBook(series.data, bookId),
    chapter,
  );

  const submit = async () => {
    if (controller.current !== null) {
      return;
    }
    ask.reset();
    const abort = new AbortController();
    controller.current = abort;
    setPendingQuestion(question);
    try {
      await ask.mutateAsync({ question, signal: abort.signal });
      setText('');
    } catch (error) {
      if (abort.signal.aborted) {
        ask.reset();
      } else {
        notifyUsageLimit(error);
      }
    } finally {
      controller.current = null;
      setPendingQuestion(null);
    }
  };
  const cancel = () => {
    controller.current?.abort();
  };
  const openCitation = (citedBookId: string, paragraphPosition: number) => {
    router.push(`/books/${citedBookId}/read?position=${paragraphPosition}`);
  };
  const renderItem = ({ item }: { item: BookQuestion }) => (
    <QuestionCard item={item} bookId={bookId} onOpenCitation={openCitation} />
  );

  if (history.data.length === 0 && pendingQuestion === null) {
    return (
      <Screen
        belowHeader
        scrollable
        footer={
          <Button
            label="Спросить"
            disabled={question === ''}
            onPress={() => {
              void submit();
            }}
          />
        }
      >
        <AppText variant="heading">{book.data.title}</AppText>
        {scope.subtitle ? (
          <AppText variant="caption" tone="muted">
            {scope.subtitle}
          </AppText>
        ) : null}
        <Card tone="accent">
          <View style={styles.scope}>
            <AppText variant="title">Где ищем ответ</AppText>
            {scope.lines.map((line) => (
              <AppText key={line}>{line}</AppText>
            ))}
            {scope.note ? (
              <AppText variant="caption" tone="primary">
                {scope.note}
              </AppText>
            ) : null}
          </View>
        </Card>
        <AppText variant="heading">Что хочется прояснить?</AppText>
        <QuestionForm value={text} onChange={setText} />
        <AskError error={ask.error} />
      </Screen>
    );
  }

  return (
    <Screen belowHeader>
      <View ref={attachFrame} onLayout={handleLayout} style={styles.frame}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={keyboardOffset}
          style={styles.content}
        >
          <AppText variant="heading">{book.data.title}</AppText>
          <Chip
            label={
              chapter === null ? 'Без спойлеров' : `Без спойлеров · до главы ${String(chapter)}`
            }
            success
          />
          <FlatList
            showsVerticalScrollIndicator={false}
            inverted
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            data={history.data}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            ItemSeparatorComponent={Separator}
            ListHeaderComponent={
              pendingQuestion === null ? undefined : <PendingQuestion question={pendingQuestion} />
            }
            style={styles.list}
          />
          <AskError error={ask.error} />
          <QuestionBar
            value={text}
            busy={pendingQuestion !== null}
            onChange={setText}
            onSend={() => {
              void submit();
            }}
            onCancel={cancel}
          />
        </KeyboardAvoidingView>
      </View>
    </Screen>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  content: { flex: 1, gap: SPACING.md },
  list: { flex: 1 },
  scope: { gap: SPACING.xs },
  separator: { height: SPACING.md },
});
