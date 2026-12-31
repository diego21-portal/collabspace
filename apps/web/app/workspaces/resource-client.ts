import { API_BASE } from '../transport';
import { ApiError } from './[workspaceId]/api';

export async function resourceRequest(path: string, method = 'GET', body?: FormData) {
  const response = await fetch(`${API_BASE}${path}`, { method, body, credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(15000) });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const message = Array.isArray(data.message) ? data.message.join(' · ') : data.message;
    throw new ApiError(response.status, typeof message === 'string' ? message : `HTTP ${response.status}`);
  }
  return response;
}
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = name;
  document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function accessDenied(error: unknown) {
  return error instanceof ApiError && [401, 403, 404].includes(error.status);
}
