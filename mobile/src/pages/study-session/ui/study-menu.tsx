import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { useAbandonStudySession } from '@/features/start-study-session';
import { getErrorMessage } from '@/shared/api';
import { ActionSheet, AppText, ConfirmDialog, MIN_TOUCH_TARGET } from '@/shared/ui';

type Props = {
  sessionId: string;
};

export function StudyMenu({ sessionId }: Props) {
  const router = useRouter();
  const abandon = useAbandonStudySession();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ещё"
              onPress={() => {
                setOpen(true);
              }}
              style={styles.button}
            >
              <AppText variant="label" tone="primary">
                Ещё
              </AppText>
            </Pressable>
          ),
        }}
      />
      {open ? (
        <ActionSheet
          actions={[
            {
              label: 'Прекратить занятие',
              destructive: true,
              onPress: () => {
                setConfirming(true);
              },
            },
          ]}
          onClose={() => {
            setOpen(false);
          }}
        />
      ) : null}
      {confirming ? (
        <ConfirmDialog
          title="Прекратить урок?"
          message="Прогресс этого урока будет потерян."
          confirmLabel="Прекратить"
          loading={abandon.isPending}
          error={abandon.error ? getErrorMessage(abandon.error) : undefined}
          onConfirm={() => {
            abandon.mutate(sessionId, {
              onSuccess: () => {
                setConfirming(false);
                router.back();
              },
            });
          }}
          onCancel={() => {
            abandon.reset();
            setConfirming(false);
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
