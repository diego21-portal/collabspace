import { WorkspaceFiles } from './workspace-files';
import '../../workspaces.css';
import '../../resources.css';

export default async function FilesPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <WorkspaceFiles key={workspaceId} workspaceId={workspaceId} />;
}
