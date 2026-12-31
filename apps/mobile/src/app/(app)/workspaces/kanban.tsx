import { useLocalSearchParams } from 'expo-router';

import {
  KanbanScreen,
} from '@/features/kanban/kanban-screen';

export default function KanbanRoute() {
  const { workspaceId } = useLocalSearchParams<{
    workspaceId: string;
  }>();

  return (
    <KanbanScreen
      key={workspaceId}
      workspaceId={workspaceId ?? ''}
    />
  );
}
