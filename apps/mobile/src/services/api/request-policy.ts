import { ApiError } from './api-error';

export const MAX_RESPONSE_CHARS = 4 * 1024 * 1024;

function invalidPath(): never {
  throw new ApiError('CONFIGURATION', 'Invalid API path.');
}

export function resolveApiPath(base: string, path: string): string {
  if (!path.startsWith('/') || path.startsWith('//') || /[\\#\u0000-\u0020\u007f]/u.test(path)) invalidPath();
  const pathname = path.split('?')[0];
  for (const segment of pathname.split('/')) {
    let decoded: string;
    try { decoded = decodeURIComponent(segment); } catch { return invalidPath(); }
    if (decoded === '.' || decoded === '..' || /[\\/%\u0000-\u001f\u007f]/u.test(decoded)) invalidPath();
  }
  try {
    const root = new URL(base);
    if (root.protocol !== 'https:' || root.username || root.password || root.search || root.hash) invalidPath();
    const prefix = root.pathname.replace(/\/+$/, '');
    const url = new URL(base.replace(/\/+$/, '') + path);
    if (url.origin !== root.origin || !url.pathname.startsWith(prefix + '/')) invalidPath();
    return url.toString();
  } catch { return invalidPath(); }
}

export function parseResponse(content: string): unknown {
  if (content.length > MAX_RESPONSE_CHARS) {
    throw new ApiError('INVALID_RESPONSE', 'The server response is too large.');
  }
  if (!content) return undefined;
  try { return JSON.parse(content) as unknown; }
  catch { throw new ApiError('INVALID_RESPONSE', 'The server returned invalid JSON.'); }
}
