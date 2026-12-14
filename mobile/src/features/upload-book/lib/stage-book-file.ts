import { File, Paths } from 'expo-file-system';

import type { PickedBookFile } from './validate-book-file';

const CONTENT_URI_PREFIX = 'content://';
const UNSAFE_NAME_CHARACTERS = /[\\/:*?"<>|]/g;

export async function stageBookFile(file: PickedBookFile): Promise<PickedBookFile> {
  if (!file.uri.startsWith(CONTENT_URI_PREFIX)) {
    return file;
  }
  const staged = new File(Paths.cache, file.name.replace(UNSAFE_NAME_CHARACTERS, '_'));
  await staged.write(await new File(file.uri).bytes());
  return { ...file, uri: staged.uri };
}
