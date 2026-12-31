// PostgreSQL text/JSONB cannot represent U+0000 or lone UTF-16 surrogates.
// The Unicode flag preserves valid surrogate pairs (emoji, supplementary planes).
// Do not apply this to passwords: they are hashed, not stored as text.
export const DATABASE_TEXT = /^[^\u0000\ud800-\udfff]*$/u;
export function validDatabaseText(value: unknown): value is string {
  return typeof value === 'string' && DATABASE_TEXT.test(value);
}
