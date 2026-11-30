import { useLocalSearchParams, useRouter } from 'expo-router';

import { RecordEditorScreen } from '@/ui/record/RecordEditorScreen';

export default function EditRecordRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RecordEditorScreen mode={{ kind: 'edit', id }} onDone={() => router.back()} />;
}
