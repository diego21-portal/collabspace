// NEXT_PUBLIC_* is deliberately selected at build time. Do not expose a
// private API or DB address in a deployed browser bundle.
export const PROXY_MODE = process.env.NEXT_PUBLIC_COLLABSPACE_PROXY === '1';
export const API_BASE = PROXY_MODE ? '/api' : 'http://127.0.0.1:3001/api';
export function collaborationUrl() {
  if (!PROXY_MODE) return 'ws://127.0.0.1:1235/api/collaboration';
  const url = new URL('/api/collaboration', window.location.origin);
  if (url.protocol !== 'https:') throw new Error('La colaboración remota requiere HTTPS');
  url.protocol = 'wss:';
  return url.href;
}
