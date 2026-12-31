import { describe, expect, it } from '@jest/globals';

import {
  ApiError,
  getHttpError,
} from '../src/services/api/api-error';

describe('HTTP error mapping', () => {
  it.each([
    [400, 'VALIDATION'],
    [401, 'UNAUTHORIZED'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [422, 'VALIDATION'],
    [429, 'HTTP'],
    [500, 'SERVER'],
    [503, 'SERVER'],
  ])('maps HTTP %i to %s', (status, code) => {
    const error = getHttpError(status);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe(code);
    expect(error.status).toBe(status);
  });
});
