import { useRouter } from 'expo-router';
import { Alert } from 'react-native';

import { useActiveStudySession } from '@/entities/study-session';
import { Button } from '@/shared/ui';

type Props = {
  collectionId?: string;
  irregularVerbs?: boolean;
};

export function StudyStartButton({ collectionId, irregularVerbs = false }: Props) {
  const router = useRouter();
  const { data: active } = useActiveStudySession();

  const openSetup = () => {
    if (irregularVerbs) {
      router.push({ pathname: '/study/setup', params: { kind: 'irregular_verbs' } });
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
    Alert.alert(
      'Есть незаконченный урок',
      'Если начать новый, прогресс незаконченного урока будет потерян.',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Продолжить прежний',
          onPress: () => {
            router.push(`/study/${active.id}`);
          },
        },
        { text: 'Начать новый', style: 'destructive', onPress: openSetup },
      ],
    );
  };

  return <Button label="Начать занятие" onPress={press} />;
}
