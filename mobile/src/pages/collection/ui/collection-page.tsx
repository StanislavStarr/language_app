import { CollectionDetails } from './collection-details';

type Props = {
  collectionId: string;
};

export function CollectionPage({ collectionId }: Props) {
  return <CollectionDetails collectionId={collectionId} />;
}
