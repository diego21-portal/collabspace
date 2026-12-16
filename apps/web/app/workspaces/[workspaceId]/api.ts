import type { JSONContent } from '@tiptap/core';
export type PageMeta = { id: string; workspaceId: string; parentId: string | null; title: string; version: number; depth: number; collaborative: boolean; createdAt: string; updatedAt: string };
export type PageDocument = PageMeta & { content: JSONContent };
export type Workspace = { id: string; name: string; role: 'OWNER' | 'MEMBER' };
export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
export async function api<T>(path: string, method = 'GET', body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`http://127.0.0.1:3001/api${path}`, {
    method, credentials: 'include', cache: 'no-store', signal,
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const message = Array.isArray(data.message) ? data.message.join(' · ') : data.message;
    throw new ApiError(response.status, typeof message === 'string' ? message : `HTTP ${response.status}`);
  }
  return response.status === 204 ? undefined as T : await response.json() as T;
}
export function describe(error: unknown) {
  return error instanceof ApiError ? error.message : 'No se pudo comunicar con la API. Tus cambios sin guardar no se enviaron correctamente.';
}
