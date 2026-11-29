import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';

import { getErrorMessage } from '@/shared/api';
import { Button, FormError } from '@/shared/ui';

import { useUploadBook } from '../api/use-upload-book';
import { validateBookFile } from '../lib/validate-book-file';

export function UploadBookButton() {
  const upload = useUploadBook();
  const [pickError, setPickError] = useState<string | null>(null);

  const pickAndUpload = async () => {
    setPickError(null);
    const picked = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
      multiple: false,
    });
    const asset = picked.assets?.[0];
    if (picked.canceled || asset === undefined) {
      return;
    }
    const file = { uri: asset.uri, name: asset.name, size: asset.size ?? null };
    const invalid = validateBookFile(file);
    if (invalid !== null) {
      setPickError(getErrorMessage(invalid));
      return;
    }
    upload.mutate(file);
  };

  const message = pickError ?? (upload.error ? getErrorMessage(upload.error) : null);

  return (
    <>
      <Button
        label="Добавить книгу"
        loading={upload.isPending}
        onPress={() => {
          void pickAndUpload();
        }}
      />
      {message === null ? null : <FormError message={message} />}
    </>
  );
}
