import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// OWASP scrypt fallback: N=2^17, r=8, p=1. Async, bounded by auth service.
const options = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, options, (err, key) => err ? reject(err) : resolve(key));
  });
}
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt-v1:${salt.toString('hex')}:${(await derive(password, salt)).toString('hex')}`;
}
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = /^scrypt-v1:([a-f0-9]{32}):([a-f0-9]{128})$/.exec(stored);
  if (!parts) return false;
  const actual = await derive(password, Buffer.from(parts[1], 'hex'));
  return timingSafeEqual(actual, Buffer.from(parts[2], 'hex'));
}
// For nonexistent accounts, perform the same expensive derivation.
export const DUMMY_HASH = `scrypt-v1:${'0'.repeat(32)}:${'0'.repeat(128)}`;
