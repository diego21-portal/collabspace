import 'reflect-metadata';
import 'dotenv/config';
import { Database } from '../dist/database.js';

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== '--apply')) {
  console.error('Usage: pnpm ops:sessions [--apply]');
  process.exit(2);
}
const apply = args[0] === '--apply';
let db;
try {
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (!['postgresql:', 'postgres:'].includes(url.protocol) || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw new Error('Only a loopback database is supported');
  db = new Database();
  await db.$connect();
  const cutoff = new Date();
  const where = { expiresAt: { lte: cutoff } };
  const count = apply ? (await db.session.deleteMany({ where })).count : await db.session.count({ where });
  console.log(JSON.stringify({ operation: 'expired_sessions', mode: apply ? 'apply' : 'dry-run', cutoff: cutoff.toISOString(), count }));
} catch {
  console.error('Session maintenance failed. Verify the local database and migration status.');
  process.exitCode = 1;
} finally {
  try { await db?.$disconnect(); } catch { console.error('Could not close the maintenance connection.'); process.exitCode = 1; }
}
