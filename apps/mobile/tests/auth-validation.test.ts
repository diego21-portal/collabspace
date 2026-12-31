import { describe, expect, it } from '@jest/globals';

import {
  validateLogin,
  validateRegister,
} from '@/features/auth/auth-validation';

const valid = {
  email: 'developer@example.com',
  password: 'SecurePassword123',
};

describe('Authentication validation', () => {
  it('accepts valid login credentials', () => {
    expect(validateLogin(valid)).toBeNull();
  });

  it('rejects invalid email addresses', () => {
    expect(
      validateLogin({ ...valid, email: 'invalid' }),
    ).not.toBeNull();
  });

  it('rejects short passwords', () => {
    expect(
      validateLogin({ ...valid, password: 'short' }),
    ).not.toBeNull();
  });

  it('rejects oversized passwords', () => {
    expect(
      validateLogin({
        ...valid,
        password: 'a'.repeat(129),
      }),
    ).not.toBeNull();
  });

  it('accepts valid registration data', () => {
    expect(
      validateRegister({
        ...valid,
        displayName: 'Developer',
      }),
    ).toBeNull();
  });

  it('rejects empty display names', () => {
    expect(
      validateRegister({
        ...valid,
        displayName: ' ',
      }),
    ).not.toBeNull();
  });

  it('rejects oversized display names', () => {
    expect(
      validateRegister({
        ...valid,
        displayName: 'a'.repeat(81),
      }),
    ).not.toBeNull();
  });
});
