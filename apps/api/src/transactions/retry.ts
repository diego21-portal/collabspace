import { isSerializableConflict, retryConflict } from './retry-policy.js';
export { isSerializableConflict } from './retry-policy.js';

export function retrySerializable<T>(operation: () => Promise<T>): Promise<T> {
  return retryConflict(operation, isSerializableConflict);
}
