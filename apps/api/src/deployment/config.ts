// Explicit HTTPS deployment mode. Never derive the trusted origin from Host or
// X-Forwarded-*; only the operator can select it. Local defaults stay unchanged.
export type DeploymentConfig = { proxied: boolean; origin: string; bind: '127.0.0.1' | '0.0.0.0' };
export function deploymentConfig(value = process.env.COLLABSPACE_PUBLIC_ORIGIN): DeploymentConfig {
  if (value === undefined) return { proxied: false, origin: 'http://127.0.0.1:3000', bind: '127.0.0.1' };
  let url: URL;
  try { url = new URL(value); }
  catch { throw new Error('COLLABSPACE_PUBLIC_ORIGIN must be a canonical HTTPS origin'); }
  if (url.protocol !== 'https:' || url.origin !== value || !url.hostname || url.username || url.password) {
    throw new Error('COLLABSPACE_PUBLIC_ORIGIN must be a canonical HTTPS origin without a trailing slash');
  }
  return { proxied: true, origin: url.origin, bind: '0.0.0.0' };
}
