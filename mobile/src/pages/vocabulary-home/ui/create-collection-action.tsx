import { useState } from 'react';

import { CollectionNameDialog, useCreateCollection } from '@/features/manage-collection';
import { getErrorMessage } from '@/shared/api';
import { Button } from '@/shared/ui';

export function CreateCollectionAction() {
  const [open, setOpen] = useState(false);
  const { mutate, isPending, error, reset } = useCreateCollection();

  const close = () => {
    setOpen(false);
    reset();
  };

  return (
    <>
      <Button
        label="Создать тему"
        variant="secondary"
        onPress={() => {
          setOpen(true);
        }}
      />
      {open ? (
        <CollectionNameDialog
          title="Новая тема"
          initialName=""
          submitting={isPending}
          serverError={error ? getErrorMessage(error) : undefined}
          onSubmit={(name) => {
            mutate(name, { onSuccess: close });
          }}
          onCancel={close}
        />
      ) : null}
    </>
  );
}
