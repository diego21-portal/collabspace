import { describe, expect, it } from '@jest/globals';
import { editorUrl, parseStatus } from '../src/features/collaboration/model';
const id = '11111111-1111-4111-8111-111111111111';
const status = { digest: 'a'.repeat(64), snapshotDigest: 'b'.repeat(64), persistedAt: '2026-01-01T00:00:00Z', version: 2 };
describe('Collaboration model', () => {
  it('accepts persisted metadata', () => expect(parseStatus(status)).toEqual(status));
  it('rejects invalid digest', () => expect(() => parseStatus({...status, digest: 'bad'})).toThrow());
  it('rejects invalid version', () => expect(() => parseStatus({...status, version: 0})).toThrow());
  it('rejects invalid date', () => expect(() => parseStatus({...status, persistedAt: 'bad'})).toThrow());
  it('builds HTTPS editor link', () => expect(editorUrl('https://example.com', id, id)).toBe(`https://example.com/workspaces/${id}?page=${id}`));
  it('rejects insecure URLs', () => expect(editorUrl('http://example.com', id, id)).toBeNull());
  it('rejects credentials', () => expect(editorUrl('https://user:pass@example.com', id, id)).toBeNull());
  it('rejects invalid IDs', () => expect(editorUrl('https://example.com', '../bad', id)).toBeNull());
});
