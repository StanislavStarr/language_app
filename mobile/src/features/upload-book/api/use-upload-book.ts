import { useMutation, useQueryClient } from '@tanstack/react-query';

import { bookKeys } from '@/entities/book';
import { apiClient, unwrap } from '@/shared/api';

import { bookFormData } from '../lib/book-form-data';
import { stageBookFile } from '../lib/stage-book-file';
import type { PickedBookFile } from '../lib/validate-book-file';

export function useUploadBook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (picked: PickedBookFile) => {
      const file = await stageBookFile(picked);
      return unwrap(
        apiClient.POST('/api/v1/books', {
          body: { file: file.name },
          bodySerializer: () => bookFormData(file),
        }),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bookKeys.all() }),
  });
}
