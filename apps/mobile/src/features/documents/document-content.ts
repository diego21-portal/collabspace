export function documentToText(
  content: unknown,
): string {
  let visited = 0;

  function visit(
    value: unknown,
    depth: number,
  ): string {
    if (
      depth > 32 ||
      ++visited > 4000 ||
      typeof value !== 'object' ||
      value === null ||
      Array.isArray(value)
    ) {
      return '';
    }

    const node = value as Record<string, unknown>;

    if (node.type === 'text') {
      return typeof node.text === 'string'
        ? node.text
        : '';
    }

    if (node.type === 'hardBreak') {
      return '\n';
    }

    if (node.type === 'horizontalRule') {
      return '\n────────\n';
    }

    const children = Array.isArray(node.content)
      ? node.content
      : [];

    const text = children
      .map(child => visit(child, depth + 1))
      .join('');

    switch (node.type) {
      case 'paragraph':
      case 'heading':
      case 'blockquote':
      case 'codeBlock':
        return `${text}\n`;

      case 'listItem':
        return `• ${text.trimEnd()}\n`;

      default:
        return text;
    }
  }

  return visit(content, 0).trim();
}
