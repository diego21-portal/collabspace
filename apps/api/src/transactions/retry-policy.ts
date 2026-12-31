import { setTimeout as sleep } from 'node:timers/promises';

// Prisma may expose either a client error or the pg adapter's original error,
// including when a serializable transaction fails during commit.
export function isSerializableConflict(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if ('code' in error && (error.code === 'P2034' || error.code === '40001' || error.code === '40P01')) return true;
  const cause: unknown = error.cause;
  return typeof cause === 'object' && cause !== null &&
    'kind' in cause && cause.kind === 'TransactionWriteConflict' &&
    'originalCode' in cause && (cause.originalCode === '40001' || cause.originalCode === '40P01');
}

// Retry the entire transaction, never individual SQL statements. The callback
// must not perform irreversible external side effects.
export async function retryConflict<T>(operation: () => Promise<T>, isConflict: (error: unknown) => boolean, wait: (ms: number) => Promise<unknown> = sleep): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try { return await operation(); }
    catch (error) {
      if (!isConflict(error) || attempt >= 4) throw error;
      await wait(20 * 2 ** attempt + Math.floor(Math.random() * 20));
    }
  }
}
