export type EditorNode = Record<string, unknown>;

export type BlockKind =
  | 'paragraph'
  | 'heading'
  | 'bulletList'
  | 'orderedList';

export type EditorMark =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strike';

export const MAX_DOCUMENT_BYTES = 64 * 1024;

export function isNode(
  value: unknown,
): value is EditorNode {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

export function readBlocks(
  content: EditorNode,
): EditorNode[] {
  if (
    content.type !== 'doc' ||
    !Array.isArray(content.content) ||
    !content.content.every(isNode)
  ) {
    throw new Error('Invalid document structure.');
  }

  return content.content;
}

export function buildDocument(
  blocks: EditorNode[],
): EditorNode {
  return {
    type: 'doc',
    content: blocks.length
      ? blocks
      : [{ type: 'paragraph' }],
  };
}

export function createBlock(
  kind: BlockKind,
  level: 1 | 2 | 3 = 1,
): EditorNode {
  switch (kind) {
    case 'heading':
      return {
        type: 'heading',
        attrs: { level },
      };

    case 'bulletList':
    case 'orderedList':
      return {
        type: kind,
        content: [{
          type: 'listItem',
          content: [{ type: 'paragraph' }],
        }],
      };

    default:
      return { type: 'paragraph' };
  }
}

export function editableText(
  node: EditorNode,
): string | null {
  if (
    node.type !== 'paragraph' &&
    node.type !== 'heading'
  ) {
    return null;
  }

  if (node.content === undefined) return '';

  if (!Array.isArray(node.content)) return null;

  if (node.content.length === 0) return '';

  if (node.content.length !== 1) return null;

  const child: unknown = node.content[0];

  if (
    !isNode(child) ||
    child.type !== 'text' ||
    typeof child.text !== 'string'
  ) {
    return null;
  }

  return child.text;
}

export function replaceBlockText(
  node: EditorNode,
  text: string,
): EditorNode {
  if (editableText(node) === null) {
    throw new Error('Unsupported editable block.');
  }

  const previous = Array.isArray(node.content)
    ? node.content[0]
    : undefined;

  const marks = isNode(previous)
    ? previous.marks
    : undefined;

  const result = { ...node };

  if (!text) {
    delete result.content;
    return result;
  }

  result.content = [{
    type: 'text',
    text,
    ...(Array.isArray(marks) && marks.length
      ? { marks }
      : {}),
  }];

  return result;
}

export function toggleBlockMark(
  node: EditorNode,
  mark: EditorMark,
): EditorNode {
  const text = editableText(node);

  if (text === null || !text) return node;

  const child = Array.isArray(node.content)
    ? node.content[0]
    : undefined;

  if (!isNode(child)) return node;

  const marks: EditorNode[] =
    Array.isArray(child.marks)
      ? child.marks.filter(isNode)
      : [];

  // Code marks are incompatible with other marks.
  if (marks.some(item => item.type === 'code')) {
    return node;
  }

  const exists = marks.some(
    item => item.type === mark,
  );

  const next = exists
    ? marks.filter(item => item.type !== mark)
    : [...marks, { type: mark }];

  const updated = { ...child };

  if (next.length) {
    updated.marks = next;
  } else {
    delete updated.marks;
  }

  return {
    ...node,
    content: [updated],
  };
}

export function createList(
  kind: 'bulletList' | 'orderedList',
  lines: string[],
): EditorNode {
  const items = lines.length ? lines : [''];

  return {
    type: kind,
    content: items.map(text => ({
      type: 'listItem',
      content: [
        replaceBlockText(
          { type: 'paragraph' },
          text,
        ),
      ],
    })),
  };
}

export function validateEditorDocument(
  document: EditorNode,
): string | null {
  let count = 0;

  function visit(
    node: unknown,
    depth: number,
  ): boolean {
    if (
      !isNode(node) ||
      ++count > 4000 ||
      depth > 32
    ) {
      return false;
    }

    if (typeof node.text === 'string') {
      if (node.text.includes('\u0000')) {
        return false;
      }

      for (const character of node.text) {
        const code = character.codePointAt(0) ?? 0;

        if (code >= 0xd800 && code <= 0xdfff) {
          return false;
        }
      }
    }

    if (node.content === undefined) return true;

    return (
      Array.isArray(node.content) &&
      node.content.every(
        child => visit(child, depth + 1),
      )
    );
  }

  if (document.type !== 'doc' || !visit(document, 0)) {
    return 'Invalid document structure.';
  }

  let bytes = 0;

  for (const character of JSON.stringify(document)) {
    const code = character.codePointAt(0) ?? 0;

    bytes += code <= 0x7f
      ? 1
      : code <= 0x7ff
        ? 2
        : code <= 0xffff
          ? 3
          : 4;
  }

  if (bytes > MAX_DOCUMENT_BYTES) {
    return 'Document exceeds the 64 KiB limit.';
  }

  return null;
}
