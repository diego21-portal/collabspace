import { Whiteboard } from './whiteboard';
import '../../workspaces.css';
import './whiteboard.css';

export default async function WorkspaceWhiteboard({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <Whiteboard key={workspaceId} workspaceId={workspaceId} />;
}
