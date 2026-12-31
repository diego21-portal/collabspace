import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Resolve only the three generated directories relative to this script. Never
// touch .env, source, dependencies, lockfile, database or Docker volumes.
for (const relative of ['../apps/web/.next', '../apps/api/dist', '../apps/collaboration/dist']) {
  const path = fileURLToPath(new URL(relative, import.meta.url));
  await rm(path, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 });
  console.info(`Clean build: ${relative}`);
}
