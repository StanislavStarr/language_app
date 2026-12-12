import { CenteredState } from './centered-state';
import { Feedback } from './feedback';

type Props = {
  title: string;
  description?: string;
};

export function EmptyState({ title, description }: Props) {
  return (
    <CenteredState>
      <Feedback kind="empty" title={title} message={description} />
    </CenteredState>
  );
}
