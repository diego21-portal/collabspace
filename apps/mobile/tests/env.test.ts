import { describe, expect, it } from '@jest/globals';

import { normalizeApiUrl } from '../src/config/env';

describe('API environment configuration', () => {
  it('accepts a valid HTTPS URL', () => {
    expect(
      normalizeApiUrl('https://api.example.com'),
    ).toBe('https://api.example.com');
  });

  it('removes trailing slashes', () => {
    expect(
      normalizeApiUrl('https://api.example.com///'),
    ).toBe('https://api.example.com');
  });

  it('rejects insecure HTTP URLs', () => {
    expect(
      normalizeApiUrl('http://api.example.com'),
    ).toBeNull();
  });

  it('rejects invalid URLs', () => {
    expect(normalizeApiUrl('invalid')).toBeNull();
  });

  it('handles missing configuration', () => {
    expect(normalizeApiUrl(undefined)).toBeNull();
  });

  it('rejects embedded credentials', () => {
    expect(
      normalizeApiUrl('https://user:pass@example.com'),
    ).toBeNull();
  });

  it('rejects query parameters', () => {
    expect(
      normalizeApiUrl('https://example.com?token=test'),
    ).toBeNull();
  });
});
