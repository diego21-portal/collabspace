export function validateDocumentTitle(
  value: string,
): string | null {
  const title = value.trim();

  if (!title) {
    return 'A document title is required.';
  }

  if (Array.from(title).length > 120) {
    return 'The title must not exceed 120 characters.';
  }

  if (title.includes('\u0000')) {
    return 'The title contains invalid characters.';
  }

  for (const character of title) {
    const code = character.codePointAt(0) ?? 0;

    if (code >= 0xd800 && code <= 0xdfff) {
      return 'The title contains invalid Unicode.';
    }
  }

  return null;
}
