// Finite, process-local admission and metrics labels. Never use request URLs,
// query strings, user IDs, IPs or other user-controlled values as labels.
export const groups = ['auth', 'identity', 'health', 'search', 'upload', 'download', 'files', 'review', 'pages', 'kanban', 'whiteboard', 'export', 'workspaces', 'other'] as const;
export type HttpGroup = typeof groups[number];
export function routeGroup(method: string, path: string): HttpGroup {
  const p = path.toLowerCase().replace(/\/+$/, '');
  const m = method.toUpperCase();
  if (/^\/api\/auth\/(login|register)$/.test(p) && m === 'POST') return 'auth';
  if (/^\/api\/auth(?:\/|$)/.test(p)) return 'identity';
  if (/^\/api\/health(?:\/|$)/.test(p)) return 'health';
  if (p === '/api/search') return 'search';
  if (/^\/api\/workspaces\/[^/]+\/files$/.test(p) && m === 'POST') return 'upload';
  if (/^\/api\/workspaces\/[^/]+\/files\/[^/]+\/content$/.test(p) && (m === 'GET' || m === 'HEAD')) return 'download';
  if (/^\/api\/workspaces\/[^/]+\/files(?:\/|$)/.test(p)) return 'files';
  if (/^\/api\/workspaces\/[^/]+\/export(?:\/|$)/.test(p)) return 'export';
  if (/^\/api\/workspaces\/[^/]+\/pages\/[^/]+\/(review|comments|versions)(?:\/|$)/.test(p)) return 'review';
  if (/^\/api\/workspaces\/[^/]+\/pages(?:\/|$)/.test(p)) return 'pages';
  if (/^\/api\/workspaces\/[^/]+\/kanban(?:\/|$)/.test(p)) return 'kanban';
  if (/^\/api\/workspaces\/[^/]+\/whiteboard(?:\/|$)/.test(p)) return 'whiteboard';
  if (/^\/api\/workspaces(?:\/|$)/.test(p)) return 'workspaces';
  return 'other';
}
const rates: Partial<Record<HttpGroup, number>> = { auth: 20, search: 60, upload: 60 };
const concurrent: Partial<Record<HttpGroup, number>> = { auth: 4, search: 4, upload: 2, download: 4, health: 4 };
const windowMs = 60_000;
export const MAX_HTTP_ACTIVE = 64;
type Bucket = { start: number; used: number };
type Admission = { allowed: true; release: () => void } | { allowed: false; retryAfter: number; reason: 'rate' | 'capacity' };
export class HttpAdmission {
  private total = 0;
  private readonly active = new Map<HttpGroup, number>();
  private readonly windows = new Map<HttpGroup, Bucket>();
  acquire(group: HttpGroup, now: number): Admission {
    const running = this.active.get(group) ?? 0;
    if (this.total >= MAX_HTTP_ACTIVE || running >= (concurrent[group] ?? MAX_HTTP_ACTIVE)) return { allowed: false, retryAfter: 1, reason: 'capacity' };
    const rate = rates[group];
    if (rate !== undefined) {
      let bucket = this.windows.get(group);
      if (!bucket || now - bucket.start >= windowMs) {
        bucket = { start: now, used: 0 };
        this.windows.set(group, bucket);
      }
      if (bucket.used >= rate) return { allowed: false, retryAfter: Math.max(1, Math.ceil((windowMs - (now - bucket.start)) / 1000)), reason: 'rate' };
      bucket.used++;
    }
    this.total++; this.active.set(group, running + 1);
    let released = false;
    return { allowed: true, release: () => {
      if (released) return;
      released = true; this.total--;
      this.active.set(group, (this.active.get(group) ?? 1) - 1);
    } };
  }
}

export const latencyBoundsMs = [10, 50, 100, 250, 500, 1000, 3000, 10000] as const;
function row() {
  return { started: 0, active: 0, completed: 0, aborted: 0, clientErrors: 0, serverErrors: 0, rateLimited: 0, totalMs: 0, maxMs: 0, latencyBuckets: Array<number>(latencyBoundsMs.length + 1).fill(0) };
}
type Row = ReturnType<typeof row>;
export class HttpMetrics {
  private readonly routes = new Map<HttpGroup, Row>(groups.map(group => [group, row()]));
  begin(group: HttpGroup, started: number) {
    const entry = this.routes.get(group);
    if (!entry) throw new Error('Unknown HTTP metrics group');
    entry.started++; entry.active++;
    let finished = false;
    return (status: number | null, ended: number) => {
      if (finished) return;
      finished = true; entry.active--;
      if (status === null) { entry.aborted++; return; }
      const elapsed = Math.max(0, ended - started);
      entry.completed++;
      if (status >= 400 && status < 500) entry.clientErrors++;
      if (status >= 500) entry.serverErrors++;
      if (status === 429) entry.rateLimited++;
      entry.totalMs += elapsed; entry.maxMs = Math.max(entry.maxMs, elapsed);
      const bucket = latencyBoundsMs.findIndex(bound => elapsed <= bound);
      entry.latencyBuckets[bucket === -1 ? latencyBoundsMs.length : bucket]++;
    };
  }
  snapshot() {
    // Copy nested arrays: callers cannot mutate the counters.
    return { latencyBoundsMs: [...latencyBoundsMs], routes: Object.fromEntries([...this.routes].map(([group, entry]) => [group, { ...entry, totalMs: Math.round(entry.totalMs), maxMs: Math.round(entry.maxMs), latencyBuckets: [...entry.latencyBuckets] }])) };
  }
}
