import { useCollections } from '@/entities/collection';
import { AppText, Card } from '@/shared/ui';

type Props = {
  collectionIds: readonly string[];
  hasContext: boolean;
};

export function SaveSummary({ collectionIds, hasContext }: Props) {
  const { data: collections } = useCollections();
  const names = (collections ?? [])
    .filter((collection) => collectionIds.includes(collection.id))
    .map((collection) => collection.name);

  if (names.length === 0) {
    return null;
  }
  return (
    <Card>
      <AppText variant="title">{`Тема: ${names.join(', ')}`}</AppText>
      {hasContext ? (
        <AppText tone="muted">Слово сохранится вместе с исходным предложением.</AppText>
      ) : null}
    </Card>
  );
}
