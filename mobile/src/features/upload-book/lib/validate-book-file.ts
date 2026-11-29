import { ApiError } from '@/shared/api';

import { MAX_BOOK_FILE_BYTES, SUPPORTED_BOOK_EXTENSIONS } from '../config/limits';

export type PickedBookFile = {
  uri: string;
  name: string;
  size: number | null;
};

function extensionOf(fileName: string): string {
  return fileName.slice(fileName.lastIndexOf('.') + 1).toLowerCase();
}

function isSupportedExtension(extension: string): boolean {
  return SUPPORTED_BOOK_EXTENSIONS.some((supported) => supported === extension);
}

export function validateBookFile(file: PickedBookFile): ApiError | null {
  if (!isSupportedExtension(extensionOf(file.name))) {
    return new ApiError('unsupported_book_format', 'Unsupported book format', null, null);
  }
  if (file.size !== null && file.size > MAX_BOOK_FILE_BYTES) {
    return new ApiError('file_too_large', 'The book file is too large', null, null);
  }
  return null;
}
