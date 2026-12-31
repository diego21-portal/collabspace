import {
  describe,
  expect,
  it,
} from '@jest/globals';

import {
  buildDocument,
  createBlock,
  createList,
  editableText,
  readBlocks,
  replaceBlockText,
  toggleBlockMark,
  validateEditorDocument,
} from '../src/features/editor/editor-model';

describe('Document editor model', () => {
  it('creates a valid empty document', () => {
    expect(buildDocument([])).toEqual({
      type: 'doc',
      content: [{ type: 'paragraph' }],
    });
  });

  it('creates heading blocks', () => {
    expect(createBlock('heading', 2)).toEqual({
      type: 'heading',
      attrs: { level: 2 },
    });
  });

  it('updates paragraph text', () => {
    const node = replaceBlockText(
      createBlock('paragraph'),
      'CollabSpace',
    );

    expect(editableText(node)).toBe('CollabSpace');
  });

  it('applies bold formatting', () => {
    const node = replaceBlockText(
      createBlock('paragraph'),
      'Hello',
    );

    expect(toggleBlockMark(node, 'bold')).toEqual({
      type: 'paragraph',
      content: [{
        type: 'text',
        text: 'Hello',
        marks: [{ type: 'bold' }],
      }],
    });
  });

  it('removes an existing mark', () => {
    const node = replaceBlockText(
      createBlock('paragraph'),
      'Hello',
    );

    expect(
      toggleBlockMark(
        toggleBlockMark(node, 'italic'),
        'italic',
      ),
    ).toEqual(node);
  });

  it('preserves existing marks during text changes', () => {
    const node = toggleBlockMark(
      replaceBlockText(
        createBlock('paragraph'),
        'Old',
      ),
      'bold',
    );

    expect(replaceBlockText(node, 'New')).toEqual({
      type: 'paragraph',
      content: [{
        type: 'text',
        text: 'New',
        marks: [{ type: 'bold' }],
      }],
    });
  });

  it('preserves complex formatted paragraphs', () => {
    const node = {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Hello ' },
        {
          type: 'text',
          text: 'world',
          marks: [{ type: 'bold' }],
        },
      ],
    };

    expect(editableText(node)).toBeNull();

    expect(
      readBlocks(buildDocument([node])),
    ).toEqual([node]);
  });

  it('creates bullet lists', () => {
    expect(
      createList('bulletList', ['First', 'Second']),
    ).toMatchObject({
      type: 'bulletList',
      content: [
        { type: 'listItem' },
        { type: 'listItem' },
      ],
    });
  });

  it('creates ordered lists', () => {
    expect(
      createList('orderedList', ['First']),
    ).toMatchObject({
      type: 'orderedList',
    });
  });

  it('rejects oversized documents', () => {
    const content = buildDocument([
      replaceBlockText(
        createBlock('paragraph'),
        'a'.repeat(65536),
      ),
    ]);

    expect(
      validateEditorDocument(content),
    ).not.toBeNull();
  });

  it('counts Unicode bytes correctly', () => {
    const content = buildDocument([
      replaceBlockText(
        createBlock('paragraph'),
        '😀'.repeat(17000),
      ),
    ]);

    expect(
      validateEditorDocument(content),
    ).not.toBeNull();
  });

  it('rejects null characters', () => {
    const content = buildDocument([
      replaceBlockText(
        createBlock('paragraph'),
        'Hello\u0000',
      ),
    ]);

    expect(
      validateEditorDocument(content),
    ).not.toBeNull();
  });

  it('accepts a normal document', () => {
    const content = buildDocument([
      replaceBlockText(
        createBlock('paragraph'),
        'Hello world',
      ),
    ]);

    expect(
      validateEditorDocument(content),
    ).toBeNull();
  });
});
