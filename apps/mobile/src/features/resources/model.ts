import { WORKSPACE_ID_PATTERN } from '@/services/api/workspace-api';
export const KINDS = ['PAGE', 'TASK', 'DIAGRAM', 'FILE'] as const;
export type Hit = { kind: typeof KINDS[number]; id: string; workspaceId: string; workspaceName: string; title: string };
export type Resource = { id: string; name: string; size: number; sha256: string; uploaderId: string; createdAt: string; canDelete: boolean };
export type Resources = { viewerId: string; workspaceName: string; files: Resource[]; usedBytes: number; maxBytes: number; maxFiles: number };
export function record(v: unknown): v is Record<string, unknown> { return typeof v === 'object' && v !== null && !Array.isArray(v); }
export function id(v: unknown): v is string { return typeof v === 'string' && WORKSPACE_ID_PATTERN.test(v); }
export function queryValid(q: string) { const s = q.trim(); return Array.from(s).length >= 2 && Array.from(s).length <= 80 && !/[\u0000-\u001f\u007f\ud800-\udfff]/u.test(s); }
function fail(): never { throw new Error('Invalid resource response.'); }
export function parseSearch(v: unknown, viewer: string): Hit[] {
  if (!record(v) || v.viewerId !== viewer || !Array.isArray(v.results) || v.results.length > 50) return fail();
  return v.results.map((h: unknown) => {
    if (!record(h) || !KINDS.some(k => k === h.kind) || typeof h.id !== 'string' || !h.id || !id(h.workspaceId) || typeof h.workspaceName !== 'string' || typeof h.title !== 'string' || (h.kind !== 'DIAGRAM' && !id(h.id))) return fail();
    return { kind: h.kind as Hit['kind'], id: h.id, workspaceId: h.workspaceId, workspaceName: h.workspaceName, title: h.title };
  });
}
export function parseResources(v: unknown, viewer: string): Resources {
  if (!record(v) || v.viewerId !== viewer || typeof v.workspaceName !== 'string' || !Array.isArray(v.files) || v.maxFiles !== 20 || v.maxBytes !== 20*1024*1024 || typeof v.usedBytes !== 'number') return fail();
  const files: Resource[] = v.files.map((f: unknown) => {
    if (!record(f) || !id(f.id) || !id(f.uploaderId) || typeof f.name !== 'string' || typeof f.size !== 'number' || !Number.isInteger(f.size) || f.size < 1 || f.size > 2*1024*1024 || typeof f.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(f.sha256) || typeof f.createdAt !== 'string' || !Number.isFinite(Date.parse(f.createdAt)) || typeof f.canDelete !== 'boolean') return fail();
    return { id: f.id, uploaderId: f.uploaderId, name: f.name, size: f.size, sha256: f.sha256, createdAt: f.createdAt, canDelete: f.canDelete };
  });
  if (files.length > 20 || new Set(files.map(f=>f.id)).size !== files.length || files.reduce((n,f)=>n+f.size,0) !== v.usedBytes || v.usedBytes > v.maxBytes) return fail();
  return { viewerId: viewer, workspaceName: v.workspaceName, files, usedBytes: v.usedBytes, maxBytes: v.maxBytes, maxFiles: v.maxFiles };
}
