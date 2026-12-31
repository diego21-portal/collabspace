import { describe, expect, it } from '@jest/globals';

import { parseUser } from '@/services/api/auth-api';

describe('Authentication response validation', () => {
  it('accepts a valid user', () => {
    const user = {
      id: 'user-1',
      email: 'developer@example.com',
      displayName: 'Developer',
    };

    expect(parseUser(user)).toEqual(user);
  });

  it('rejects null responses', () => {
    expect(() => parseUser(null)).toThrow();
  });

  it('rejects missing user properties', () => {
    expect(() => parseUser({ id: 'user-1' })).toThrow();
  });

  it('rejects invalid property types', () => {
    expect(() =>
      parseUser({
        id: 123,
        email: 'developer@example.com',
        displayName: 'Developer',
      }),
    ).toThrow();
  });

  it('discards unexpected response properties', () => {
    expect(
      parseUser({
        id: 'user-1',
        email: 'developer@example.com',
        displayName: 'Developer',
        extra: 'ignored',
      }),
    ).not.toHaveProperty('extra');
  });
});
