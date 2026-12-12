import { useRouter } from 'expo-router';
import { Alert } from 'react-native';

import { useActiveStudySession } from '@/entities/study-session';

type Target = {
  collectionId?: string;
  irregularVerbs?: boolean;
};

export function useStudyStart({ collectionId, irregularVerbs = false }: Target): () => void {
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

  return () => {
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
}
