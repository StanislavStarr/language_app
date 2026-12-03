import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { isBookProcessing, useBook } from '@/entities/book';
import { describeSearchScope, seriesOfBook, useSeriesList } from '@/entities/book-line';
import { type AnswerLanguage, useCurrentUser } from '@/entities/user';
import {
  type BookQuestion,
  PendingQuestion,
  QuestionCard,
  QuestionComposer,
  useAskBook,
  useBookQuestions,
} from '@/features/ask-book';
import { getErrorMessage } from '@/shared/api';
import {
  AppText,
  EmptyState,
  ErrorState,
  FormError,
  LoadingState,
  Screen,
  SPACING,
} from '@/shared/ui';

const KEYBOARD_OFFSET = Platform.OS === 'ios' ? 96 : 0;

type Props = {
  bookId: string;
};

export function BookQaPage({ bookId }: Props) {
  const router = useRouter();
  const book = useBook(bookId);
  const user = useCurrentUser();
  const ready = book.data?.status === 'ready';
  const history = useBookQuestions(bookId, ready);
  const series = useSeriesList();
  const ask = useAskBook(bookId);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);

  if (book.data === undefined || user.data === undefined) {
    const error = book.error ?? user.error;
    return error ? (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void book.refetch();
          void user.refetch();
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

  const submit = async (question: string, answerLanguage: AnswerLanguage) => {
    setPendingQuestion(question);
    try {
      await ask.mutateAsync({ question, answerLanguage });
      return true;
    } catch {
      return false;
    } finally {
      setPendingQuestion(null);
    }
  };
  const openCitation = (citedBookId: string, paragraphPosition: number) => {
    router.push(`/books/${citedBookId}/read?position=${paragraphPosition}`);
  };
  const renderItem = ({ item }: { item: BookQuestion }) => (
    <QuestionCard item={item} bookId={bookId} onOpenCitation={openCitation} />
  );

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={KEYBOARD_OFFSET}
        style={styles.content}
      >
        {series.data === undefined ? null : (
          <AppText variant="caption" tone="muted">
            {describeSearchScope(seriesOfBook(series.data, bookId))}
          </AppText>
        )}
        {history.data.length === 0 && pendingQuestion === null ? (
          <View style={styles.list}>
            <AppText tone="muted">
              Спросите про сюжет, героев или непонятное место. Ответ строится только по тексту,
              который вы уже прочитали, без спойлеров.
            </AppText>
          </View>
        ) : (
          <FlatList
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
        )}
        {ask.error ? <FormError message={getErrorMessage(ask.error)} /> : null}
        <QuestionComposer
          defaultLanguage={user.data.answer_language}
          busy={pendingQuestion !== null}
          onSubmit={submit}
        />
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: { flex: 1, gap: SPACING.md },
  list: { flex: 1 },
  separator: { height: SPACING.md },
});
