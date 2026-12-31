import { describe, expect, it } from '@jest/globals';

import {
  documentToText,
} from '../src/features/documents/document-content';

describe('document content preview', () => {
  it('renders text from a document', () => {
    expect(documentToText({
      type: 'doc',
      content: [{
        type: 'paragraph',
        content: [{ type: 'text', text: 'Hello' }],
      }],
    })).toBe('Hello');
  });

  it('handles empty documents', () => {
    expect(documentToText({
      type: 'doc',
      content: [{ type: 'paragraph' }],
    })).toBe('');
  });

  it('handles malformed content', () => {
    expect(documentToText(null)).toBe('');
  });

  it('preserves paragraph separation', () => {
    expect(documentToText({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'First' }],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Second' }],
        },
      ],
    })).toBe('First\nSecond');
  });

  it('renders hard breaks', () => {
    expect(documentToText({
      type: 'doc',
      content: [
        { type: 'text', text: 'First' },
        { type: 'hardBreak' },
        { type: 'text', text: 'Second' },
      ],
    })).toBe('First\nSecond');
  });
});
