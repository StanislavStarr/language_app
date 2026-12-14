import * as DocumentPicker from 'expo-document-picker';
import { Platform } from 'react-native';

import { getErrorMessage } from '@/shared/api';
import { showNotice } from '@/shared/lib';
import { Button } from '@/shared/ui';

import { useUploadBook } from '../api/use-upload-book';
import { validateBookFile } from '../lib/validate-book-file';

export function UploadBookButton() {
  const upload = useUploadBook();

  const pickAndUpload = async () => {
    const picked = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: Platform.OS !== 'android',
      multiple: false,
    });
    const asset = picked.assets?.[0];
    if (picked.canceled || asset === undefined) {
      return;
    }
    const file = { uri: asset.uri, name: asset.name, size: asset.size ?? null };
    const invalid = validateBookFile(file);
    if (invalid !== null) {
      showNotice({ message: getErrorMessage(invalid) });
      return;
    }
    upload.mutate(file, {
      onError: (error) => {
        showNotice({ message: getErrorMessage(error) });
      },
    });
  };

  return (
    <Button
      label="Добавить"
      accessibilityLabel="Добавить книгу"
      variant="link"
      loading={upload.isPending}
      onPress={() => {
        void pickAndUpload();
      }}
    />
  );
}
