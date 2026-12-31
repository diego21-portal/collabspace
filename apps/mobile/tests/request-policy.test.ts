import { describe, expect, it } from '@jest/globals';
import { MAX_RESPONSE_CHARS, parseResponse, resolveApiPath } from '../src/services/api/request-policy';

const base = 'https://example.com/api';
describe('request security policy', () => {
  it('preserves the API prefix and encoded query', () => {
    expect(resolveApiPath(base, '/search?q=hello%20world')).toBe(base + '/search?q=hello%20world');
  });
  it.each(['/../auth', '/%2e%2e/auth', '/%252e%252e/auth', '//evil.test', '/a%2fb', '/a%5cb', '/a#fragment', '/a%00', '/%zz', 'https://evil.test', '/a b'])('rejects unsafe path %s', path => {
    expect(() => resolveApiPath(base, path)).toThrow('Invalid API path');
  });
  it('rejects insecure bases', () => {
    expect(() => resolveApiPath('http://example.com/api', '/test')).toThrow();
  });
  it('parses JSON', () => expect(parseResponse('{"ok":true}')).toEqual({ ok: true }));
  it('handles empty bodies', () => expect(parseResponse('')).toBeUndefined());
  it('rejects malformed JSON', () => expect(() => parseResponse('bad')).toThrow());
  it('rejects oversized responses', () => expect(() => parseResponse(' '.repeat(MAX_RESPONSE_CHARS + 1))).toThrow('too large'));
});
