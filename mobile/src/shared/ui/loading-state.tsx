import { CenteredState } from './centered-state';
import { Feedback } from './feedback';

type Props = {
  label?: string;
};

export function LoadingState({ label = 'Загрузка…' }: Props) {
  return (
    <CenteredState>
      <Feedback kind="loading" title={label} />
    </CenteredState>
  );
}
