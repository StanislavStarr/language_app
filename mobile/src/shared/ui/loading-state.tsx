import { CenteredState } from './centered-state';
import { Feedback } from './feedback';

type Props = {
  label?: string;
  message?: string;
};

export function LoadingState({ label = 'Загрузка…', message }: Props) {
  return (
    <CenteredState>
      <Feedback kind="loading" title={label} message={message} />
    </CenteredState>
  );
}
