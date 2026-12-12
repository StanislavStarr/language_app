import { ConfirmDialog } from '@/shared/ui';

type Props = {
  title: string;
  deleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function DeleteSeriesDialog({ title, deleting, onConfirm, onCancel }: Props) {
  return (
    <ConfirmDialog
      title={`Удалить серию «${title}»?`}
      message="Книги останутся в библиотеке"
      confirmLabel="Удалить серию"
      loading={deleting}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
