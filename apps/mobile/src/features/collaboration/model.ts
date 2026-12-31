export interface CollaborationStatus {
  digest: string;
  snapshotDigest: string;
  persistedAt: string;
  version: number;
}
export function parseStatus(value: unknown): CollaborationStatus {
  if (!value || typeof value !== 'object') throw new Error('Invalid collaboration status.');
  const v = value as Record<string, unknown>;
  if (typeof v.digest !== 'string' || !/^[a-f0-9]{64}$/i.test(v.digest) ||
      typeof v.snapshotDigest !== 'string' || !/^[a-f0-9]{64}$/i.test(v.snapshotDigest) ||
      typeof v.persistedAt !== 'string' || !Number.isFinite(Date.parse(v.persistedAt)) ||
      typeof v.version !== 'number' || !Number.isInteger(v.version) || v.version < 1) {
    throw new Error('Invalid collaboration status.');
  }
  return { digest: v.digest, snapshotDigest: v.snapshotDigest, persistedAt: v.persistedAt, version: v.version };
}
export function editorUrl(origin: string | undefined, workspaceId: string, pageId: string): string | null {
  try {
    if (!origin) return null;
    const url = new URL(origin);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') return null;
    const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
    if (!uuid.test(workspaceId) || !uuid.test(pageId)) return null;
    return `${url.origin}/workspaces/${workspaceId}?page=${pageId}`;
  } catch { return null; }
}
