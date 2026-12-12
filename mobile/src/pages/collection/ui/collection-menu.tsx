import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import type { Collection } from '@/entities/collection';
import {
  CollectionNameDialog,
  useDeleteCollection,
  useRenameCollection,
} from '@/features/manage-collection';
import { getErrorMessage } from '@/shared/api';
import { ActionSheet, Icon, MIN_TOUCH_TARGET } from '@/shared/ui';

type Props = {
  collection: Collection;
};

export function CollectionMenu({ collection }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const rename = useRenameCollection();
  const deleteCollection = useDeleteCollection();

  const closeRename = () => {
    setRenaming(false);
    rename.reset();
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Меню темы"
        onPress={() => {
          setOpen(true);
        }}
        style={styles.button}
      >
        <Icon name="ellipsis-horizontal" tone="primary" />
      </Pressable>
      {open ? (
        <ActionSheet
          actions={[
            {
              label: 'Переименовать',
              onPress: () => {
                setRenaming(true);
              },
            },
            {
              label: 'Удалить тему',
              destructive: true,
              onPress: () => {
                deleteCollection({ id: collection.id, name: collection.name });
                router.back();
              },
            },
          ]}
          onClose={() => {
            setOpen(false);
          }}
        />
      ) : null}
      {renaming ? (
        <CollectionNameDialog
          title="Переименовать тему"
          initialName={collection.name}
          submitting={rename.isPending}
          serverError={rename.error ? getErrorMessage(rename.error) : undefined}
          onSubmit={(name) => {
            rename.mutate({ collectionId: collection.id, name }, { onSuccess: closeRename });
          }}
          onCancel={closeRename}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
