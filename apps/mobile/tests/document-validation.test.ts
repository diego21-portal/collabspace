import { describe, expect, it } from '@jest/globals';

import {
  validateDocumentTitle,
} from '../src/features/documents/document-validation';

describe('document title validation', () => {
  it('accepts valid titles', () => {
    expect(validateDocumentTitle('Engineering')).toBeNull();
  });

  it('rejects empty titles', () => {
    expect(validateDocumentTitle('   ')).not.toBeNull();
  });

  it('accepts the maximum length', () => {
    expect(validateDocumentTitle('a'.repeat(120))).toBeNull();
  });

  it('rejects oversized titles', () => {
    expect(validateDocumentTitle('a'.repeat(121))).not.toBeNull();
  });

  it('rejects null characters', () => {
    expect(validateDocumentTitle('a\u0000b')).not.toBeNull();
  });

  it('rejects unpaired surrogates', () => {
    expect(validateDocumentTitle('\ud800')).not.toBeNull();
  });
});
