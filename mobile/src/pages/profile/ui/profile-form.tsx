import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useBooks } from '@/entities/book';
import { endSession, useSessionStore } from '@/entities/session';
import { LevelChip, type UserProfile } from '@/entities/user';
import { useVocabularyCount } from '@/entities/vocabulary-item';
import { pluralizeRu } from '@/shared/lib';
import { AppText, Button, Card, Screen, ScreenHeader, SPACING, useTheme } from '@/shared/ui';

import { CommunityLinks } from './community-links';

const WORD_FORMS = { one: 'слово', few: 'слова', many: 'слов' };
const BOOK_FORMS = { one: 'книга', few: 'книги', many: 'книг' };

type Props = {
  user: UserProfile;
};

function Stat({ value, label }: { value: number | null; label: string }) {
  return (
    <View style={styles.stat}>
      <Card>
        <AppText variant="heading" tone="primary">
          {value === null ? '—' : String(value)}
        </AppText>
        <AppText variant="caption" tone="muted">
          {label}
        </AppText>
      </Card>
    </View>
  );
}

export function ProfileForm({ user }: Props) {
  const router = useRouter();
  const { colors } = useTheme();
  const email = useSessionStore((state) => state.email);
  const words = useVocabularyCount();
  const books = useBooks();
  const wordsTotal = words.data?.total ?? null;
  const booksTotal =
    books.data === undefined ? null : books.data.filter((book) => !book.is_demo).length;

  return (
    <Screen scrollable insideTabs>
      <ScreenHeader title="Профиль" right={<LevelChip />} />
      <View style={styles.stats}>
        <Stat value={wordsTotal} label={pluralizeRu(wordsTotal ?? 0, WORD_FORMS)} />
        <Stat value={booksTotal} label={pluralizeRu(booksTotal ?? 0, BOOK_FORMS)} />
      </View>
      <AppText variant="title">Языки и уровень</AppText>
      <Card>
        <View style={styles.languages}>
          <AppText variant="button">{`Изучаю · English / ${user.cefr_level}`}</AppText>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <AppText variant="button">Родной · Русский</AppText>
        </View>
      </Card>
      {email === null ? null : (
        <>
          <AppText variant="title">Аккаунт</AppText>
          <Card>
            <AppText variant="button">{email}</AppText>
          </Card>
        </>
      )}
      <AppText variant="title">Подписка</AppText>
      <Card>
        <AppText variant="title">
          {user.plan === 'premium' ? 'Подписка активна' : 'Сейчас без подписки'}
        </AppText>
        <View style={styles.button}>
          <Button
            label="Что даёт подписка"
            variant="secondary"
            onPress={() => {
              router.push('/subscription');
            }}
          />
        </View>
      </Card>
      <CommunityLinks />
      <Button
        label="Настройки"
        variant="secondary"
        onPress={() => {
          router.push('/profile-settings');
        }}
      />
      <Button
        label="Выйти"
        variant="link"
        onPress={() => {
          void endSession();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: SPACING.s12 },
  stat: { flex: 1 },
  languages: { gap: SPACING.s12 },
  divider: { height: StyleSheet.hairlineWidth },
  button: { marginTop: SPACING.md },
});
