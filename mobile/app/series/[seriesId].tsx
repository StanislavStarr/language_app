import { useLocalSearchParams } from 'expo-router';

import { SeriesEditorPage } from '@/pages/series';

export default function SeriesEditorRoute() {
  const { seriesId } = useLocalSearchParams<{ seriesId: string }>();

  return <SeriesEditorPage seriesId={seriesId} />;
}
