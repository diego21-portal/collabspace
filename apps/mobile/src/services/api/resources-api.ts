import type { RequestOptions } from './client';
import { id, queryValid, parseSearch, parseResources } from '@/features/resources/model';
import type { Resource } from '@/features/resources/model';
type Request = (path: string, options?: RequestOptions) => Promise<unknown>;
function base(workspace: string, viewer: string) { if (!id(workspace) || !id(viewer)) throw new Error('Invalid resource scope.'); return `/api/workspaces/${workspace}/files`; }
export const resourcesApi = {
  async search(request: Request, viewer: string, q: string, signal?: AbortSignal) {
    if (!id(viewer) || !queryValid(q)) throw new Error('Search must contain 2–80 valid characters.');
    return parseSearch(await request(`/api/search?q=${encodeURIComponent(q.trim())}`, { signal }), viewer);
  },
  async list(request: Request, workspace: string, viewer: string, signal?: AbortSignal) {
    return parseResources(await request(base(workspace, viewer), { signal }), viewer);
  },
  async remove(request: Request, workspace: string, viewer: string, file: Resource) {
    if (!file.canDelete || !id(file.id)) throw new Error('Deletion not permitted.');
    await request(`${base(workspace, viewer)}/${file.id}?viewerId=${viewer}`, { method: 'DELETE' });
  },
};
