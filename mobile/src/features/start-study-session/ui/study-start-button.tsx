import { Button } from '@/shared/ui';

import { useStudyStart } from '../model/use-study-start';

type Props = {
  collectionId?: string;
  irregularVerbs?: boolean;
  label?: string;
};

export function StudyStartButton({ collectionId, irregularVerbs = false, label }: Props) {
  const start = useStudyStart({ collectionId, irregularVerbs });

  return <Button label={label ?? 'Начать занятие'} onPress={start} />;
}
