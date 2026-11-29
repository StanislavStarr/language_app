import { File } from 'expo-file-system';

import type { PickedBookFile } from './validate-book-file';

export function bookFormData(file: PickedBookFile): FormData {
  const form = new FormData();
  form.append('file', new File(file.uri), file.name);
  return form;
}
