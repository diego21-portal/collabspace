import { Platform } from 'react-native';

import { apiClient } from './client';
import { ApiError } from './api-error';

import type {
  AuthUser,
  LoginCredentials,
  RegisterCredentials,
} from '@/types/auth';

export function parseUser(value: unknown): AuthUser {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('id' in value) ||
    !('email' in value) ||
    !('displayName' in value) ||
    typeof value.id !== 'string' ||
    typeof value.email !== 'string' ||
    typeof value.displayName !== 'string'
  ) {
    throw new ApiError(
      'INVALID_RESPONSE',
      'Invalid user response.',
    );
  }

  return {
    id: value.id,
    email: value.email,
    displayName: value.displayName,
  };
}

function sessionOptions(token: string | null) {
  if (Platform.OS === 'web') {
    return { credentials: 'include' as const };
  }

  return {
    credentials: 'omit' as const,
    headers: token
      ? { Authorization: `Bearer ${token}` }
      : undefined,
  };
}

export const authApi = {
  async login(credentials: LoginCredentials) {
    const body = {
      email: credentials.email.trim().toLowerCase(),
      password: credentials.password,
    };

    if (Platform.OS === 'web') {
      const result = await apiClient.post(
        '/api/auth/login',
        body,
        sessionOptions(null),
      );

      return {
        user: parseUser(result),
        token: null,
      };
    }

    const result = await apiClient.post(
      '/api/auth/mobile/login',
      body,
    );

    if (
      typeof result !== 'object' ||
      result === null ||
      !('user' in result) ||
      !('token' in result) ||
      typeof result.token !== 'string' ||
      !/^[a-f0-9]{64}$/.test(result.token)
    ) {
      throw new ApiError(
        'INVALID_RESPONSE',
        'Invalid session response.',
      );
    }

    return {
      user: parseUser(result.user),
      token: result.token,
    };
  },

  async register(credentials: RegisterCredentials) {
    return parseUser(
      await apiClient.post('/api/auth/register', {
        email: credentials.email.trim().toLowerCase(),
        displayName: credentials.displayName.trim(),
        password: credentials.password,
      }),
    );
  },

  async me(token: string | null) {
    return parseUser(
      await apiClient.get(
        '/api/auth/me',
        sessionOptions(token),
      ),
    );
  },

  async logout(token: string | null) {
    await apiClient.post(
      '/api/auth/logout',
      undefined,
      sessionOptions(token),
    );
  },
};
