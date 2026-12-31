import type { RequestOptions } from './client';
import { WORKSPACE_ID_PATTERN } from './workspace-api';
import { parseDocumentPage } from './document-api';
import { parseStatus } from '@/features/collaboration/model';
import type { DocumentPage } from '@/types/document';
type Request = (path: string, options?: RequestOptions) => Promise<unknown>;
function endpoint(workspaceId: string, pageId: string) {
  if (!WORKSPACE_ID_PATTERN.test(workspaceId) || !WORKSPACE_ID_PATTERN.test(pageId)) throw new Error('Invalid document identifier.');
  return `/api/workspaces/${workspaceId}/pages/${pageId}/collaboration`;
}
export const collaborationApi = {
  async status(request: Request, workspaceId: string, pageId: string, signal?: AbortSignal) {
    return parseStatus(await request(endpoint(workspaceId, pageId), { method: 'GET', signal }));
  },
  async activate(request: Request, page: DocumentPage) {
    if (!Number.isInteger(page.version) || page.version < 1 || page.version > 2147483646) throw new Error('Invalid document version.');
    const result = parseDocumentPage(await request(endpoint(page.workspaceId, page.id), { method: 'POST', body: { version: page.version } }));
    if (!result.collaborative || result.id.toLowerCase() !== page.id.toLowerCase() || result.workspaceId.toLowerCase() !== page.workspaceId.toLowerCase() || result.version <= page.version) throw new Error('Invalid activation response.');
    return result;
  },
};
