// Public deployment contract: no network calls or credentials.
function endpoint(name, required) {
  const raw = process.env[name]?.trim();
  if (!raw && !required) return null;
  if (!raw) throw new Error(`${name} is required`);
  let url;
  try { url = new URL(raw); } catch { throw new Error(`${name} is invalid`); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error(`${name} must be an HTTPS origin without credentials, path, query or fragment`);
  return url.origin;
}
endpoint('EXPO_PUBLIC_API_URL', true);
endpoint('EXPO_PUBLIC_WEB_URL', true);
console.log('Public cloud endpoint configuration verified (not a connectivity test).');
