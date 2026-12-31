export const COOKIE = 'collabspace_session';
// Identical rules for HTTP and WebSocket: one canonical, unescaped token.
// Duplicate cookies are ambiguous even when both values are identical.
export function readSessionToken(header: string | undefined): string | undefined {
  const candidates = (header ?? '').split(';').map(part => part.trim()).filter(part => {
    const separator = part.indexOf('=');
    return (separator === -1 ? part : part.slice(0, separator).trim()) === COOKIE;
  });
  if (candidates.length !== 1 || !candidates[0].startsWith(`${COOKIE}=`)) return undefined;
  const token = candidates[0].slice(COOKIE.length + 1);
  return /^[a-f0-9]{64}$/.test(token) ? token : undefined;
}
