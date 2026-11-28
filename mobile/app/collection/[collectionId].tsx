import { useLocalSearchParams } from 'expo-router';

import { CollectionPage } from '@/pages/collection';

export default function CollectionRoute() {
  const { collectionId } = useLocalSearchParams<{ collectionId: string }>();
  return <CollectionPage collectionId={collectionId} />;
}
