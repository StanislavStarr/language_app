import { getErrorMessage } from '@/shared/api';
import { Button, FormError } from '@/shared/ui';

import { useDeleteAccount } from '../api/use-delete-account';
import { confirmDeleteAccount } from './confirm-delete-account';

export function DeleteAccountButton() {
  const { mutate, isPending, error } = useDeleteAccount();

  return (
    <>
      <Button
        label="Удалить все данные"
        variant="secondary"
        loading={isPending}
        onPress={() => {
          confirmDeleteAccount(() => {
            mutate();
          });
        }}
      />
      {error ? <FormError message={getErrorMessage(error)} /> : null}
    </>
  );
}
