import { useLocalSearchParams } from 'expo-router';

import {
  DocumentsScreen,
} from '@/features/documents/documents-screen';

export default function DocumentsRoute() {
  const { workspaceId } = useLocalSearchParams<{
    workspaceId: string;
  }>();

  return (
    <DocumentsScreen
      key={workspaceId}
      workspaceId={workspaceId ?? ''}
    />
  );
}
