import { useLocalSearchParams } from 'expo-router';
import { CollaborationScreen } from '@/features/collaboration/collaboration-screen';
export default function CollaborationRoute() {
  const { workspaceId, pageId } = useLocalSearchParams<{ workspaceId: string; pageId: string }>();
  return <CollaborationScreen key={`${workspaceId}:${pageId}`} workspaceId={workspaceId ?? ''} pageId={pageId ?? ''} />;
}
