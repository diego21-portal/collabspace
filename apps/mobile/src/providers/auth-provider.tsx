import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { Platform } from 'react-native';

import { authApi } from '@/services/api/auth-api';
import { ApiError } from '@/services/api/api-error';

import {
  readSession,
  saveSession,
  clearSession,
} from '@/services/session/session-storage';

import type {
  AuthStatus,
  AuthUser,
  LoginCredentials,
  RegisterCredentials,
} from '@/types/auth';

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  login: (data: LoginCredentials) => Promise<void>;
  register: (data: RegisterCredentials) => Promise<void>;
  logout: () => Promise<void>;
  restore: () => Promise<void>;
}

const AuthContext =
  createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [user, setUser] = useState<AuthUser | null>(null);

  const [status, setStatus] =
    useState<AuthStatus>('loading');

  const token = useRef<string | null>(null);
  const operation = useRef(false);

  const restore = useCallback(async () => {
    if (operation.current) return;

    operation.current = true;

    try {
      token.current = await readSession();

      if (
        Platform.OS !== 'web' &&
        !token.current
      ) {
        setUser(null);
        setStatus('unauthenticated');
        return;
      }

      const account = await authApi.me(token.current);

      setUser(account);
      setStatus('authenticated');
    } catch (error) {
      setUser(null);

      if (
        error instanceof ApiError &&
        error.code === 'UNAUTHORIZED'
      ) {
        try {
          await clearSession();
          token.current = null;
          setStatus('unauthenticated');
        } catch {
          setStatus('unavailable');
        }
      } else {
        setStatus('unavailable');
      }
    } finally {
      operation.current = false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    void Promise.resolve().then(() => {
      if (!cancelled) {
        return restore();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [restore]);

  const retryRestore = useCallback(async () => {
    if (operation.current) return;

    setStatus('loading');
    await restore();
  }, [restore]);

  const login = useCallback(
    async (data: LoginCredentials) => {
      if (operation.current) {
        throw new Error('Another operation is in progress.');
      }

      operation.current = true;

      try {
        const session = await authApi.login(data);

        if (session.token) {
          try {
            await saveSession(session.token);
          } catch (error) {
            await authApi.logout(session.token)
              .catch(() => undefined);

            throw error;
          }
        }

        token.current = session.token;

        setUser(session.user);
        setStatus('authenticated');
      } finally {
        operation.current = false;
      }
    },
    [],
  );

  const register = useCallback(
    async (data: RegisterCredentials) => {
      if (operation.current) {
        throw new Error('Another operation is in progress.');
      }

      operation.current = true;

      try {
        await authApi.register(data);
      } finally {
        operation.current = false;
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    if (operation.current) {
      throw new Error('Another operation is in progress.');
    }

    operation.current = true;

    try {
      await authApi.logout(token.current);
      await clearSession();

      token.current = null;

      setUser(null);
      setStatus('unauthenticated');
    } finally {
      operation.current = false;
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        status,
        login,
        register,
        logout,
        restore: retryRestore,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      'useAuth must be used within AuthProvider.',
    );
  }

  return context;
}
