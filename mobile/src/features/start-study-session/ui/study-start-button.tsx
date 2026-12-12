import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useActiveStudySession } from '@/entities/study-session';
import { Button, ConfirmDialog } from '@/shared/ui';

type Props = {
  collectionId?: string;
  itemId?: string;
  irregularVerbs?: boolean;
  label?: string;
};

export function StudyStartButton({ collectionId, itemId, irregularVerbs = false, label }: Props) {
  const router = useRouter();
  const { data: active } = useActiveStudySession();
  const [asking, setAsking] = useState(false);

  const openSetup = () => {
    if (irregularVerbs) {
      router.push({ pathname: '/study/setup', params: { kind: 'irregular_verbs' } });
      return;
    }
    if (itemId !== undefined) {
      router.push({ pathname: '/study/setup', params: { itemId } });
      return;
    }
    router.push(
      collectionId === undefined
        ? '/study/setup'
        : { pathname: '/study/setup', params: { collectionId } },
    );
  };

  const press = () => {
    if (active === undefined || active === null) {
      openSetup();
      return;
    }
    setAsking(true);
  };

  return (
    <>
      <Button label={label ?? 'Начать занятие'} onPress={press} />
      {asking && active ? (
        <ConfirmDialog
          title="Есть незаконченный урок"
          message="Если начать новый, прогресс незаконченного урока будет потерян."
          cancelLabel="Продолжить прежний"
          confirmLabel="Начать новый"
          onCancel={() => {
            setAsking(false);
            router.push(`/study/${active.id}`);
          }}
          onDismiss={() => {
            setAsking(false);
          }}
          onConfirm={() => {
            setAsking(false);
            openSetup();
          }}
        />
      ) : null}
    </>
  );
}
