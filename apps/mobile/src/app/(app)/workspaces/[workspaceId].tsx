import { useLocalSearchParams } from 'expo-router';

import { WorkspaceDetailScreen } from '@/features/workspaces/workspace-detail-screen';

export default function WorkspaceRoute() {
  const { workspaceId } = useLocalSearchParams<{
    workspaceId: string;
  }>();

  return (
    <WorkspaceDetailScreen
      key={workspaceId}
      workspaceId={workspaceId ?? ''}
    />
  );
}
