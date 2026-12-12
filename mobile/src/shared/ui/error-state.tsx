import { CenteredState } from './centered-state';
import { Feedback } from './feedback';

type Props = {
  message: string;
  onRetry?: () => void;
};

export function ErrorState({ message, onRetry }: Props) {
  return (
    <CenteredState>
      <Feedback kind="error" title={message} actionLabel="Повторить" onAction={onRetry} />
    </CenteredState>
  );
}
