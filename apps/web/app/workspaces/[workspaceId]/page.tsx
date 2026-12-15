import { PagesWorkspace } from './pages-workspace';
import '../workspaces.css';
import './editor.css';

export default async function WorkspacePages({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <PagesWorkspace key={workspaceId} workspaceId={workspaceId} />;
}
