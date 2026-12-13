import { useState } from 'react';

import { getErrorMessage } from '@/shared/api';
import { Button, ConfirmDialog } from '@/shared/ui';

import { useDeleteAccount } from '../api/use-delete-account';

export function DeleteAccountButton() {
  const { mutate, isPending, error, reset } = useDeleteAccount();
  const [asking, setAsking] = useState(false);

  return (
    <>
      <Button
        label="Удалить все данные"
        variant="destructiveLink"
        onPress={() => {
          setAsking(true);
        }}
      />
      {asking ? (
        <ConfirmDialog
          title="Удалить все данные?"
          message="Книги, слова, темы, занятия и вопросы будут удалены без возможности восстановления."
          warning="После удаления приложение начнёт работу с чистого профиля."
          cancelLabel="Не удалять"
          confirmLabel="Удалить всё"
          loading={isPending}
          error={error ? getErrorMessage(error) : undefined}
          onConfirm={() => {
            mutate(undefined, {
              onSuccess: () => {
                setAsking(false);
              },
            });
          }}
          onCancel={() => {
            reset();
            setAsking(false);
          }}
        />
      ) : null}
    </>
  );
}
