import { CenteredState } from './centered-state';
import { Feedback } from './feedback';

type Props = {
  label?: string;
  message?: string;
  compact?: boolean;
};

export function LoadingState({ label = 'Загрузка…', message, compact = false }: Props) {
  if (compact) {
    return <Feedback kind="loading" title={label} message={message} />;
  }
  return (
    <CenteredState>
      <Feedback kind="loading" title={label} message={message} />
    </CenteredState>
  );
}
