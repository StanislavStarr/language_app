import { useRouter } from 'expo-router';

import {
  AnswerLanguagePicker,
  CefrLevelPicker,
  LevelChip,
  type UserProfile,
} from '@/entities/user';
import { DeleteAccountButton } from '@/features/delete-account';
import { useUpdateProfile } from '@/features/update-profile';
import { getErrorMessage } from '@/shared/api';
import { Button, FormError, Screen, ScreenHeader } from '@/shared/ui';

type Props = {
  user: UserProfile;
};

export function ProfileForm({ user }: Props) {
  const router = useRouter();
  const { mutate, isPending, error } = useUpdateProfile();

  return (
    <Screen scrollable>
      <ScreenHeader title="Профиль" right={<LevelChip />} />
      <CefrLevelPicker
        value={user.cefr_level}
        onChange={(cefrLevel) => {
          mutate({ cefr_level: cefrLevel });
        }}
        disabled={isPending}
      />
      <AnswerLanguagePicker
        value={user.answer_language}
        onChange={(answerLanguage) => {
          mutate({ answer_language: answerLanguage });
        }}
        disabled={isPending}
      />
      {error ? <FormError message={getErrorMessage(error)} /> : null}
      <Button
        label="О приложении"
        variant="secondary"
        onPress={() => {
          router.push('/about');
        }}
      />
      {__DEV__ ? (
        <Button
          label="Компоненты (dev)"
          variant="link"
          onPress={() => {
            router.push('/dev-components');
          }}
        />
      ) : null}
      <DeleteAccountButton />
    </Screen>
  );
}
