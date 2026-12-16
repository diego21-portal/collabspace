import { Prisma } from '../generated/prisma/client.js';
import { retryConflict } from './retry-policy.js';

export function retrySerializable<T>(operation: () => Promise<T>): Promise<T> {
  return retryConflict(operation, error => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034');
}
