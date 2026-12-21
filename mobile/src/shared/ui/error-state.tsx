import { CenteredState } from './centered-state';
import { Feedback } from './feedback';

type Props = {
  message: string;
  onRetry?: () => void;
  compact?: boolean;
};

export function ErrorState({ message, onRetry, compact = false }: Props) {
  const feedback = (
    <Feedback kind="error" title={message} actionLabel="Повторить" onAction={onRetry} />
  );
  return compact ? feedback : <CenteredState>{feedback}</CenteredState>;
}
