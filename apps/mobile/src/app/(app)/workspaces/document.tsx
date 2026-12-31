import { useLocalSearchParams } from 'expo-router';

import {
  DocumentDetailScreen,
} from '@/features/documents/document-detail-screen';

export default function DocumentRoute() {
  const { workspaceId, pageId } = useLocalSearchParams<{
    workspaceId: string;
    pageId: string;
  }>();

  return (
    <DocumentDetailScreen
      key={`${workspaceId}:${pageId}`}
      workspaceId={workspaceId ?? ''}
      pageId={pageId ?? ''}
    />
  );
}
