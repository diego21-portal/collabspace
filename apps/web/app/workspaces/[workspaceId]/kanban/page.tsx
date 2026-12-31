import { KanbanBoard } from './kanban-board';
import '../../workspaces.css';
import './kanban.css';

export default async function WorkspaceKanban({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <KanbanBoard key={workspaceId} workspaceId={workspaceId} />;
}
