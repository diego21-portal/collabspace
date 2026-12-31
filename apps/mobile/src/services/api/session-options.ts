import { Platform } from 'react-native';

import { ENV } from '@/config/env';
import type { RequestOptions } from './client';

export function sessionOptions(
  token: string | null,
): RequestOptions {
  if (Platform.OS === 'web') {
    return { credentials: 'include' };
  }

  const headers: Record<string, string> = {};

  if (ENV.apiUrl) {
    headers.Origin = new URL(ENV.apiUrl).origin;
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return {
    credentials: 'omit',
    headers,
  };
}
