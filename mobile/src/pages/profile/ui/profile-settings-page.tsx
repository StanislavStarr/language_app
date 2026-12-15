import { useRouter } from 'expo-router';

import { CefrLevelPicker, useCurrentUser, type UserProfile } from '@/entities/user';
import { DeleteAccountButton } from '@/features/delete-account';
import { useUpdateProfile } from '@/features/update-profile';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, Card, FormError, LoadingState, Screen } from '@/shared/ui';

type Props = {
  user: UserProfile;
};

function SettingsForm({ user }: Props) {
  const router = useRouter();
  const { mutate, isPending, error } = useUpdateProfile();

  return (
    <Screen belowHeader scrollable>
      <Card>
        <AppText variant="button">Родной язык</AppText>
        <AppText variant="caption" tone="muted">
          Русский
        </AppText>
      </Card>
      <CefrLevelPicker
        value={user.cefr_level}
        onChange={(cefrLevel) => {
          mutate({ cefr_level: cefrLevel });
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

export function ProfileSettingsPage() {
  const { data: user } = useCurrentUser();

  if (user === undefined) {
    return <LoadingState />;
  }
  return <SettingsForm user={user} />;
}
