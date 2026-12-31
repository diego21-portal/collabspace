import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { ENV } from '@/config/env';

function storageKey(): string {
  if (!ENV.apiUrl) {
    throw new Error('API URL is not configured.');
  }

  const origin = new URL(ENV.apiUrl).origin;

  return `collabspace.session.${encodeURIComponent(origin)
    .replace(/%/g, '_')}`;
}

export async function readSession(): Promise<string | null> {
  if (Platform.OS === 'web' || !ENV.apiUrl) {
    return null;
  }

  return SecureStore.getItemAsync(storageKey());
}

export async function saveSession(
  token: string,
): Promise<void> {
  if (Platform.OS === 'web') {
    throw new Error('Native sessions are unavailable on web.');
  }

  if (!/^[a-f0-9]{64}$/.test(token)) {
    throw new Error('Invalid session token.');
  }

  await SecureStore.setItemAsync(storageKey(), token);
}

export async function clearSession(): Promise<void> {
  if (Platform.OS === 'web' || !ENV.apiUrl) {
    return;
  }

  await SecureStore.deleteItemAsync(storageKey());
}
