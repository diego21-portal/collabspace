export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_WORKSPACE_BYTES = 20 * 1024 * 1024;
export const MAX_FILES = 20;

// ASCII names make the multipart and Content-Disposition contract portable.
// An extension is not a proof of content type or malware safety.
const extensions = new Set(['txt', 'md', 'csv', 'json', 'pdf', 'png', 'jpg', 'jpeg', 'webp']);
export function validFileName(name: unknown): name is string {
  if (typeof name !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 _.-]{0,119}$/.test(name) || name !== name.trim()) return false;
  const dot = name.lastIndexOf('.');
  return dot > 0 && extensions.has(name.slice(dot + 1).toLowerCase());
}
export function validFileSize(bytes: unknown): bytes is number {
  return typeof bytes === 'number' && Number.isInteger(bytes) && bytes >= 1 && bytes <= MAX_FILE_BYTES;
}
export function withinQuota(count: number, total: number, next: number): boolean {
  return Number.isInteger(count) && count >= 0 && count < MAX_FILES && Number.isInteger(total) && total >= 0 && validFileSize(next) && total + next <= MAX_WORKSPACE_BYTES;
}
