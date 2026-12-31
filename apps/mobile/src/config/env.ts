export function normalizeApiUrl(
  value: string | undefined,
): string | null {
  const input = value?.trim();

  if (!input) {
    return null;
  }

  try {
    const url = new URL(input);

    if (url.protocol !== 'https:') {
      return null;
    }

    if (url.username || url.password || url.search || url.hash) {
      return null;
    }

    return url.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export const ENV = {
  apiUrl: normalizeApiUrl(
    process.env.EXPO_PUBLIC_API_URL,
  ),
  requestTimeout: 15000,
} as const;
