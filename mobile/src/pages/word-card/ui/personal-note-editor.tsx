import { useState } from 'react';

import { getErrorMessage } from '@/shared/api';
import { Button, FormError, TextField } from '@/shared/ui';

import { useUpdateWordNote } from '../api/use-update-word-note';
import { MAX_NOTE_LENGTH } from '../config/limits';

type Props = {
  itemId: string;
  initialNote: string | null;
};

export function PersonalNoteEditor({ itemId, initialNote }: Props) {
  const [note, setNote] = useState(initialNote ?? '');
  const { mutate, isPending, error } = useUpdateWordNote(itemId);
  const unchanged = note.trim() === (initialNote ?? '');

  return (
    <>
      <TextField
        label="Заметка"
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={MAX_NOTE_LENGTH}
      />
      {error ? <FormError message={getErrorMessage(error)} /> : null}
      <Button
        label="Сохранить заметку"
        variant="secondary"
        disabled={unchanged}
        loading={isPending}
        onPress={() => {
          mutate(note.trim() === '' ? null : note.trim());
        }}
      />
    </>
  );
}
