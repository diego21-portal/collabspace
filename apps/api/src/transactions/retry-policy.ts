import { setTimeout as sleep } from 'node:timers/promises';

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
