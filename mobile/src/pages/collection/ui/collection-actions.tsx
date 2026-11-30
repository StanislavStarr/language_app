import { useRouter } from 'expo-router';
import { useState } from 'react';

import type { Collection } from '@/entities/collection';
import {
  CollectionNameDialog,
  confirmDeleteCollection,
  useDeleteCollection,
  useRenameCollection,
} from '@/features/manage-collection';
import { StudyStartButton } from '@/features/start-study-session';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, FormError } from '@/shared/ui';

type Props = {
  collection: Collection;
};

export function CollectionActions({ collection }: Props) {
  const collectionId = collection.id;
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const rename = useRenameCollection();
  const remove = useDeleteCollection();

  const closeRename = () => {
    setRenaming(false);
    rename.reset();
  };

  return (
    <>
      <AppText variant="title">{collection.name}</AppText>
      <StudyStartButton collectionId={collection.id} />
      <Button
        label="Переименовать"
        variant="secondary"
        onPress={() => {
          setRenaming(true);
        }}
      />
      <Button
        label="Удалить тему"
        variant="secondary"
        loading={remove.isPending}
        onPress={() => {
          confirmDeleteCollection(collection.name, () => {
            remove.mutate(collectionId, {
              onSuccess: () => {
                router.back();
              },
            });
          });
        }}
      />
      {remove.error ? <FormError message={getErrorMessage(remove.error)} /> : null}
      {renaming ? (
        <CollectionNameDialog
          title="Переименовать тему"
          initialName={collection.name}
          submitting={rename.isPending}
          serverError={rename.error ? getErrorMessage(rename.error) : undefined}
          onSubmit={(name) => {
            rename.mutate({ collectionId, name }, { onSuccess: closeRename });
          }}
          onCancel={closeRename}
        />
      ) : null}
    </>
  );
}
