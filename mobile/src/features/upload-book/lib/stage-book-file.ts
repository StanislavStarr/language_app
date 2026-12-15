import { File, Paths } from 'expo-file-system';

import type { PickedBookFile } from './validate-book-file';

const CONTENT_URI_PREFIX = 'content://';
const UNSAFE_NAME_CHARACTERS = /[\\/:*?"<>|]/g;

function fileNameOf(uri: string): string {
  const segment = uri.split('/').pop() ?? '';
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export async function stageBookFile(file: PickedBookFile): Promise<PickedBookFile> {
  const stagedName = file.name.replace(UNSAFE_NAME_CHARACTERS, '_');
  if (!file.uri.startsWith(CONTENT_URI_PREFIX) && fileNameOf(file.uri) === stagedName) {
    return file;
  }
  const staged = new File(Paths.cache, stagedName);
  if (staged.exists) {
    staged.delete();
  }
  await staged.write(await new File(file.uri).bytes());
  return { ...file, uri: staged.uri };
}
