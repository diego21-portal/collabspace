import { PagesWorkspace } from './pages-workspace';
import '../workspaces.css';
import './editor.css';

export default async function WorkspacePages({ params, searchParams }: { params: Promise<{ workspaceId: string }>; searchParams: Promise<{ page?: string | string[] }> }) {
  const { workspaceId } = await params;
  const { page } = await searchParams;
  const initialPageId = typeof page === 'string' ? page : undefined;
  return <PagesWorkspace key={`${workspaceId}:${initialPageId ?? ''}`} workspaceId={workspaceId} initialPageId={initialPageId} />;
}
