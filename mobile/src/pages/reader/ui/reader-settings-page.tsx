import { ReaderSettingsForm } from '@/features/reader-settings';
import { Screen } from '@/shared/ui';

export function ReaderSettingsPage() {
  return (
    <Screen belowHeader scrollable>
      <ReaderSettingsForm />
    </Screen>
  );
}
